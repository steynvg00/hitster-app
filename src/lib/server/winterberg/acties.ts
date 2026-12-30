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
import { geldigeRegels, minigame, TEAMS } from '$lib/winterberg/gegevens';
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

const AFGEROND = 'Dit spel is afgerond. Maak een kopie om iets te veranderen of opnieuw te spelen.';
const MIS: Partial<Record<Reason, string>> = {
	bad_input: 'Dat kan niet. Kijk na wat je hebt ingevuld.',
	not_found: AFGEROND,
	wrong_phase: 'Dat kan nu niet, het spel is intussen veranderd.'
};

type Ctx = { db: RpcClient; host: string; id: string; spel: GameState; form: FormData };
type Uit = { ok: boolean; reason?: Reason } | void;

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
				error: (r.reason && MIS[r.reason]) ?? 'Bewaren lukte niet. Probeer het nog eens.'
			});
		return { ok: true };
	};
}
const tekst = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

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
	start: actie(({ db, host, id }) => zetBezig(db, host, id)),
	stop: actie(({ db, host, id }) => setPhase(db, host, id, 'gepauzeerd')),
	sluit: actie(({ db, host, id }) => setPhase(db, host, id, 'klaar')),
	gevonden: actie(async ({ db, host, id, spel, form }) => {
		const winnaar = tekst(form, 'team') || (await laadStand(db, id))?.winnaar;
		const teamId = spel.teams.find((t) => t.name === winnaar)?.id;
		return teamId
			? setPhase(db, host, id, 'afgelopen', { teamId })
			: { ok: false, reason: 'bad_input' };
	})
};
