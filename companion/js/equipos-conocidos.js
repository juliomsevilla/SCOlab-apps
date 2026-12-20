// Equipos con los que se puede enlazar algo: los de la FEB (del grupo abierto) y los propios («Mis equipos»), con la misma forma.
import { invoke } from "./api.js";

export const DB_PROPIOS = "mis";
export const COMPETICION_DIRECTO = "SCOlab Directo";
export const esPropio = (id) => String(id || "").startsWith("mio-");
export const nombreCompleto = (j) => [j.nombre, j.apellidos].filter(Boolean).join(" ");
export const temporadaActual = (d = new Date()) => { const a = d.getFullYear() - (d.getMonth() < 6 ? 1 : 0); return `${a}/${a + 1}`; };

/** Lo que devuelve `listar_mis_equipos`; los archivados solo entran si ya están vinculados (ellos o un jugador suyo). */
export function normalizarPropios(equipos, vinculados = []) {
  return (equipos || []).filter((e) => !e.archivado_ms || vinculados.includes(e.id) || (e.jugadores || []).some((j) => vinculados.includes(j.jugador_id)))
    .map((e) => ({ id: e.id, nombre: e.nombre, origen: "propio", color: e.color || null, color2: e.color2 || null, temporada: e.temporadas?.[0] || "",
      jugadores: (e.jugadores || []).map((j) => ({ id: j.jugador_id, nombre: nombreCompleto(j), apellidos: j.apellidos || "", dorsal: j.dorsal || "", posicion: j.posicion || null, posicion2: j.posicion2 || null })) }));
}

export async function equiposPropios(vinculados = []) {
  try { return normalizarPropios(await invoke("listar_mis_equipos", { archivados: true }), vinculados); }
  catch { return []; } // este dispositivo no los tiene
}

export function unirEquipos(payload, propios) {
  const feb = (payload?.clasificacion || []).map((c) => ({ id: c.equipo_id || c.equipo, nombre: c.equipo, origen: "feb",
    jugadores: (payload.jugadores || []).filter((j) => j.equipo === c.equipo).map((j) => ({ id: j.jugador_id || j.jugador, nombre: j.jugador, dorsal: j.dorsal || "" })) }));
  return [...feb, ...propios];
}

export async function equiposConocidos({ db = "", vinculados = [] } = {}) {
  const P = db && db !== DB_PROPIOS ? await invoke("leer_payload", { db }).catch(() => null) : null;
  return unirEquipos(P, await equiposPropios(vinculados));
}

/** Los equipos propios con la forma de los datos de un grupo, para que vincular, dibujar y marcar no distingan el origen.
 *  Sus partidos son los registrados en Directo. */
export function payloadPropio(propios, directos = []) {
  const nombres = new Set(propios.map((e) => e.nombre));
  return {
    temporada: "",
    clasificacion: propios.map((e) => ({ equipo: e.nombre, equipo_id: e.id, color: e.color, color2: e.color2, temporada: e.temporada, logo: null })),
    equipos: propios.map((e) => e.nombre),
    jugadores: propios.flatMap((e) => e.jugadores.map((j) => ({ jugador: j.nombre, jugador_id: j.id, apellidos: j.apellidos, dorsal: j.dorsal, equipo: e.nombre, equipo_id: e.id, posicion: j.posicion, posicion2: j.posicion2 }))),
    partidos: directos.flatMap((P) => (P?.partidos || []).filter((p) => nombres.has(p.equipo_local) || nombres.has(p.equipo_visitante)).map((p) => ({ ...p, temporada: P.temporada }))),
    partidosJugador: [], tiros: [],
  };
}

/** Los documentos guardan el nombre que tenía al vincularlos: se pone el actual. `nombres`: id → nombre. */
export function renombrarPropios(docs, nombres) {
  const pon = (o, id, txt) => { const n = o && nombres.get(o[id]); if (n) o[txt] = n; };
  for (const d of docs) {
    pon(d.ctx, "equipo", "equipo_txt"); pon(d.ctx, "jugador", "jugador_txt");
    if (d.tipo === "marca") { pon(d.ref, "equipo_id", "equipo"); pon(d.ref, "equipo2_id", "equipo2"); pon(d.ref, "jugador_id", "jugador"); pon(d.ref, "jugador2_id", "jugador2"); }
  }
  return docs;
}
