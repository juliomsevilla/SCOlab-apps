// Perfil de tiro: desde dónde tira un jugador, en tres cifras. Puro: sin DOM ni acceso a datos.
// La geometría (aro y qué es un triple) llega de fuera para no duplicar las constantes de court.js,
// que no se puede importar sin navegador.
export const MIN_TIROS_PERFIL = 30; // como MIN_TIROS_CAMPO del índice: por debajo el perfil es poco fiable
export const RADIO_ARO = 2.5; // m: «en el aro» = tiros pegados a la canasta

/** Perfil de una lista de tiros de un mismo jugador, o null si no llega al mínimo. */
export function perfilDe(tiros, { aro, esTriple }) {
  if (tiros.length < MIN_TIROS_PERFIL) return null;
  let suma = 0, triples = 0, cerca = 0;
  for (const t of tiros) {
    const d = Math.hypot(t.Xinv - aro.x, t.Yinv - aro.y);
    suma += d;
    if (esTriple(t)) triples++;
    if (d <= RADIO_ARO) cerca++;
  }
  const n = tiros.length;
  return { tiros: n, dist: suma / n, pct_t3: (100 * triples) / n, pct_aro: (100 * cerca) / n };
}

/** Mapa clave de jugador → perfil (null si tiene pocos tiros). `clave(tiro)` identifica al jugador. */
export function perfilesDeTiro(tiros, geo, clave) {
  const por = new Map();
  for (const t of tiros) {
    const k = clave(t);
    if (!por.has(k)) por.set(k, []);
    por.get(k).push(t);
  }
  return new Map([...por].map(([k, ts]) => [k, perfilDe(ts, geo) ?? { tiros: ts.length, dist: null, pct_t3: null, pct_aro: null }]));
}
