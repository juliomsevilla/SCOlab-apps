// Qué partes de la app se muestran (Ajustes → Qué usas). Sin importaciones: la lógica se prueba con node.
export const MODULOS = ["estadisticas", "video", "playbook", "notas", "cerebro", "asistente"];
export const NOMBRES_MODULO = { estadisticas: "Estadísticas de la FEB", video: "Vídeo", playbook: "Playbook", notas: "Notas", cerebro: "Cerebro digital", asistente: "Asistente" };
const solo = (on) => Object.fromEntries(MODULOS.map((m) => [m, on.includes(m)]));
export const PRESETS = { todo: solo(MODULOS), estadisticas: solo(["estadisticas", "asistente"]), entrenador: solo(["video", "playbook", "notas", "cerebro", "asistente"]) };

export function normalizar(guardado) {
  const m = Object.fromEntries(MODULOS.map((k) => [k, guardado?.[k] !== false]));
  if (!m.notas && !m.playbook) m.cerebro = false;
  return MODULOS.some((k) => m[k]) ? m : { ...PRESETS.todo };
}
export const presetDe = (m) => Object.keys(PRESETS).find((p) => MODULOS.every((k) => PRESETS[p][k] === m[k])) || "personalizado";

const DE_VISTA = { consulta: "estadisticas", jugadores: "estadisticas", partidos: "estadisticas", tiros: "estadisticas", scouting: "estadisticas", video: "video", playbook: "playbook", notas: "notas", cerebro: "cerebro", ia: "asistente" };
const DE_TIPO = { nota: "notas", jugada: "playbook", video: "video", marca: "video" };
let actual = { ...PRESETS.todo };
export const modulos = () => actual;
export const activo = (vista, m = actual) => !DE_VISTA[vista] || m[DE_VISTA[vista]];
export const tipoActivo = (tipo, m = actual) => !DE_TIPO[tipo] || m[DE_TIPO[tipo]];

/** Devuelve además `guardado`: si el usuario ya eligió alguna vez. */
export async function cargarModulos(invocar) {
  let r = null;
  try { r = await invocar("leer_modulos"); } catch { /* backend sin módulos: todo encendido */ }
  actual = normalizar(r);
  return { guardado: r?.guardado === true, modulos: actual };
}
