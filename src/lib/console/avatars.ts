/** Avatars waar een host uit kan kiezen: [sleutel, naam, achtergrondkleur]. `pop-*` wordt getekend, de rest is een plaatje. */
export type AvatarKeuze = readonly [sleutel: string, naam: string, kleur?: string];

export const AVATARS: Readonly<Record<string, readonly AvatarKeuze[]>> = {
	'M!XUP': [
		['pop-1', 'Uitroepteken roze'],
		['pop-2', 'Uitroepteken cyaan'],
		['pop-3', 'Uitroepteken paars'],
		['pop-4', 'Uitroepteken groen'],
		['pop-5', 'Uitroepteken goud'],
		['pop-6', 'Uitroepteken wit'],
		['logo', 'Uitroepteken uit het logo', '#2a1650'],
		['hologram', 'Uitroep, hologram', '#1b1042'],
		['code', 'Uitroep, code', '#0d1030'],
		['koptelefoon', 'Koptelefoon', '#3a1c6e'],
		['kroon', 'Kroon', '#4a1f6b']
	],
	'The Void': [
		['oog', 'Oog'],
		['blik', 'Blik'],
		['storm', 'Storm'],
		['kolk', 'Kolk'],
		['slangenoog', 'Slangenoog'],
		['gevallene', 'Gevallene'],
		['duizendoog', 'Duizendoog'],
		['schreeuwer', 'Schreeuwer'],
		['glitch', 'Glitch'],
		['codegrijns', 'Codegrijns']
	],
	Winterberg: [
		['skier', 'Skiër', '#8fc4f2'],
		['boarder', 'Snowboarder', '#ffd08a'],
		['wandelaar', 'Wandelaar', '#f6b8c4'],
		['kind', 'Kind met slee', '#a7e0d2'],
		['boswachter', 'Boswachter', '#d9e6a8'],
		['bobber', 'Bobsleeër', '#ffb48f'],
		['hert', 'Hert', '#9ed0c0'],
		['vos', 'Vos', '#bcd8f5'],
		['uil', 'Uil', '#7f8fd8'],
		['haas', 'Haas', '#8fbf9a'],
		['eekhoorn', 'Eekhoorn', '#f3dca0']
	]
};

const ALLE = Object.values(AVATARS).flat();
export const STANDAARD_AVATAR = 'pop-1';
export const NAAM_MAX = 24;

export function isAvatar(sleutel: unknown): sleutel is string {
	return typeof sleutel === 'string' && ALLE.some((a) => a[0] === sleutel);
}
export function avatarKeuze(sleutel: string): AvatarKeuze {
	return ALLE.find((a) => a[0] === sleutel) ?? ALLE[0];
}

/** Twee kleuren per getekend uitroepteken: vorm en achtergrond. */
export const POP_KLEUREN: Readonly<Record<string, readonly [string, string]>> = {
	'pop-1': ['#ff4fb0', '#6d1bb0'],
	'pop-2': ['#19e3ff', '#1b3fae'],
	'pop-3': ['#b98bff', '#3a1a86'],
	'pop-4': ['#8df03c', '#0f6a5a'],
	'pop-5': ['#ffc24b', '#a3246e'],
	'pop-6': ['#ffffff', '#5b4bb5']
};
