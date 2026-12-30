/**
 * Game builder · thema's.
 *
 * Een thema is alleen data: kleuren, lettertypen, beelden en een paar maten.
 * themeStyle() zet het om naar CSS-variabelen (--b-*). Elk builder-component
 * leest UITSLUITEND die variabelen; er staat nergens een vaste kleur in de
 * componenten. Een ander spel = een ander thema-object, dezelfde componenten.
 *
 * Een latere UI-laag kan de variabelen overschrijven zonder de componenten
 * aan te raken (zelfde namen, eigen waarden).
 */

export type Theme = {
	id: string;
	name: string;
	colors: {
		/** paginakleur achter de achtergrondafbeelding */
		bg: string;
		/** inhoudspaneel (mag doorschijnend zijn) */
		panel: string;
		panelBorder: string;
		panelInnerBorder: string;
		/** hoofdtekst op het paneel */
		text: string;
		/** uitleg en hulptekst */
		muted: string;
		/** nadruk, voortgang, kleine labels */
		accent: string;
		/** primaire knop: verloop van boven naar onder */
		primaryTop: string;
		primaryBottom: string;
		onPrimary: string;
		/** secundaire knop */
		secondary: string;
		onSecondary: string;
		/** invoervelden en gekozen tegels */
		input: string;
		inputBorder: string;
		inputText: string;
		/** gekozen tegel: stip/markering */
		mark: string;
		danger: string;
	};
	fonts: {
		/** korte titels (bv. Fraktur) */
		display: string;
		/** labels, voortgang, knoppen */
		heading: string;
		/** vragen en uitleg */
		body: string;
		/** stylesheet-URL voor de lettertypen, of null */
		href: string | null;
	};
	images: {
		/** staande achtergrond (telefoon) */
		bg: string | null;
		/** liggende achtergrond (iPad, TV) */
		bgLandscape: string | null;
		/** kopbeeld (bv. perkamentrol) */
		header: string | null;
		/** vaandel voor welkom/verstuurd */
		banner: string | null;
	};
	/** teams of groepen met een eigen icoon (vaandels op het welkomscherm) */
	emblems: { id: string; name: string; icon: string }[];
	/** koptekst op elk scherm, bv. "Winterberg 2027" */
	headerText: string;
	radius: number;
	/** schaduw onder panelen en tegels */
	shadow: string;
};

/** Thema → inline style-string met --b-*-variabelen. */
export function themeStyle(t: Theme): string {
	const c = t.colors;
	const vars: Record<string, string> = {
		'--b-bg': c.bg,
		'--b-panel': c.panel,
		'--b-panel-border': c.panelBorder,
		'--b-panel-inner': c.panelInnerBorder,
		'--b-text': c.text,
		'--b-muted': c.muted,
		'--b-accent': c.accent,
		'--b-primary-top': c.primaryTop,
		'--b-primary-bottom': c.primaryBottom,
		'--b-on-primary': c.onPrimary,
		'--b-secondary': c.secondary,
		'--b-on-secondary': c.onSecondary,
		'--b-input': c.input,
		'--b-input-border': c.inputBorder,
		'--b-input-text': c.inputText,
		'--b-mark': c.mark,
		'--b-danger': c.danger,
		'--b-font-display': t.fonts.display,
		'--b-font-heading': t.fonts.heading,
		'--b-font-body': t.fonts.body,
		'--b-radius': `${t.radius}px`,
		'--b-shadow': t.shadow,
		'--b-bg-image': t.images.bg ? `url("${t.images.bg}")` : 'none',
		'--b-bg-image-landscape': t.images.bgLandscape
			? `url("${t.images.bgLandscape}")`
			: t.images.bg
				? `url("${t.images.bg}")`
				: 'none'
	};
	return Object.entries(vars)
		.map(([k, v]) => `${k}:${v}`)
		.join(';');
}
