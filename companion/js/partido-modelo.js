// Cálculos del jugada a jugada de un partido (eventos de `leer_jugadas`: [cuarto, segundos que faltan, acción, equipo 0/1, id jugador, valor]).
// Puro y sin DOM: lo prueban los tests de node.

export const duracionCuarto = (q) => (q <= 4 ? 600 : 300);
const inicioCuarto = (q) => { let t = 0; for (let i = 1; i < q; i++) t += duracionCuarto(i); return t; };
/** Segundos transcurridos desde el inicio del partido. */
export const transcurrido = (q, restante) => inicioCuarto(q) + duracionCuarto(q) - (restante ?? 0);
export const duracionTotal = (ev) => { let q = 4; for (const e of ev) q = Math.max(q, e[0]); return inicioCuarto(q + 1); };

/** Cada canasta: {t, eq, pts, ml, mv}. Los tiros fallados (valor negativo) y lo que no es tiro no puntúan. */
export function canastas(ev) {
  let ml = 0, mv = 0; const r = [];
  for (const [q, rest, acc, eq, , x] of ev) {
    if ((acc !== "shoot" && acc !== "fthrow") || !(x > 0) || eq == null) continue;
    if (eq === 0) ml += x; else mv += x;
    r.push({ t: transcurrido(q, rest), eq, pts: x, ml, mv });
  }
  return r;
}

/** Puntos de la línea de diferencia (local − visitante): [{t, dif}], con el escalón de cada canasta. */
export function lineaDiferencia(ev) {
  const pts = [{ t: 0, dif: 0 }]; let dif = 0;
  for (const c of canastas(ev)) { pts.push({ t: c.t, dif }); dif = c.ml - c.mv; pts.push({ t: c.t, dif }); }
  pts.push({ t: duracionTotal(ev), dif });
  return pts;
}

/** Rachas: tramos en que un equipo anota `minimo` o más puntos seguidos sin respuesta. */
export function rachas(ev, minimo = 8) {
  const out = []; let eq = null, pts = 0, ini = 0, antes = [0, 0];
  const cerrar = (fin, ml, mv) => { if (eq != null && pts >= minimo) out.push({ eq, pts, ini, fin, antes: [...antes], despues: [ml, mv] }); };
  let ml = 0, mv = 0;
  for (const c of canastas(ev)) {
    if (c.eq !== eq) { cerrar(c.t, ml, mv); eq = c.eq; pts = 0; ini = c.t; antes = [ml, mv]; }
    pts += c.pts; ml = c.ml; mv = c.mv;
  }
  cerrar(duracionTotal(ev), ml, mv);
  return out;
}

/** Por jugador: tramos en pista [[ini, fin]], faltas [t] y tiempo total. `titulares` = ids que empiezan. */
export function tramosPista(ev, titulares) {
  const total = duracionTotal(ev), dentro = new Map(), res = new Map();
  const ficha = (id) => { let f = res.get(id); if (!f) res.set(id, (f = { tramos: [], faltas: [] })); return f; };
  for (const id of titulares) { dentro.set(id, 0); ficha(id); }
  for (const [q, rest, acc, , id, x] of ev) {
    if (!id) continue;
    const t = transcurrido(q, rest);
    if (acc === "subst") {
      const f = ficha(id);
      if (x === 1 && !dentro.has(id)) dentro.set(id, t);
      else if (x === 0 && dentro.has(id)) { f.tramos.push([dentro.get(id), t]); dentro.delete(id); }
    } else if (acc === "foul") ficha(id).faltas.push(t);
  }
  for (const [id, ini] of dentro) ficha(id).tramos.push([ini, total]);
  for (const f of res.values()) f.seg = f.tramos.reduce((a, [i, e]) => a + (e - i), 0);
  return res;
}

/** Tiempos muertos: [{t, eq}]. */
export const tiemposMuertos = (ev) => ev.filter((e) => e[2] === "timeout" && e[3] != null).map((e) => ({ t: transcurrido(e[0], e[1]), eq: e[3] }));

export const reloj = (seg) => `${Math.floor(seg / 60)}:${String(Math.round(seg % 60)).padStart(2, "0")}`;
/** «C2 4:30»: cuarto y reloj de cuenta atrás de un instante transcurrido. */
export function etiquetaCuarto(t) {
  let q = 1, ini = 0;
  while (t >= ini + duracionCuarto(q) && q < 20) { ini += duracionCuarto(q); q++; }
  return `${q <= 4 ? "C" + q : "P" + (q - 4)} ${reloj(duracionCuarto(q) - (t - ini))}`;
}
