// Gráficos de un partido desde su jugada a jugada (solo app del Mac): evolución del marcador con rachas y tiempos muertos, y línea de pista de cada jugador.
import { h, s, vacioMsg } from "../util.js";
import { S } from "../state.js";
import { invoke } from "../api.js";
import { canastas, lineaDiferencia, rachas, tramosPista, tiemposMuertos, duracionTotal, duracionCuarto, etiquetaCuarto } from "../partido-modelo.js";

const COLOR = ["var(--accent, #f4571d)", "var(--win, #5b5bd6)"];
const apellido = (n) => { const p = String(n || "").trim().split(/\s+/); return p.length > 1 ? `${p[0][0]}. ${p.slice(1).join(" ")}` : n || ""; };
const cache = new Map();

/** Eventos del partido (se piden una vez por partido). */
export async function cargarJugadas(p) {
  const k = `${S.db}|${p.partido_id}`;
  if (!cache.has(k)) cache.set(k, invoke("leer_jugadas", { db: S.db, partidoId: p.partido_id }).then((r) => r.eventos).catch((e) => { cache.delete(k); throw e; }));
  return cache.get(k);
}

function separadoresCuartos(svg, total, x, y0, y1, etiquetaY) {
  let t = 0;
  for (let q = 1; t < total; q++) {
    svg.append(s("line", { x1: x(t), x2: x(t), y1: y0, y2: y1, stroke: "var(--linea)", "stroke-width": 1, "stroke-dasharray": t ? "3 4" : "", opacity: 0.6 }));
    svg.append(s("text", { x: x(t) + 5, y: etiquetaY, style: { fontSize: "11px", fill: "var(--suave)" } }, q <= 4 ? `C${q}` : `P${q - 4}`));
    t += duracionCuarto(q);
  }
}

export function panelMarcador(p, ev) {
  if (!ev.length) return vacioMsg("Este partido no tiene el jugada a jugada guardado. Pulsa «Actualizar» en Datos para bajarlo.");
  const W = 760, H = 280, ml = 40, mr = 12, mt = 22, mb = 26, total = duracionTotal(ev);
  const l = lineaDiferencia(ev), maxAbs = Math.max(10, ...l.map((x) => Math.abs(x.dif))), tope = Math.ceil(maxAbs / 5) * 5;
  const x = (t) => ml + (t / total) * (W - ml - mr), y = (d) => mt + ((tope - d) / (2 * tope)) * (H - mt - mb), y0 = y(0);
  const svg = s("svg", { class: "grafico-partido", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Evolución de la diferencia de puntos: ${p.equipo_local} menos ${p.equipo_visitante}` });
  const id = "gp" + Math.random().toString(36).slice(2, 7);
  svg.append(s("defs", null, s("clipPath", { id: id + "a" }, s("rect", { x: ml, y: mt, width: W - ml - mr, height: y0 - mt })), s("clipPath", { id: id + "b" }, s("rect", { x: ml, y: y0, width: W - ml - mr, height: H - mb - y0 }))));
  for (let d = -tope; d <= tope; d += tope / 2) { svg.append(s("line", { x1: ml, x2: W - mr, y1: y(d), y2: y(d), stroke: "var(--linea)", opacity: d ? 0.25 : 0.7, "stroke-width": d ? 1 : 1.4 })); svg.append(s("text", { x: ml - 6, y: y(d) + 4, "text-anchor": "end", style: { fontSize: "11px", fill: "var(--suave)" } }, d > 0 ? "+" + d : String(d))); }
  const ruta = l.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.dif).toFixed(1)}`).join("") + `L${x(total)},${y0}L${x(0)},${y0}Z`;
  svg.append(s("path", { d: ruta, fill: COLOR[0], opacity: 0.55, "clip-path": `url(#${id}a)` }), s("path", { d: ruta, fill: COLOR[1], opacity: 0.55, "clip-path": `url(#${id}b)` }));
  svg.append(s("path", { d: l.map((q, i) => `${i ? "L" : "M"}${x(q.t).toFixed(1)},${y(q.dif).toFixed(1)}`).join(""), fill: "none", stroke: "var(--texto)", "stroke-width": 1.5, "stroke-linejoin": "round" }));
  separadoresCuartos(svg, total, x, mt, H - mb, 14);
  for (const m of tiemposMuertos(ev)) svg.append(s("path", { d: `M${x(m.t)},${H - mb + 3}l-4,8h8z`, fill: COLOR[m.eq] }, s("title", null, `Tiempo muerto ${m.eq ? p.equipo_visitante : p.equipo_local} (${etiquetaCuarto(m.t)})`)));
  svg.__exp = { svg, csv: { cab: ["Segundo", "Diferencia (local − visitante)"], filas: l.map((q) => [q.t, q.dif]) } };

  const rs = rachas(ev, 8).sort((a, b) => b.pts - a.pts), cs = canastas(ev);
  const cambios = cs.reduce((n, c, i) => n + (i && Math.sign(c.ml - c.mv) * Math.sign(cs[i - 1].ml - cs[i - 1].mv) < 0 ? 1 : 0), 0);
  const empates = cs.filter((c) => c.ml === c.mv).length, mayor = [Math.max(0, ...l.map((q) => q.dif)), Math.max(0, ...l.map((q) => -q.dif))];
  return h("div", null,
    h("div", { class: "leyenda-gp" }, h("span", null, h("i", { style: { background: COLOR[0] } }), p.equipo_local, " por delante"), h("span", null, h("i", { style: { background: COLOR[1] } }), p.equipo_visitante, " por delante"), h("span", { class: "sub", text: "▲ tiempo muerto" })),
    h("div", { class: "tabla-wrap" }, svg),
    h("p", { class: "nota-kpi", text: `Cambios de ventaja: ${cambios} · empates: ${empates} · mayor ventaja de ${p.equipo_local}: ${mayor[0]} · de ${p.equipo_visitante}: ${mayor[1]}.` }),
    h("h3", { style: { margin: "14px 0 6px" }, text: "Rachas (8 o más puntos seguidos)" }),
    rs.length ? h("ul", { class: "rachas" }, rs.map((r) => h("li", null, h("b", { style: { color: COLOR[r.eq] }, text: `${r.pts}-0` }), ` ${r.eq ? p.equipo_visitante : p.equipo_local} · de ${etiquetaCuarto(r.ini)} a ${etiquetaCuarto(r.fin)} · del ${r.antes[0]}-${r.antes[1]} al ${r.despues[0]}-${r.despues[1]}`)))
      : h("p", { class: "nota-kpi", text: "Ningún equipo enlazó 8 puntos sin respuesta." }));
}

export function panelPista(p, ev) {
  if (!ev.length) return vacioMsg("Este partido no tiene el jugada a jugada guardado. Pulsa «Actualizar» en Datos para bajarlo.");
  const filas = S.data.partidosJugador.filter((r) => r.partido_id === p.partido_id && r.jugador_id);
  const tit = filas.filter((r) => r.titular).map((r) => r.jugador_id), mapa = tramosPista(ev, tit), total = duracionTotal(ev);
  const W = 760, ml = 180, mr = 12, fila = 22, mt = 20, equipos = [p.equipo_local, p.equipo_visitante];
  const x = (t) => ml + (t / total) * (W - ml - mr);
  const lista = equipos.map((eq) => filas.filter((r) => r.equipo === eq && mapa.get(r.jugador_id)?.seg > 0).sort((a, b) => mapa.get(b.jugador_id).seg - mapa.get(a.jugador_id).seg));
  const H = mt + (lista[0].length + lista[1].length) * fila + 30;
  const svg = s("svg", { class: "grafico-partido", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Tiempo en pista de cada jugador" });
  separadoresCuartos(svg, total, x, mt - 4, H - 10, 12);
  let i = 0; const csv = [];
  equipos.forEach((eq, k) => {
    for (const r of lista[k]) {
      const m = mapa.get(r.jugador_id), yy = mt + i * fila;
      svg.append(s("text", { x: ml - 8, y: yy + 14, "text-anchor": "end", style: { fontSize: "12px", fill: "var(--texto)" } }, `${r.dorsal ? r.dorsal + " " : ""}${apellido(r.jugador)}`.slice(0, 26)));
      svg.append(s("line", { x1: ml, x2: W - mr, y1: yy + 10, y2: yy + 10, stroke: "var(--linea)", opacity: 0.18 }));
      for (const [a, b] of m.tramos) svg.append(s("rect", { x: x(a), y: yy + 3, width: Math.max(1.5, x(b) - x(a)), height: 14, rx: 2, fill: COLOR[k], opacity: 0.85 }, s("title", null, `${etiquetaCuarto(a)} – ${etiquetaCuarto(b)}`)));
      m.faltas.forEach((t, n) => svg.append(s("path", { d: `M${x(t)},${yy + 1}l3.5,6h-7z`, fill: n >= 4 ? "#c62828" : "var(--texto)" }, s("title", null, `Falta ${n + 1} (${etiquetaCuarto(t)})`))));
      csv.push([eq, r.jugador, Math.round(m.seg), m.faltas.length]);
      i++;
    }
    if (!k) i += 0.5;
  });
  svg.__exp = { svg, csv: { cab: ["Equipo", "Jugador", "Segundos en pista", "Faltas"], filas: csv } };
  return h("div", null,
    h("div", { class: "leyenda-gp" }, h("span", null, h("i", { style: { background: COLOR[0] } }), p.equipo_local), h("span", null, h("i", { style: { background: COLOR[1] } }), p.equipo_visitante), h("span", { class: "sub", text: "▼ falta (roja: 5.ª)" })),
    h("div", { class: "tabla-wrap" }, svg),
    h("p", { class: "nota-kpi", text: "Cada barra es un tramo en pista, reconstruido de las sustituciones de la FEB: los segundos de cada jugador coinciden con los minutos de su acta." }));
}
