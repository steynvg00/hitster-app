/** "Minder beweging" in de console. Per toestel, naast de instelling van het toestel zelf. */
export const RUSTIG_KEY = 'mixup_rustig';
let aan = $state(false);

export const rustig = {
	get aan() {
		return aan;
	},
	laad() {
		aan = localStorage.getItem(RUSTIG_KEY) === '1';
	},
	zet(v: boolean) {
		aan = v;
		localStorage.setItem(RUSTIG_KEY, v ? '1' : '0');
	}
};

/** Staat bewegen uit, door de knop of door het toestel? Alleen in de browser aanroepen. */
export function stil(): boolean {
	return (
		localStorage.getItem(RUSTIG_KEY) === '1' ||
		matchMedia('(prefers-reduced-motion: reduce)').matches
	);
}
