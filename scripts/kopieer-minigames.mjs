/**
 * Zet de Winterberg-minigames uit het artifact in de app: `node scripts/kopieer-minigames.mjs <bronmap>`.
 * De bron is de projectmap winterberg/mini-games. Alles gaat letterlijk mee; hieronder staat het weinige dat in de
 * app anders moet: de link voor telefoons en de uitleg over inloggen. Past een vervanging niet meer, dan stopt het.
 * koppeling.js en lib/supabase.js horen bij de app en blijven staan.
 */
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const bron = process.argv[2];
if (!bron) throw new Error('Geef de map met de bron op');
const doel = 'static/winterberg/mini';
const EIGEN = 'koppeling.js';

const VERVANG = {
	'index.html': [
		[
			'<script src="spellen.js">',
			'<script src="lib/supabase.js"></script><script src="koppeling.js"></script><script src="spellen.js">'
		]
	],
	'scherm.js': [
		[
			/const KORT='[^']*',LINK='https:\/\/'\+KORT\+'#no_universal_links';/,
			"const KORT=window.WBAPP?.kort||location.host,LINK=window.WBAPP?.link||location.href.split('#')[0]+'#telefoon';"
		],
		['src="a/qr.svg"', 'src="${window.WBAPP?.qr||\'a/qr.svg\'}"'],
		[
			/Scan de code, dan opent Safari\. Log daar in.*?adresbalk van Safari\./,
			'Scan de code met de camera van je telefoon. Inloggen hoeft niet. Zit je telefoon op dezelfde wifi als dit scherm, dan reageert het spel het snelst.'
		],
		['<p class="klein sel">${KORT}#telefoon</p>', '<p class="klein sel">${KORT}</p>'],
		[
			'Open de pagina rechtstreeks in Chrome, ingelogd op claude.ai.',
			'Controleer de wifi en laad de pagina opnieuw.'
		]
	],
	'telefoon.js': [
		[
			/<li>Staat deze link open in Safari of Chrome.*?<\/ol>/,
			'<li>Heeft je telefoon internet?</li><li>Staat deze link open in Safari of Chrome?</li><li>Staat de minigame open op het grote scherm?</li></ol>'
		],
		['Open daar dezelfde link, met hetzelfde account.', 'Open daar de minigame.']
	],
	'sensor.js': [[', niet in de Claude-app.', ', niet in een andere app.']],
	'feesthut/spel.js': [[' en niet in de Claude-app.', ' en niet in een andere app.']]
};

for (const f of readdirSync(doel, { withFileTypes: true }))
	if (f.name !== EIGEN) rmSync(join(doel, f.name), { recursive: true });
cpSync(bron, doel, {
	recursive: true,
	filter: (p) => !/(LEESMIJ\.md|voorbeeld\.jpg|a\/qr\.svg)$/.test(p)
});
cpSync('node_modules/@supabase/supabase-js/dist/umd/supabase.js', join(doel, 'lib/supabase.js'));
for (const [f, regels] of Object.entries(VERVANG)) {
	let s = readFileSync(join(doel, f), 'utf8');
	for (const [van, naar] of regels) {
		const na = s.replace(van, () => naar);
		if (na === s) throw new Error(`${f} is veranderd, dit past niet meer: ${van}`);
		s = na;
	}
	if (/claude\.ai|Claude-app/.test(s.replace(/^\s*\/\/.*$/gm, '')))
		throw new Error(`${f} noemt claude.ai nog`);
	writeFileSync(join(doel, f), s);
}
console.log('Klaar:', doel);
