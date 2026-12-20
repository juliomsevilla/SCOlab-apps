// «Mis equipos»: equipos y jugadores creados por el usuario (no están en la FEB). Lista, ficha con plantilla y ficha del jugador.
import { h, icono, dialogo, tabsBar, vacioMsg } from "../util.js";
import { invoke, MODO } from "../api.js";
import { S, paramHash, hashDe, leerHash } from "../state.js";
import { foto, botonImagen, cargarImagenes } from "../imagenes.js";
import { POSICIONES } from "../posiciones.js";
import { esPropio, nombreCompleto, temporadaActual, COMPETICION_DIRECTO } from "../equipos-conocidos.js";
import { fijarEquipoEnFoco, payloadDe, olvidarPayloads } from "./vinculo.js";
import { pintarInspector } from "./inspector.js";
import { fichaJugador } from "./jugadores.js";
import { modulos } from "../modulos.js";

const EDITA = () => MODO === "nativo";
const V = { archivados: false, temporada: new Map() };

export const refPropio = (e) => ({ clave: `e:${e.id}`, url: null, texto: e.nombre });
export const hashMis = (id, ju) => `#/equipo?mis=1${id ? `&id=${encodeURIComponent(id)}` : ""}${ju ? `&ju=${encodeURIComponent(ju)}` : ""}`;

export function pestanasEquipos(actual) {
  if (!modulos().estadisticas) return null;
  const barra = tabsBar([["liga", "Liga"], ["mis", "Mis equipos"]], actual, (v) => {
    if (v === actual) return;
    if (v === "mis") { location.hash = hashMis(); return; }
    location.hash = S.db ? hashDe({ view: "equipo", db: S.db, f: leerHash().f }) : "#/equipo?liga=1";
  });
  barra.classList.add("eq-secciones");
  return barra;
}

const fallo = (x) => dialogo("No se pudo completar", h("p", { text: typeof x === "string" ? x : x?.message || String(x) }));
const intenta = async (f) => { try { await f(); olvidarPayloads(); return true; } catch (x) { fallo(x); return false; } };
const boton = (texto, accion, clase = "btn", extra = {}) => h("button", { type: "button", class: clase, onclick: accion, ...extra }, texto);
const campo = (etiqueta, control) => h("div", { class: "campo" }, h("label", null, etiqueta, control));
const texto = (valor, extra = {}) => h("input", { type: "text", value: valor || "", autocomplete: "off", ...extra });

export async function vistaMisEquipos(root) {
  fijarEquipoEnFoco(null);
  const id = paramHash("id");
  await cargarImagenes();
  if (!S.grupos.length) S.grupos = await invoke("listar_grupos").catch(() => []);
  const cab = () => [h("div", { class: "titulo" }, h("h1", { text: "Equipos" }), h("p", { text: "Los equipos que creas tú: no hace falta que estén en la FEB." })), pestanasEquipos("mis")].filter(Boolean);
  try {
    if (id) await ficha(root, id, cab); else await lista(root, cab);
  } catch (x) { root.replaceChildren(...cab(), vacioMsg("Mis equipos no está disponible", String(x?.message || x))); }
  pintarInspector();
}

async function lista(root, cab) {
  const todos = await invoke("listar_mis_equipos", { archivados: true });
  const visibles = todos.filter((e) => V.archivados || !e.archivado_ms);
  const repintar = () => vistaMisEquipos(root);
  const oficiales = S.grupos.filter((g) => g.competicion !== COMPETICION_DIRECTO);
  root.replaceChildren(...cab(), h("div", { class: "card" },
    h("div", { class: "mis-acciones" },
      EDITA() ? boton("Nuevo equipo", nuevoEquipo, "btn primario") : null,
      EDITA() && oficiales.length && modulos().estadisticas ? boton("Crear a partir de un equipo de la FEB", () => desdeFeb(oficiales)) : null,
      todos.some((e) => e.archivado_ms) ? boton(V.archivados ? "Ocultar archivados" : "Ver archivados", () => { V.archivados = !V.archivados; repintar(); }, "btn fantasma") : null),
    visibles.length ? h("div", { class: "mis-rejilla" }, visibles.map((e) => h("a", { class: "mis-tarjeta" + (e.archivado_ms ? " archivado" : ""), href: hashMis(e.id) },
      foto(refPropio(e), "escudo grande"),
      h("span", { class: "mis-datos" }, h("b", { text: e.nombre }), h("small", { text: [e.categoria, e.liga].filter(Boolean).join(" · ") || "Sin categoría" }),
        h("small", { text: `${e.n_jugadores} ${e.n_jugadores === 1 ? "jugador" : "jugadores"}${e.archivado_ms ? " · archivado" : ""}` })))))
      : vacioMsg("Aún no tienes equipos propios", "Crea el primero para enlazar con él notas, tácticas y vídeos.")));
}

function nuevoEquipo() {
  const nombre = texto("", { placeholder: "Nombre del equipo" });
  const crear = async () => {
    let id;
    if (await intenta(async () => { id = await invoke("guardar_mi_equipo", { equipo: { nombre: nombre.value } }); })) { d.close(); location.hash = hashMis(id); }
  };
  nombre.addEventListener("keydown", (ev) => { if (ev.key === "Enter") crear(); });
  const d = dialogo("Nuevo equipo", h("div", { class: "nt-form" }, campo("Nombre", nombre), h("div", { class: "nt-acciones" }, boton("Cancelar", () => d.close()), boton("Crear equipo", crear, "btn primario"))));
  nombre.focus();
}

function desdeFeb(grupos) {
  const sg = h("select", null, grupos.map((g) => h("option", { value: g.db, text: `${g.temporada} · ${g.competicion} ${String(g.grupo).replace(/"/g, "")}` })));
  const se = h("select"), temporada = texto(temporadaActual());
  const equipos = async () => {
    const D = await payloadDe(sg.value);
    se.replaceChildren(...(D?.clasificacion || []).slice().sort((a, b) => a.equipo.localeCompare(b.equipo, "es")).map((c) => h("option", { value: c.equipo_id || c.equipo, text: c.equipo })));
  };
  sg.addEventListener("change", equipos);
  const crear = async () => {
    if (!se.value) return;
    let id;
    if (await intenta(async () => { id = await invoke("mi_equipo_desde_feb", { db: sg.value, equipoId: se.value, temporada: temporada.value }); })) { d.close(); location.hash = hashMis(id); }
  };
  const d = dialogo("Crear a partir de un equipo de la FEB", h("div", { class: "nt-form" },
    h("p", { text: "Copia el nombre, el color y la plantilla. Después puedes cambiar lo que quieras: es un equipo tuyo." }),
    campo("Grupo", sg), campo("Equipo", se), campo("Temporada de la plantilla", temporada),
    h("div", { class: "nt-acciones" }, boton("Cancelar", () => d.close()), boton("Crear equipo", crear, "btn primario"))));
  equipos();
}

/** Color opcional: hasta que se toca no se guarda ninguno. */
function campoColor(etiqueta, valor) {
  const el = h("input", { type: "color", value: valor || "#f4571d", "aria-label": etiqueta });
  let puesto = valor || null;
  el.addEventListener("input", () => { puesto = el.value; });
  return { el: campo(etiqueta, el), valor: () => puesto };
}

async function ficha(root, id, cab) {
  const e = await invoke("leer_mi_equipo", { id, temporada: V.temporada.get(id) ?? null });
  const temporada = e.temporada || temporadaActual();
  fijarEquipoEnFoco({ id: e.id, nombre: e.nombre, temporada });
  const repintar = () => vistaMisEquipos(root), ed = EDITA();
  const nombre = texto(e.nombre, { disabled: !ed || null }), corto = texto(e.nombre_corto, { disabled: !ed || null, maxlength: 12 });
  const categoria = texto(e.categoria, { disabled: !ed || null, placeholder: "Júnior, Sénior…" }), liga = texto(e.liga, { disabled: !ed || null });
  const color = campoColor("Color principal", e.color), color2 = campoColor("Color secundario", e.color2);
  const aviso = h("small", { role: "status" });
  const guardar = async () => {
    if (await intenta(() => invoke("guardar_mi_equipo", { equipo: { id: e.id, nombre: nombre.value, nombre_corto: corto.value, categoria: categoria.value, liga: liga.value, color: color.valor(), color2: color2.valor() } }))) repintar();
  };
  const datos = h("div", { class: "card" },
    h("h2", null, foto(refPropio(e), "escudo grande"), h("span", { class: "mis-nombre", text: e.nombre }), e.archivado_ms ? h("span", { class: "pill", text: "Archivado" }) : null),
    h("div", { class: "mis-campos", oninput: () => { aviso.textContent = "Cambios sin guardar"; } },
      campo("Nombre", nombre), campo("Nombre corto", corto), campo("Categoría", categoria), campo("Liga", liga), color.el, color2.el),
    ed ? h("div", { class: "mis-acciones" }, boton("Guardar", guardar, "btn primario"), aviso,
      botonImagen(refPropio(e), "Cambiar escudo", repintar), botonImagen({ clave: `c:${e.id}`, url: null, texto: e.nombre }, "Añadir camiseta", repintar, "Quitar camiseta"),
      boton(e.archivado_ms ? "Recuperar del archivo" : "Archivar", async () => { if (await intenta(() => invoke("archivar_mi_equipo", { id: e.id, archivado: !e.archivado_ms }))) repintar(); }, "btn fantasma"),
      boton("Borrar equipo", () => borrar(e), "btn fantasma")) : null);
  root.replaceChildren(...cab(), h("p", null, h("a", { class: "btn fantasma", href: hashMis() }, "← Todos mis equipos")), datos, plantilla(e, temporada, repintar));
  const pedido = paramHash("ju");
  const j = pedido && e.jugadores.find((x) => x.jugador_id === pedido);
  if (j) { history.replaceState(null, "", hashMis(e.id)); abrirJugador(e, j, repintar); }
}

function borrar(e) {
  const d = dialogo("Borrar equipo", h("div", { class: "nt-form" },
    h("p", { text: `Se borrará «${e.nombre}» y sus plantillas. Los jugadores no se borran. No se puede deshacer.` }),
    h("div", { class: "nt-acciones" }, boton("Cancelar", () => d.close()), boton("Borrar", async () => {
      d.close();
      if (await intenta(() => invoke("borrar_mi_equipo", { id: e.id }))) location.hash = hashMis();
    }, "btn primario"))));
}

function plantilla(e, temporada, repintar) {
  const ed = EDITA();
  const repetidos = e.jugadores.map((j) => j.dorsal).filter((d, i, a) => d && a.indexOf(d) !== i);
  const sel = h("input", { type: "text", list: "mis-temporadas", value: temporada, "aria-label": "Temporada de la plantilla", class: "mis-temporada",
    onchange: (ev) => { V.temporada.set(e.id, ev.target.value.trim()); repintar(); } });
  const dorsal = (j) => (ed ? h("input", { type: "text", inputmode: "numeric", maxlength: 2, class: "mis-dorsal", value: j.dorsal, "aria-label": `Dorsal de ${nombreCompleto(j)}`,
    onchange: async (ev) => { await intenta(() => invoke("poner_en_mi_plantilla", { equipoId: e.id, jugadorId: j.jugador_id, temporada, dorsal: ev.target.value.trim() })); repintar(); } }) : h("span", { text: j.dorsal || "—" }));
  return h("div", { class: "card" },
    h("h2", null, "Plantilla", h("span", { class: "sub", text: `${e.jugadores.length} ${e.jugadores.length === 1 ? "jugador" : "jugadores"}` }),
      h("div", { class: "acciones" }, sel, h("datalist", { id: "mis-temporadas" }, [...new Set([...e.temporadas, temporadaActual()])].map((t) => h("option", { value: t }))),
        ed ? boton("Añadir jugador", () => anadirJugador(e, temporada, repintar), "btn primario") : null)),
    repetidos.length ? h("p", { class: "vid-ayuda", role: "status", text: `Hay dorsales repetidos: ${[...new Set(repetidos)].join(", ")}.` }) : null,
    e.jugadores.length ? h("ul", { class: "mis-plantilla" }, e.jugadores.map((j) => h("li", null,
      dorsal(j),
      h("button", { type: "button", class: "mis-jugador", onclick: () => abrirJugador(e, j, repintar) }, foto({ clave: `j:${j.jugador_id}`, url: null, texto: nombreCompleto(j) }, "cara"), h("span", { text: nombreCompleto(j) })),
      h("small", { text: [j.posicion, j.posicion2].filter(Boolean).map((p) => POSICIONES[p] || p).join(" / ") || "Sin posición" }),
      ed ? boton(icono("cerrar"), async () => { if (await intenta(() => invoke("quitar_de_mi_plantilla", { equipoId: e.id, jugadorId: j.jugador_id, temporada }))) repintar(); }, "btn fantasma", { title: "Quitar de esta plantilla", "aria-label": `Quitar a ${nombreCompleto(j)} de la plantilla` }) : null)))
      : vacioMsg("Sin jugadores en esta temporada"));
}

async function anadirJugador(e, temporada, repintar) {
  const dentro = new Set(e.jugadores.map((j) => j.jugador_id));
  const otros = (await invoke("listar_mis_jugadores").catch(() => [])).filter((j) => !dentro.has(j.jugador_id));
  const nombre = texto(""), apellidos = texto(""), dorsal = texto("", { inputmode: "numeric", maxlength: 2 });
  const existente = h("select", null, h("option", { value: "", text: "Jugador nuevo" }), otros.map((j) => h("option", { value: j.jugador_id, text: nombreCompleto(j) })));
  const nuevos = h("div", { class: "nt-form" }, campo("Nombre", nombre), campo("Apellidos", apellidos));
  existente.addEventListener("change", () => { nuevos.hidden = !!existente.value; });
  const poner = async () => {
    const ok = await intenta(async () => {
      let id = existente.value;
      if (!id) {
        if (dorsal.value.trim() && !/^\d{1,2}$/.test(dorsal.value.trim())) throw new Error("El dorsal es un solo número de una o dos cifras.");
        id = await invoke("guardar_mi_jugador", { jugador: { nombre: nombre.value, apellidos: apellidos.value } });
      }
      await invoke("poner_en_mi_plantilla", { equipoId: e.id, jugadorId: id, temporada, dorsal: dorsal.value.trim() });
    });
    if (ok) { d.close(); repintar(); }
  };
  const d = dialogo("Añadir jugador", h("div", { class: "nt-form" },
    otros.length ? campo("Jugador", existente) : null, nuevos, campo("Dorsal", dorsal),
    h("div", { class: "nt-acciones" }, boton("Cancelar", () => d.close()), boton("Añadir", poner, "btn primario"))), `${e.nombre} · ${temporada}`);
}

/** La ficha de siempre, con los partidos de Directo en los que aparece (si los hay). */
async function abrirJugador(e, j, repintar) {
  const directos = [];
  for (const g of S.grupos.filter((x) => x.competicion === COMPETICION_DIRECTO)) { const D = await payloadDe(g.db); if (D) directos.push(D); }
  directos.sort((a, b) => String(b.temporada).localeCompare(String(a.temporada)));
  const D = directos.find((x) => x.jugadores.some((y) => y.jugador_id === j.jugador_id)) || null;
  const fila = D?.jugadores.find((y) => y.jugador_id === j.jugador_id);
  const ficha = { ...(fila || { partidos: 0 }), jugador: nombreCompleto(j), apellidos: j.apellidos || undefined, jugador_id: j.jugador_id, equipo: fila?.equipo || e.nombre,
    dorsal: j.dorsal, posicion: j.posicion, posicion2: j.posicion2 };
  fichaJugador(ficha, repintar, "resumen", { propio: { equipoId: e.id, equipo: e.nombre, temporada: V.temporada.get(e.id) || e.temporada, datos: D, nombre: j.nombre, apellidos: j.apellidos, nacimiento: j.nacimiento } });
}
