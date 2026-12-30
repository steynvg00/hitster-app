import { randomBytes } from 'node:crypto';
import { error, fail } from '@sveltejs/kit';
import type { Cookies } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { builderAdmin } from '$lib/server/builder/db';
import { isUuid, type RpcClient } from '$lib/server/builder/rpc';
import { gaWeg, komBinnen, laadKamer, laadTv } from '$lib/server/winterberg/regie';
import { laadInstellingen, pasNamenAan } from '$lib/server/winterberg/opslag';
import { MET_TELEFOON, TEAMS } from '$lib/winterberg/gegevens';
import { huntScherm, vanMini } from '$lib/winterberg/tv';

/**
 * Meedoen met de telefoon: je kiest je naam en staat in de wachtkamer op de tv. Het spel zelf gaat op
 * de iPad. Een koekje onthoudt wie er op deze telefoon meedoet; er is geen login.
 */
const koekje = (id: string) => `wb_mee_${id}`;
const wie = (cookies: Cookies, id: string) => {
	const k = cookies.get(koekje(id)) ?? '';
	return /^[\w-]{16,32}$/.test(k) ? k : null;
};
const open = (f: string) => f === 'open' || f === 'bezig' || f === 'gepauzeerd';

async function laad(db: RpcClient, gameId: string) {
	const tv = isUuid(gameId) ? await laadTv(db, gameId) : null;
	if (!tv) error(404, 'Dit spel bestaat niet. Vraag de spelleider om de link.');
	return tv;
}

export const load: PageServerLoad = async ({ params, cookies, depends }) => {
	depends('hunt:mee');
	const db = builderAdmin();
	const tv = await laad(db, params.gameId);
	const [{ namen }, kamer] = await Promise.all([
		laadInstellingen(db, params.gameId),
		laadKamer(db, params.gameId)
	]);
	const ik = wie(cookies, params.gameId);
	const mini = vanMini(huntScherm(tv));
	return {
		/** Staat er een minigame op de tv waar deze telefoon aan mee kan doen? */
		mini: mini && MET_TELEFOON.includes(mini.id) ? mini.naam : null,
		id: tv.id,
		naam: tv.naam,
		fase: tv.fase,
		open: open(tv.fase),
		beurt: tv.stand?.beurt ?? null,
		winnaar: tv.stand?.winnaar ?? null,
		teams: TEAMS.map((t) => ({
			naam: t.naam,
			spelers: namen[t.naam]
				.filter(Boolean)
				.map((n) => ({ naam: n, binnen: kamer.some((k) => k.naam === n && k.team === t.naam) }))
		})),
		ik: kamer.find((k) => k.id === ik) ?? null
	};
};

export const actions: Actions = {
	kies: async ({ params, cookies, request }) => {
		const db = builderAdmin();
		const tv = await laad(db, params.gameId);
		if (!open(tv.fase)) return fail(409, { error: 'Het spel is nog niet open.' });
		const form = await request.formData();
		const naam = String(form.get('naam') ?? '')
			.replace(/\s+/g, ' ')
			.trim()
			.slice(0, 24);
		const team = String(form.get('team') ?? '');
		if (!naam) return fail(400, { error: 'Vul eerst je naam in.' });
		if (!TEAMS.some((t) => t.naam === team)) return fail(400, { error: 'Kies eerst je team.' });
		const id = wie(cookies, params.gameId) ?? randomBytes(15).toString('base64url');
		// eerst de naam bij het team, dan stelt de iPad ook vragen over deze persoon
		const n = await pasNamenAan(db, params.gameId, team, naam);
		const r = n.ok ? await komBinnen(db, params.gameId, { id, naam, team }) : n;
		if (!r.ok)
			return fail(503, {
				error:
					r.reason === 'wrong_phase'
						? 'De wachtkamer is vol. Vraag de spelleider om hulp.'
						: 'Dat lukte niet. Probeer het nog eens.'
			});
		cookies.set(koekje(params.gameId), id, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			maxAge: 60 * 60 * 24 * 7,
			secure: process.env.NODE_ENV === 'production'
		});
		return { ok: true };
	},
	weg: async ({ params, cookies }) => {
		const id = wie(cookies, params.gameId);
		if (id && isUuid(params.gameId)) await gaWeg(builderAdmin(), params.gameId, id);
		return { ok: true };
	}
};
