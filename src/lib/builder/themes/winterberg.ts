/**
 * Thema Winterberg 2027 (familie-editie): winterdorp bij nacht, navy panelen
 * met dubbele gouden rand, perkament-invoer, rode knoppen. Waarden uit
 * winterberg/intake/intake-formulier-spec.md (v2).
 */
import type { Theme } from '../theme';

const BASE = '/themes/winterberg';

export const WINTERBERG: Theme = {
	id: 'winterberg',
	name: 'Winterberg 2027',
	colors: {
		bg: '#0d1330',
		panel: 'rgba(21, 29, 70, 0.9)',
		panelBorder: '#b8974a',
		panelInnerBorder: 'rgba(184, 151, 74, 0.55)',
		text: '#f8f0dc',
		muted: '#d8cfb6',
		accent: '#e9c766',
		primaryTop: '#a3392c',
		primaryBottom: '#6f1f17',
		onPrimary: '#fff3d6',
		secondary: 'rgba(21, 29, 70, 0.95)',
		onSecondary: '#f8f0dc',
		input: '#f7eed8',
		inputBorder: '#d6b562',
		inputText: '#2b1d10',
		mark: '#a3392c',
		danger: '#f3a79b'
	},
	fonts: {
		display: '"UnifrakturMaguntia", serif',
		heading: '"Cinzel", serif',
		body: '"Alegreya Sans", system-ui, sans-serif',
		href: 'https://fonts.googleapis.com/css2?family=UnifrakturMaguntia&family=Cinzel:wght@600;700;800&family=Alegreya+Sans:wght@400;500;700;800&display=swap'
	},
	images: {
		bg: `${BASE}/intake/winterdorp-staand.jpg`,
		bgLandscape: `${BASE}/rad/bg-apres-ipad.jpg`,
		header: `${BASE}/intake/perkament.png`,
		banner: `${BASE}/intake/banner_rood.png`
	},
	emblems: [
		{ id: 'kahler-asten', name: 'Kahler Asten', icon: `${BASE}/intake/icon_kahlerasten.png` },
		{ id: 'bremberg', name: 'Bremberg', icon: `${BASE}/intake/icon_bremberg.png` },
		{ id: 'surenberg', name: 'Sürenberg', icon: `${BASE}/intake/icon_surenberg.png` },
		{ id: 'poppenberg', name: 'Poppenberg', icon: `${BASE}/intake/icon_poppenberg.png` }
	],
	headerText: 'Winterberg 2027',
	radius: 12,
	shadow: '0 10px 30px rgba(0, 0, 0, 0.45)'
};

export const THEMES: Record<string, Theme> = { winterberg: WINTERBERG };
