/* eslint-disable */
// @ts-nocheck
// De logostijlen, elk pas geladen als hij aan de beurt is.
import { THREE } from './logo.js';
const STIJLEN = {
	spiraal: ['Spiraal', () => import('./stijl-spiraal.js').then((m) => m.maakSpiraal)],
	shatter: ['Shatter', () => import('./stijl-shatter.js').then((m) => m.maakShatter)],
	twist: ['Twist', () => import('./stijl-twist.js').then((m) => m.maakTwist)],
	spin: ['Spin', () => import('./stijl-spin.js').then((m) => m.maakSpin)],
	drip: ['Drip', () => import('./stijl-drip.js').then((m) => m.maakDrip)]
};
// Alleen de scène, voor wie een eigen renderer heeft: S.group, S.zet(t), S.camera(cam,t,gier,knik), S.hoogte?.(px). Alles hangt alleen van t af.
export async function maakStijl(n) {
	const S = (await STIJLEN[n][1]())();
	await S.klaar;
	// licht telt op bij de kleur, maar niet bij de dekking: zo blijft de achtergrond van de pagina zichtbaar
	S.group.traverse((o) => {
		const m = o.material;
		if (m?.blending === THREE.AdditiveBlending)
			Object.assign(m, {
				blending: THREE.CustomBlending,
				blendSrc: THREE.SrcAlphaFactor,
				blendDst: THREE.OneFactor,
				blendSrcAlpha: THREE.ZeroFactor,
				blendDstAlpha: THREE.OneFactor
			});
	});
	S.camera = (cam, t, gier = 0, knik = 0, ruimte = 1.1) => {
		const [bw, bh] = S.kader,
			tg = Math.tan((cam.fov * Math.PI) / 360),
			d = Math.max(bh / 2 / tg, bw / 2 / tg / cam.aspect) * ruimte,
			z = Math.min(1, t / 3),
			g = gier + z * 0.13 * Math.sin(t * 0.42),
			k = knik + 0.05 + z * 0.035 * Math.sin(t * 0.31 + 1),
			y = S.ymid || 0;
		cam.position.set(
			Math.sin(g) * Math.cos(k) * d,
			y + Math.sin(k) * d,
			Math.cos(g) * Math.cos(k) * d
		);
		cam.lookAt(0, y, 0);
	};
	return S;
}
