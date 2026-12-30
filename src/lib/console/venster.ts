/**
 * Opent een link in een eigen browservenster, dat je naar de tv kunt slepen. Lukt dat niet (iPad,
 * telefoon, pop-ups geblokkeerd), dan opent de link gewoon in een nieuw tabblad.
 * Gebruik: `<a href target="_blank" onclick={venster}>`.
 */
export function venster(e: MouseEvent & { currentTarget: HTMLAnchorElement }) {
	if (e.metaKey || e.ctrlKey || e.shiftKey || !matchMedia('(pointer: fine)').matches) return;
	const w = Math.min(1280, screen.availWidth);
	const h = Math.min(780, screen.availHeight);
	// zonder vaste naam: elke tik geeft een eigen venster
	if (window.open(e.currentTarget.href, '_blank', `popup,width=${w},height=${h}`))
		e.preventDefault();
}
