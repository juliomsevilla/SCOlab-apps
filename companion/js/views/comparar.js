// Pestaña «Comparar» de Equipos: pantalla dividida con las métricas de los equipos elegidos y su puesto en la liga en cada una.
import { h, vacioMsg, conAyuda, icono } from "../util.js";
import { S } from "../state.js";
import { GRUPOS_METRICAS, metricasEquipos, puestoLiga, metrica } from "../metricas.js";
import { MODO, invoke } from "../api.js";
import { documentoHtml, esc } from "../mdx.js";
import { foto, refEquipo } from "../imagenes.js";

const MAX = 4;
// Informe de dos o más equipos (PDF): las métricas que mira un entrenador antes de un partido, agrupadas como en sus informes.
const INFORME = [["General", ["ritmo", "neto"]],
  ["Ataque", ["oer", "efg", "ppt2", "ppt3", "orb_pct", "per_pct", "fta_rate", "tlp"]],
  ["Defensa", ["der", "riv_efg", "riv_ppt2", "riv_ppt3", "drb_pct", "riv_per_pct", "riv_fta_rate"]]];
const ETIQUETA_INFORME = { ritmo: "Pace", neto: "NET Rating", oer: "OER", efg: "eFG%", orb_pct: "OREB%", per_pct: "Tov% (pérdidas)", fta_rate: "FTA Rate", tlp: "FT%",
  der: "DER", riv_efg: "Opp eFG%", riv_ppt2: "Opp PPT2", riv_ppt3: "Opp PPT3", drb_pct: "DREB%", riv_per_pct: "Opp Tov% (pérdidas provocadas)", riv_fta_rate: "Opp FTA Rate" };
const CSS_INFORME = `body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;max-width:none;margin:24px}h1{margin:0 0 4px;color:#1f3864;font-size:26px}p.sub{margin:0 0 12px;color:#555}
table.inf{width:100%;border-collapse:collapse;font-size:13px}table.inf th,table.inf td{border:1px solid #cfd5df;padding:5px 9px;text-align:right}table.inf th:first-child,table.inf td:first-child{text-align:left}
table.inf thead th{background:#1f3864;color:#fff}table.inf tr.g td{background:#d9e2f3;color:#1f3864;font-weight:700;text-align:left}
td.top{background:#c6efce;color:#1e6b2b;font-weight:700}td.low{background:#ffc7ce;color:#9c0006;font-weight:700}.nota{font-size:12px;color:#444;margin-top:10px}`;
/** Puestos que se pintan: los 4 primeros y los 4 últimos de 14 equipos (en proporción si hay más o menos). */
const extremo = (de) => Math.max(1, Math.round(de * 0.29));
function informeHtml(equipos, todas, ambito) {
  const n = todas.size, k = extremo(n), cab = equipos.map((e) => `<th>${esc(e)}</th><th>Ranking</th>`).join("");
  const filas = INFORME.flatMap(([titulo, claves]) => [`<tr class="g"><td colspan="${1 + equipos.length * 2}">${titulo}</td></tr>`,
    ...claves.map((c) => { const m = metrica(c);
      return `<tr><td>${esc(ETIQUETA_INFORME[c] || m.label)}</td>${equipos.map((e) => {
        const p = puestoLiga(todas, e, m), tono = !p || (!m.mejor && c !== "ritmo") ? "" : p.puesto <= k ? "top" : p.puesto > p.de - k ? "low" : "";
        return `<td class="${tono}">${esc(m.fmt(todas.get(e)[c]))}</td><td class="${tono}">${p ? p.puesto : "—"}</td>`; }).join("")}</tr>`; })]);
  return `<h1>${esc(equipos.join(" vs "))}</h1><p class="sub">Comparativa de estadísticas avanzadas y ranking sobre ${n} equipos ${ambito}</p>
<p class="nota"><b>Ranking:</b> 1 = mejor, ${n} = peor. En defensa (DER y Opp) y en pérdidas (Tov%) el 1 es el valor más bajo; en Opp Tov% el 1 es el más alto (más pérdidas provocadas); en Pace el 1 es el más rápido. <b style="color:#1e6b2b">Verde</b> = puestos 1 a ${k}. <b style="color:#9c0006">Rojo</b> = puestos ${n - k + 1} a ${n}.</p>
<table class="inf"><thead><tr><th>Métrica</th>${cab}</tr></thead><tbody>${filas.join("")}</tbody></table>
<p class="nota">Medias de la temporada con los partidos jugados. Las posesiones se estiman: tiros de campo + 0,44 × tiros libres + pérdidas − rebotes ofensivos; puede diferir algo de otras herramientas.</p>`;
}
async function guardarInforme(equipos, todas, ambito, estado) {
  try {
    const T = window.__TAURI__, titulo = equipos.join(" vs ");
    const ruta = await T.dialog.save({ defaultPath: `${titulo.replace(/[^\wÀ-ÿ .-]+/g, "_")}.pdf`, filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (!ruta) return;
    estado.textContent = "Generando PDF…";
    await invoke("notas_pdf", { html: documentoHtml(titulo, informeHtml(equipos, todas, ambito)).replace("</style>", CSS_INFORME + "</style>"), ruta });
    estado.textContent = "PDF guardado.";
  } catch (e) { estado.textContent = `No se pudo generar el PDF: ${e}`; }
}
const C = { db: "", equipos: [] };

export function panelComparar(f, rerender) {
  const D = S.data, todas = metricasEquipos(D), nombres = [...todas.keys()].sort((a, b) => a.localeCompare(b, "es"));
  if (nombres.length < 2) return vacioMsg("Aún no hay datos suficientes", "Hacen falta al menos dos equipos con partidos jugados.");
  C.equipos = C.equipos.filter((e) => todas.has(e));
  if (f.eq && C.foco !== f.eq && todas.has(f.eq)) C.equipos = [f.eq, ...C.equipos.filter((e) => e !== f.eq)].slice(0, MAX); // el equipo filtrado arriba entra el primero
  C.foco = f.eq;
  const orden = D.clasificacion.map((c) => c.equipo).filter((e) => todas.has(e));
  for (const e of [...orden, ...nombres]) { if (C.equipos.length >= 2) break; if (!C.equipos.includes(e)) C.equipos.push(e); }
  const elegidos = C.equipos;
  const ambito = S.completo?.es_categoria && !D.ambito_grupo ? "de toda la categoría" : "del grupo", estadoPdf = h("span", { class: "vid-ayuda", role: "status" });
  const card = h("div", null, h("h2", { text: "Comparador de equipos" }, h("span", { class: "sub", text: `medias por partido y puesto entre los ${nombres.length} equipos ${ambito}` }),
    MODO === "nativo" ? h("span", { class: "acciones" }, estadoPdf, h("button", { type: "button", class: "btn", title: "Informe en PDF con las métricas clave de los equipos elegidos y su puesto en la liga", onclick: () => guardarInforme(C.equipos, todas, ambito, estadoPdf) }, icono("imprimir"), " Informe PDF")) : null));
  const cab = elegidos.map((e, i) => h("th", { scope: "col" }, h("div", { class: "cmp-cab" }, foto(refEquipo(e), "escudo grande"),
    h("select", { "aria-label": `Equipo ${i + 1}`, onchange: (ev) => { const v = ev.target.value, j = elegidos.indexOf(v); if (j >= 0) elegidos[j] = e; elegidos[i] = v; rerender(); } }, nombres.map((n) => h("option", { value: n, selected: n === e || null }, n))),
    h("small", { text: `${todas.get(e).pj} partidos` }),
    elegidos.length > 2 ? h("button", { type: "button", class: "btn fantasma", onclick: () => { elegidos.splice(i, 1); rerender(); } }, "Quitar") : null)));
  const libre = [...orden, ...nombres].find((n) => !elegidos.includes(n));
  if (elegidos.length < MAX && libre) card.append(h("div", { class: "cmp-anadir" }, h("button", { type: "button", class: "btn", onclick: () => { elegidos.push(libre); rerender(); } }, "+ Añadir equipo")));
  const filas = GRUPOS_METRICAS.flatMap(([, titulo, ms]) => [h("tr", { class: "cmp-grupo" }, h("th", { colspan: elegidos.length + 1, scope: "colgroup", text: titulo })),
    ...ms.map((m) => {
      const vals = elegidos.map((e) => todas.get(e)[m.key]), validos = vals.filter((v) => v != null);
      const mejor = m.mejor && validos.length > 1 && new Set(validos.map((v) => v.toFixed(4))).size > 1 ? (m.mejor > 0 ? Math.max(...validos) : Math.min(...validos)) : null;
      return h("tr", null, h("th", { scope: "row" }, conAyuda(m.label, m.ayuda, m.label)), elegidos.map((e, i) => {
        const p = puestoLiga(todas, e, m), tono = !p || !m.mejor ? "" : p.puesto <= Math.ceil(p.de / 3) ? "alto" : p.puesto > p.de - Math.ceil(p.de / 3) ? "bajo" : "";
        return h("td", null, h("span", { class: "cmp-v" + (mejor != null && vals[i] === mejor ? " mejor" : ""), text: m.fmt(vals[i]) }), " ", p ? h("span", { class: `cmp-p ${tono}`, title: `Puesto ${p.puesto} de ${p.de}`, text: `${p.puesto}º/${p.de}` }) : null);
      }));
    })]);
  card.append(h("div", { class: "tabla-wrap" }, h("table", { class: "tabla comparador" }, h("thead", null, h("tr", null, h("th", { scope: "col", text: "Métrica" }), cab)), h("tbody", null, filas))),
    h("p", { class: "nota-kpi", text: "En verde y en negrita, el mejor de los equipos comparados. Junto a cada valor, su puesto en la liga (1º = el mejor; en pérdidas, faltas y lo que concede, el más bajo). El color del puesto marca el tercio alto y el bajo. En métricas sin «mejor» (posesiones, intentos) el 1º es el valor más alto." }));
  return card;
}
