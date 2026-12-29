/* eslint-disable */
// @ts-nocheck
// Spin: het gewone logo. Intro: alle delen draaien vanuit het uitroepteken op hun plek. Rust: om de 6,5 s een draaigolf van binnen naar buiten.
import { maakLogo, TIJD } from './logo.js';
import { PI, sin, klem, ss, mix, uitk, inuit, terug, exp } from './stijl-gereed.js';
export function maakSpin() {
	const L = maakLogo(),
		{ as, letters, ringen, vegen, gloed } = L.delen,
		T0 = TIJD.klaar + 2,
		PER = 6.5,
		wacht = { M: 0.28, X: 0.28, U: 0.5, P: 0.7 };
	function zet(t) {
		L.zet(T0 + t);
		const g = t - 2.2,
			p = g < 0 ? -1 : g % PER,
			rs = ss(0.5, 1.6, t);
		const u = klem(t / 1.5);
		as.rotation.y += -6 * PI * (1 - uitk(u)) + (p >= 0 ? 4 * PI * inuit((p - 2.2) / 1.7) : 0);
		as.scale.setScalar(max0(terug(t / 0.6, 2)));
		const draait = p >= 0 ? ss(2.2, 2.8, p) * ss(4.1, 3.3, p) : ss(1.5, 0.4, t);
		for (const n in letters) {
			const q = letters[n].g,
				i = 'MXUP'.indexOf(n),
				d = wacht[n],
				v = klem((t - 0.25 - d * 0.7) / 1.15),
				l = p >= 0 ? (p - 2.45 - d) / 1.15 : 0,
				k = uitk(v),
				z = n === 'M' ? -1 : 1;
			q.position.x = mix(-2.06, q.position.x, terug(v, 1.1));
			q.position.y += (1 - k) * 0.4 + (l > 0 && l < 1 ? 0.3 * sin(PI * l) : 0);
			q.scale.setScalar(max0(mix(0, 1, ss(0, 0.55, v))));
			q.rotation.y += z * (-4 * PI * (1 - k) + 2 * PI * inuit(l));
			q.rotation.z += z * (1 - k) * 1.4 - (l > 0 && l < 1 ? z * 0.12 * sin(2 * PI * l) : 0);
		}
		ringen.forEach((r, i) => {
			const m = r.material.uniforms,
				k = ss(0.35 + i * 0.12, 1 + i * 0.12, t);
			m.kracht.value *= k * (1 + draait * 1.1);
			// telt door over de beurten heen, anders verspringen de ringen bij elke nieuwe draaigolf
			m.tijd.value += t * 0.5 + (p >= 0 ? 7 * (Math.floor(g / PER) + inuit((p - 2.2) / 1.7)) : 0);
			r.scale.multiplyScalar(mix(0.3, 1, uitk((t - 0.35) / 0.9)) * (1 + draait * 0.09));
		});
		vegen.forEach((v) => {
			const d = wacht[v.userData.bij],
				m = v.material.uniforms,
				l = p >= 0 ? p - 3.1 - d : 9;
			m.open.value = klem((t - 1.0 - d) / 0.6) * 1.35;
			v.visible = t > 1 + d;
			m.kracht.value *= 1 + 1.5 * (l > 0 ? exp(-2.6 * l) : 0);
		});
		gloed.forEach((g) => (g.material.uniforms.kracht.value *= rs));
	}
	return { group: L.group, zet, klaar: L.klaar, hoogte: L.hoogte, kader: [14.6, 5.4] };
}
const max0 = (x) => (x < 0.001 ? 0.001 : x);
