// Texturen via Vite: elke url krijgt een hash en mag daardoor blijvend in de cache.
const urls = import.meta.glob('./tex/*', { eager: true, query: '?url', import: 'default' });
/** @param {string} naam */
export const tex = (naam) => /** @type {string} */ (urls[`./tex/${naam}`]);
