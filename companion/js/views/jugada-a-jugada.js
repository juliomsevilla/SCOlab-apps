// Análisis del jugada a jugada de la FEB (solo app del Mac): origen de los puntos, ritmo según el marcador, cuartos, tiempos muertos, final de los
// partidos igualados, asistencias y rotación. Lo calcula Rust (`leer_analisis`); aquí solo se presenta.
import { h, f0, f1, f2, fsigno, fpct, tabla, vacioMsg, tabsBar } from "../util.js";
import { S } from "../state.js";
import { invoke, MODO } from "../api.js";
import { nombreEquipo } from "../imagenes.js";
import { botonCSV, nombreArchivo } from "../export.js";

const SUB = [["origen", "Origen de los puntos"], ["ritmo", "Ritmo y marcador"], ["cuartos", "Por cuarto"], ["muertos", "Tiempos muertos"], ["final", "Final igualado"], ["asist", "Asistencias"], ["rot", "Rotación y cierre"]];
const E = { sub: "origen", orden: {}, cache: { db: null, datos: null, error: null } };
const ordenDe = (k, defecto) => (E.orden[k] ||= defecto);
const div = (a, b) => (b > 0 ? a / b : null);
const T = (key, label, extra = {}) => ({ key, label, ...extra });

function cargar(rerender) {
  const db = S.db;
  if (E.cache.db === db) return E.cache.datos;
  E.cache = { db, datos: null, error: null };
  invoke("leer_analisis", { db }).then((d) => { if (E.cache.db === db) { E.cache.datos = d; rerender(); } }).catch((e) => { if (E.cache.db === db) { E.cache.error = String(e); E.cache.datos = { equipos: [], partidos: {}, asistencias: [], rotacion: [] }; rerender(); } });
  return null;
}

/** Análisis del grupo abierto (lo pide una vez); `null` mientras se calcula. */
export const datosAnalisis = cargar;

const EQ = T("equipo", "Equipo", { render: (r) => nombreEquipo(r.equipo, r) });
const PJ = T("pj", "PJ", { num: true, title: "Partidos con jugada a jugada guardado" });
const ORIGENES = [["perdida", "tras pérdida rival", "Posesiones que empiezan con una pérdida del rival (incluye robos)"], ["segunda", "2ª oportunidad", "Posesiones que siguen a un rebote ofensivo propio"],
  ["rebote_def", "tras rebote def.", "Posesiones que empiezan con un rebote defensivo"], ["canasta", "tras canasta rival", "Posesiones que empiezan con el saque tras una canasta del rival"]];

function filasOrigen(eq) {
  return eq.map((e) => ({ equipo: e.equipo, pj: e.pj, ...Object.fromEntries(ORIGENES.flatMap(([k]) => [[k + "_pp", div(e.origen[k].pts, e.pj)], [k + "_ppp", div(e.origen[k].pts, e.origen[k].n)], [k + "_n", div(e.origen[k].n, e.pj)]])) }));
}
const colsOrigen = () => [EQ, PJ, ...ORIGENES.flatMap(([k, t, ayuda]) => [T(k + "_pp", `Pts ${t}`, { num: true, fmt: f1, title: `Puntos por partido ${t}. ${ayuda}` }), T(k + "_n", `Pos ${t}`, { num: true, fmt: f1, title: `Posesiones por partido ${t}` }), T(k + "_ppp", `PPP ${t}`, { num: true, fmt: f2, title: `Puntos por posesión ${t}` })])];

const ESTADOS = [["delante", "Delante"], ["detras", "Detrás"], ["empate", "Empate"]];
function filasRitmo(eq) {
  const tot = (e) => ESTADOS.reduce((a, [k]) => a + e.estado[k].seg, 0);
  return eq.map((e) => ({ equipo: e.equipo, pj: e.pj, ...Object.fromEntries(ESTADOS.flatMap(([k]) => [[k + "_ritmo", div(e.estado[k].pos * 2400, e.estado[k].seg)], [k + "_ppp", div(e.estado[k].pf, e.estado[k].pos)], [k + "_pct", div(e.estado[k].seg * 100, tot(e))]])) }));
}
const colsRitmo = () => [EQ, PJ, ...ESTADOS.flatMap(([k, t]) => [T(k + "_pct", `% tiempo ${t.toLowerCase()}`, { num: true, fmt: fpct }), T(k + "_ritmo", `Ritmo ${t.toLowerCase()}`, { num: true, fmt: f1, title: `Posesiones por 40 minutos cuando el equipo va ${t.toLowerCase()}` }), T(k + "_ppp", `PPP ${t.toLowerCase()}`, { num: true, fmt: f2, title: `Puntos por posesión cuando el equipo va ${t.toLowerCase()}` })])];

function filasCuartos(eq) {
  return eq.map((e) => ({ equipo: e.equipo, pj: e.pj, ...Object.fromEntries([0, 1, 2, 3].flatMap((q) => [[`dif${q}`, div(e.pts_q[q] - e.pts_c_q[q], e.pj)], [`pos${q}`, div(e.pos_q[q], e.pj)], [`ppp${q}`, div(e.pts_q[q], e.pos_q[q])]])) }));
}
const colsCuartos = () => [EQ, PJ, ...[0, 1, 2, 3].flatMap((q) => [T(`dif${q}`, `Dif. C${q + 1}`, { num: true, fmt: fsigno, title: `Diferencia media de puntos en el cuarto ${q + 1}` }), T(`pos${q}`, `Pos C${q + 1}`, { num: true, fmt: f1, title: `Posesiones propias por partido en el cuarto ${q + 1}` }), T(`ppp${q}`, `PPP C${q + 1}`, { num: true, fmt: f2 })])];

function filasMuertos(eq) {
  return eq.map((e) => ({ equipo: e.equipo, pj: e.pj, n: e.tm.length, antes: div(e.tm.reduce((a, t) => a + t[0], 0), e.tm.length), despues: div(e.tm.reduce((a, t) => a + t[1], 0), e.tm.length), mejora: e.tm.length ? e.tm.reduce((a, t) => a + t[1] - t[0], 0) / e.tm.length : null, mejoran: div(e.tm.filter((t) => t[1] > t[0]).length * 100, e.tm.length) }));
}
const colsMuertos = () => [EQ, PJ, T("n", "Tiempos muertos", { num: true, title: "Tiempos muertos pedidos con al menos 45 s de juego antes y después dentro del cuarto" }),
  T("antes", "Dif. 2 min antes", { num: true, fmt: fsigno, title: "Diferencia de puntos media del equipo en los 2 minutos anteriores al tiempo muerto" }), T("despues", "Dif. 2 min después", { num: true, fmt: fsigno, title: "Diferencia de puntos media en los 2 minutos siguientes" }),
  T("mejora", "Cambio", { num: true, fmt: fsigno, title: "Después − antes" }), T("mejoran", "% que mejoran", { num: true, fmt: fpct, title: "Porcentaje de tiempos muertos tras los que el equipo mejora su diferencia" })];

function filasFinal(eq) {
  return eq.map((e) => ({ equipo: e.equipo, pj: e.pj, g: e.final.g, gan: e.final.gan, pf: div(e.final.pf, e.final.g), pc: div(e.final.pc, e.final.g), dif: div(e.final.pf - e.final.pc, e.final.g) }));
}
const colsFinal = () => [EQ, PJ, T("g", "Partidos igualados", { num: true, title: "Partidos con 5 puntos o menos de diferencia al empezar los últimos 5 minutos del cuarto cuarto" }), T("gan", "Ganados", { num: true }),
  T("pf", "Pts a favor", { num: true, fmt: f1, title: "Puntos anotados de media en esos 5 minutos" }), T("pc", "Pts en contra", { num: true, fmt: f1 }), T("dif", "Dif.", { num: true, fmt: fsigno })];

const ORDEN_INICIAL = { origen: "perdida_pp", ritmo: "delante_ritmo", cuartos: "dif0", muertos: "mejora", final: "dif", asist: "n", rot: "max_min" };
function tablaGenerica(id, cols, filas, titulo, sub, foco, nota) {
  const orden = ordenDe(id, { col: ORDEN_INICIAL[id], dir: -1 }), rer = E.rerender;
  const cs = foco ? cols.filter((c) => c.key !== "equipo") : cols;
  return h("div", null, h("h3", { style: { display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" } }, titulo, h("span", { class: "sub", text: sub }), h("span", { style: { flex: 1 } }), botonCSV({ cols: cs, filas, orden, nombre: nombreArchivo(id, foco, S.data.temporada) })),
    tabla({ cols: cs, filas, orden, onOrden: (o) => { E.orden[id] = o; rer(); }, vacioTxt: "Sin datos" }), nota ? h("p", { class: "nota-kpi", text: nota }) : null);
}

const apellidoCorto = (n) => { const p = String(n).trim().split(/\s+/); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(" ")}` : n; };
const MAX_ASIST = 12; // jugadores que más asisten o anotan tras asistencia: la matriz sigue siendo legible

/** Matriz de asistencias de un equipo: quien asiste en filas, quien anota en columnas, el color es el número de asistencias. */
function panelAsist(d, foco) {
  const equipos = [...new Set(d.asistencias.map((a) => a.equipo))].sort((a, b) => a.localeCompare(b, "es"));
  if (!equipos.length) return vacioMsg("Sin asistencias registradas.");
  const eq = foco && equipos.includes(foco) ? foco : equipos.includes(E.asistEq) ? E.asistEq : equipos[0];
  const lista = d.asistencias.filter((a) => a.equipo === eq);
  const dado = new Map(), recibido = new Map(), celda = new Map();
  for (const a of lista) {
    dado.set(a.de, (dado.get(a.de) || 0) + a.n); recibido.set(a.a, (recibido.get(a.a) || 0) + a.n); celda.set(a.de + "\u0001" + a.a, a.n);
  }
  const todos = [...new Set([...dado.keys(), ...recibido.keys()])].sort((x, y) => ((dado.get(y) || 0) + (recibido.get(y) || 0)) - ((dado.get(x) || 0) + (recibido.get(x) || 0)));
  const jug = todos.slice(0, MAX_ASIST), max = Math.max(1, ...lista.filter((a) => jug.includes(a.de) && jug.includes(a.a)).map((a) => a.n));
  const total = lista.reduce((t, a) => t + a.n, 0);
  const col = (n) => (n ? { background: `color-mix(in srgb, var(--accent, #f4571d) ${Math.round(12 + (88 * n) / max)}%, transparent)`, color: n / max > 0.55 ? "#fff" : "inherit" } : {});
  const matriz = h("div", { class: "tabla-wrap" }, h("table", { class: "tabla matriz-asist" },
    h("thead", null, h("tr", null, h("th", { class: "esq", scope: "col", title: "Filas: quien asiste. Columnas: quien anota." }, "Asiste ↓ · Anota →"),
      ...jug.map((j) => h("th", { class: "num vert", scope: "col", title: j }, h("span", { text: apellidoCorto(j) }))), h("th", { class: "num", scope: "col", text: "Total" }))),
    h("tbody", null, jug.map((de) => h("tr", null, h("th", { class: "txt", scope: "row", title: de, text: apellidoCorto(de) }),
      ...jug.map((a) => { const n = celda.get(de + "\u0001" + a) || 0; return h("td", { class: "num", style: col(n), title: n ? `${de} → ${a}: ${n}` : "", text: n || (de === a ? "·" : "") }); }),
      h("td", { class: "num", text: dado.get(de) || 0, style: { fontWeight: 700 } }))),
      h("tr", null, h("th", { class: "txt", scope: "row", text: "Recibidas" }), ...jug.map((a) => h("td", { class: "num", style: { fontWeight: 700 }, text: recibido.get(a) || 0 })), h("td", { class: "num", style: { fontWeight: 700 }, text: total })))));
  const top = lista.slice().sort((x, y) => y.n - x.n).slice(0, 5);
  const csv = { cols: [EQ, T("de", "Asiste"), T("a", "Anota"), T("n", "Asistencias", { num: true })], filas: lista.slice().sort((x, y) => y.n - x.n), orden: { col: "n", dir: -1 } };
  return h("div", null, h("h3", { style: { display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap" } }, "Asistencias", h("span", { class: "sub", text: "quién asiste a quién" }), h("span", { style: { flex: 1 } }),
    foco ? null : h("select", { "aria-label": "Equipo", onchange: (e) => { E.asistEq = e.target.value; E.rerender(); } }, equipos.map((q) => h("option", { value: q, selected: q === eq ? "" : null, text: q }))),
    botonCSV({ ...csv, nombre: nombreArchivo("asistencias", eq, S.data.temporada) })),
    matriz,
    h("p", { class: "nota-kpi", text: `Las ${jug.length} personas que más asisten o anotan tras asistencia de ${eq} (${total} asistencias en total). Cuanto más intenso el color, más asistencias de esa pareja. Mejores parejas: ${top.map((a) => `${apellidoCorto(a.de)} → ${apellidoCorto(a.a)} (${a.n})`).join(", ") || "—"}.` }));
}

function filasRot(d, foco) {
  return d.rotacion.filter((r) => !foco || r.equipo === foco).map((r) => ({ ...r, medio: div(r.seg / 60, r.tramos), max_min: r.max / 60, final_min: r.final_seg / 60 }));
}
const colsRot = () => [T("jugador", "Jugador"), EQ, PJ, T("tramos", "Tramos", { num: true, title: "Veces que ha entrado a pista" }), T("medio", "Min por tramo", { num: true, fmt: f1, title: "Minutos seguidos en pista de media" }),
  T("max_min", "Tramo más largo", { num: true, fmt: f1, title: "Minutos seguidos en pista, el máximo" }), T("final_pj", "Finales", { num: true, title: "Partidos igualados que ha jugado" }),
  T("final_min", "Min en finales", { num: true, fmt: f1, title: "Minutos en pista en los últimos 5 minutos de partidos igualados" }), T("final_pts", "Pts en finales", { num: true })];

/** Pestaña «Jugada a jugada» de *Equipos*. */
export function panelJugadaAJugada(foco, rerender) {
  if (MODO !== "nativo") return h("div", null, vacioMsg("El análisis del jugada a jugada se calcula en la app del Mac."));
  E.rerender = rerender;
  const d = cargar(rerender);
  const barra = tabsBar(SUB, E.sub, (v) => { E.sub = v; rerender(); });
  if (!d) return h("div", null, barra, vacioMsg("Calculando…"));
  if (!d.equipos.length) return h("div", null, barra, vacioMsg(E.cache.error || "Este grupo no tiene el jugada a jugada guardado. Pulsa «Actualizar» en Datos para bajarlo."));
  const eq = d.equipos.filter((e) => !foco || e.equipo === foco);
  const por = { origen: () => tablaGenerica("origen", colsOrigen(), filasOrigen(eq), "Origen de los puntos", "de dónde salen los puntos de cada equipo", foco, "PPP = puntos por posesión. «Pos» son las posesiones por partido que empiezan de esa forma. Los puntos que no encajan en ninguna (primera posesión, tiros libres sueltos, rebotes sin anotar) no se cuentan aquí."),
    ritmo: () => tablaGenerica("ritmo", colsRitmo(), filasRitmo(eq), "Ritmo y marcador", "cómo cambia el equipo según vaya ganando o perdiendo", foco, "Ritmo = posesiones por 40 minutos de juego. «Delante» y «detrás» miran el marcador en cada jugada."),
    cuartos: () => tablaGenerica("cuartos", colsCuartos(), filasCuartos(eq), "Por cuarto", "diferencia, posesiones y puntos por posesión de cada cuarto", foco, "Las prórrogas no se incluyen."),
    muertos: () => tablaGenerica("muertos", colsMuertos(), filasMuertos(eq), "Tiempos muertos", "qué pasa en los 2 minutos antes y después", foco, "Se compara la diferencia de puntos del equipo que pide el tiempo muerto. Lo normal es que lo pida cuando va perdiendo: un «antes» negativo y un «después» mejor indica que funciona."),
    final: () => tablaGenerica("final", colsFinal(), filasFinal(eq), "Final igualado", "últimos 5 minutos del cuarto cuarto, en partidos con 5 puntos o menos", foco, "Solo cuentan los partidos que llegan igualados a los últimos 5 minutos."),
    asist: () => panelAsist(d, foco),
    rot: () => tablaGenerica("rot", colsRot(), filasRot(d, foco), "Rotación y cierre", "cuánto tiempo seguido juega cada uno y quién cierra", foco, "Un tramo es el tiempo seguido en pista entre una entrada y una salida; el descanso entre cuartos no corta el tramo.") };
  return h("div", null, barra, por[E.sub]());
}

/** Pestaña «Análisis» del partido: las mismas cifras, de los dos equipos de ese partido. */
export function panelAnalisisPartido(p, rerender) {
  const d = cargar(rerender);
  if (!d) return vacioMsg("Calculando…");
  const par = d.partidos[p.partido_id];
  if (!par) return vacioMsg("Este partido no tiene el jugada a jugada guardado. Pulsa «Actualizar» en Datos para bajarlo.");
  const [a, b] = par, nom = [p.equipo_local, p.equipo_visitante];
  const q = (e, i, k) => e[k][i] ?? 0;
  const filas = [];
  for (const [k, t] of ORIGENES) filas.push([`Puntos ${t}`, ...[a, b].map((e) => `${e.origen[k].pts} (${e.origen[k].n} pos.)`)]);
  filas.push(["Ritmo (pos./40 min)", ...[a, b].map((e) => f1(div(Object.values(e.estado).reduce((s, x) => s + x.pos, 0) * 2400, Object.values(e.estado).reduce((s, x) => s + x.seg, 0))))]);
  for (let i = 0; i < Math.max(a.pts_q.length, 4); i++) filas.push([`${i < 4 ? "Cuarto " + (i + 1) : "Prórroga " + (i - 3)}: puntos (posesiones)`, ...[a, b].map((e) => `${q(e, i, "pts_q")} (${f1(q(e, i, "pos_q"))})`)]);
  filas.push(["Tiempos muertos: dif. 2 min antes → después", ...[a, b].map((e) => (e.tm.length ? e.tm.map((t) => `${fsigno(t[0])} → ${fsigno(t[1])}`).join(" · ") : "—"))]);
  filas.push(["Final (últimos 5 min, si estaba igualado)", ...[a, b].map((e) => (e.clutch ? `${e.clutch.pf} a favor, ${e.clutch.pc} en contra` : "no igualado"))]);
  return h("div", null, h("div", { class: "tabla-wrap" }, h("table", { class: "tabla" }, h("thead", null, h("tr", null, h("th", { scope: "col" }), h("th", { class: "num", scope: "col", text: nom[0] }), h("th", { class: "num", scope: "col", text: nom[1] }))),
    h("tbody", null, filas.map((r) => h("tr", null, h("td", { class: "txt", text: r[0] }), h("td", { class: "num", text: r[1] }), h("td", { class: "num", text: r[2] })))))),
    h("p", { class: "nota-kpi", text: "Calculado del jugada a jugada de la FEB. Las posesiones son tiros de campo + 0,44 × tiros libres + pérdidas − rebotes ofensivos." }));
}
