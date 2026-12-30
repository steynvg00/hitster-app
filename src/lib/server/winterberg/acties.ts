/** De knoppen van een Winterberg-spel. Create en Play gebruiken dezelfde. */
import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { builderAdmin } from '$lib/server/builder/db';
import {
	loadGame,
	saveSetup,
	setPhase,
	type GameState,
	type Reason
} from '$lib/server/builder/kern';
import { isUuid, type RpcClient } from '$lib/server/builder/rpc';
import { STUKKEN, type Ingreep } from '$lib/winterberg/bijsturen';
import { geldigeRegels, KARAKTERS, minigame, TEAMS } from '$lib/winterberg/gegevens';
import { magScherm, munten, vanzelf } from '$lib/winterberg/tv';
import {
	kopieerSpel,
	laadInstellingen,
	laadStand,
	schrijfKaarten,
	schrijfNamen,
	schrijfRegels,
	zetBezig,
	zetLocatie
} from './opslag';
import {
	draaiTerug,
	gaWeg,
	isVolgorde,
	leegKamer,
	schrijfRegie,
	zetInTeam,
	zetKlaar
} from './regie';

const AFGEROND = 'Dit spel is afgerond. Maak een kopie om iets te veranderen of opnieuw te spelen.';
const MIS: Partial<Record<Reason, string>> = {
	bad_input: 'Dat kan niet. Kijk na wat je hebt ingevuld.',
	not_found: AFGEROND,
	wrong_phase: 'Dat kan nu niet, het spel is intussen veranderd.'
};

type Ctx = { db: RpcClient; host: string; id: string; spel: GameState; form: FormData };
type Uit = { ok: boolean; reason?: Reason; fout?: string } | void;

function actie(doe: (c: Ctx) => Promise<Uit>) {
	return async ({ params, locals, request }: RequestEvent<{ id: string }>) => {
		if (!locals.user) redirect(303, '/admin/login');
		const { id } = params;
		const db = builderAdmin();
		const host = locals.user.id;
		const spel = isUuid(id) ? await loadGame(db, host, id) : null;
		if (spel?.game.type !== 'winterberg') error(404, 'Dit spel bestaat niet');
		const r = await doe({ db, host, id, spel, form: await request.formData() });
		if (r && !r.ok)
			return fail(400, {
				error: r.fout ?? (r.reason && MIS[r.reason]) ?? 'Bewaren lukte niet. Probeer het nog eens.'
			});
		return { ok: true };
	};
}
const tekst = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const isTeam = (naam: string) => TEAMS.some((t) => t.naam === naam);
const mis = (fout: string) => ({ ok: false, fout });

/** Kijkt na wat de host invulde en zet het klaar voor de iPad. */
async function bijsturen({ db, id, form }: Ctx): Promise<Uit> {
	const team = tekst(form, 'team');
	const reden = tekst(form, 'reden').slice(0, 80);
	const nummer = tekst(form, 'nummer').slice(0, 60);
	const stand = await laadStand(db, id);
	const nu = stand?.teams.find((t) => t.naam === team);
	if (!stand || !nu || !nummer) return mis('Er is nog geen lopend spel op de iPad.');
	if (stand.klaar) return mis('De schat is al gevonden, er valt niets meer bij te sturen.');
	if (!reden) return mis('Vul eerst een reden in.');
	const zet = (i: Pick<Ingreep, 'soort' | 'v' | 'tekst'>) =>
		zetKlaar(db, id, { ...i, id: nummer, at: Date.now(), team, reden, status: 'wacht' });

	switch (tekst(form, 'soort')) {
		case 'punten': {
			const d = Math.trunc(Number(form.get('d')));
			if (!d || Math.abs(d) > 99) return mis('Kies eerst hoeveel erbij of eraf gaat.');
			if (d < 0 && !nu.munten) return mis(`${team} heeft geen munten om af te halen.`);
			return zet({
				soort: 'punten',
				v: { d },
				tekst: `${team} ${d > 0 ? '+' : '−'}${munten(Math.abs(d))}`
			});
		}
		case 'beloning': {
			const kaart = KARAKTERS.find((k) => k.id === tekst(form, 'kaart'));
			if (!kaart) return mis('Kies eerst een kaart.');
			if (!stand.pot.includes(kaart.id)) return mis('Een team heeft deze kaart al.');
			return zet({
				soort: 'beloning',
				v: { kaart: kaart.id },
				tekst: `${team} krijgt karakterkaart ${kaart.naam}`
			});
		}
		case 'beurt':
			if (stand.beurt === team) return mis(`${team} is al aan de beurt.`);
			return zet({ soort: 'beurt', v: {}, tekst: `${team} is aan de beurt` });
		case 'terug': {
			const stuk = tekst(form, 'stuk');
			if (!nu.stukken.includes(stuk)) return mis('Kies eerst wat je terugzet.');
			return zet({ soort: 'terug', v: { stuk }, tekst: `${team}: ${STUKKEN[stuk]} teruggezet` });
		}
	}
	return mis('Kies eerst wat je aanpast.');
}

export const huntActies = {
	naam: actie(async ({ db, host, id, spel, form }) => {
		const naam = tekst(form, 'naam').slice(0, 80);
		return naam
			? saveSetup(db, host, id, spel.game.setup, naam)
			: { ok: false, reason: 'bad_input' };
	}),
	namen: actie(async ({ db, id, form }) =>
		schrijfNamen(
			db,
			id,
			Object.fromEntries(
				TEAMS.map((t) => [
					t.naam,
					form
						.getAll(t.slug)
						.map((n) => String(n).trim().slice(0, 24))
						.filter(Boolean)
				])
			)
		)
	),
	locatie: actie(async ({ db, id, form }) => {
		const spel = tekst(form, 'spel') || 'open';
		if (spel !== 'open' && !minigame(spel)) return { ok: false, reason: 'bad_input' };
		const { bord } = await laadInstellingen(db, id);
		const wijze = tekst(form, 'wijze') === 'lijst' ? 'lijst' : 'duel';
		return zetLocatie(db, id, bord, tekst(form, 'locatie'), spel, wijze);
	}),
	regel: actie(async ({ db, id, form }) => {
		const nieuw = geldigeRegels({ [tekst(form, 'regel')]: form.get('waarde') });
		if (!Object.keys(nieuw).length) return { ok: false, reason: 'bad_input' };
		const { regels } = await laadInstellingen(db, id);
		return schrijfRegels(db, id, { ...regels, ...nieuw });
	}),
	kaart: actie(async ({ db, host, id, form }) => {
		const kaart = tekst(form, 'kaart');
		const { uit } = await laadInstellingen(db, id);
		return schrijfKaarten(
			db,
			host,
			id,
			uit.includes(kaart) ? uit.filter((k) => k !== kaart) : [...uit, kaart]
		);
	}),
	kopieer: actie(async ({ db, host, id }) => {
		const r = await kopieerSpel(db, host, id);
		if (r.ok && 'game_id' in r) redirect(303, `/admin/sets/hunt/${r.game_id}`);
		return r;
	}),
	open: actie(({ db, host, id }) => setPhase(db, host, id, 'open')),
	start: actie(({ db, host, id }) => zetBezig(db, host, id)),
	stop: actie(({ db, host, id }) => setPhase(db, host, id, 'gepauzeerd')),
	sluit: actie(async ({ db, host, id }) => {
		const r = await setPhase(db, host, id, 'klaar');
		return r.ok ? leegKamer(db, id) : r;
	}),
	tv: actie(async ({ db, id, spel, form }) => {
		const { phase: fase } = spel.game;
		const scherm = tekst(form, 'scherm');
		// een lege keuze volgt het spel weer
		if (!scherm) return schrijfRegie(db, id, { keuze: null });
		if (!magScherm(scherm, fase)) return { ok: false, reason: 'wrong_phase' };
		const zelf = vanzelf({ fase, keuze: null, stand: await laadStand(db, id) });
		return schrijfRegie(db, id, { keuze: scherm === zelf ? null : { scherm, fase } });
	}),
	join: actie(({ db, id, form }) =>
		schrijfRegie(db, id, { join: tekst(form, 'join') === 'nfc' ? 'nfc' : 'qr' })
	),
	volg: actie(({ db, id, form }) => schrijfRegie(db, id, { volg: tekst(form, 'volg') === '1' })),
	volgorde: actie(async ({ db, id, form }) => {
		const volgorde = form.getAll('team').map(String);
		if (volgorde.length && !isVolgorde(volgorde)) return { ok: false, reason: 'bad_input' };
		return schrijfRegie(db, id, { volgorde });
	}),
	zetInTeam: actie(async ({ db, id, form }) => {
		const team = tekst(form, 'team_id');
		return isTeam(team)
			? zetInTeam(db, id, tekst(form, 'player_id'), team)
			: { ok: false, reason: 'bad_input' };
	}),
	uitKamer: actie(({ db, id, form }) => gaWeg(db, id, tekst(form, 'player_id'))),
	leegKamer: actie(({ db, id }) => leegKamer(db, id)),
	bijsturen: actie(bijsturen),
	draaiTerug: actie(({ db, id, form }) => draaiTerug(db, id, tekst(form, 'ingreep'))),
	gevonden: actie(async ({ db, host, id, spel, form }) => {
		const winnaar = tekst(form, 'team') || (await laadStand(db, id))?.winnaar;
		const teamId = spel.teams.find((t) => t.name === winnaar)?.id;
		return teamId
			? setPhase(db, host, id, 'afgelopen', { teamId })
			: { ok: false, reason: 'bad_input' };
	})
};
