// Elegir qué partes de la app se ven: pestaña «Qué usas» de Ajustes y pantalla de primer arranque.
import { h } from "../util.js";
import { invoke } from "../api.js";
import { MODULOS, NOMBRES_MODULO, PRESETS, normalizar, presetDe, modulos, cargarModulos } from "../modulos.js";

const ATAJOS = [["todo", "Todo", "Estadísticas de la FEB y herramientas de trabajo."],
  ["estadisticas", "Solo estadísticas", "Datos de la FEB y asistente."],
  ["entrenador", "Trabajo de entrenador", "Vídeo, Playbook, notas, cerebro y asistente, con tus propios equipos."],
  ["personalizado", "Personalizado", "Elige tú las casillas."]];

async function guardar(m) {
  await invoke("guardar_modulos", { modulos: m });
  await cargarModulos(invoke);
}

export function panelModulos(cont, aviso = "") {
  const m = modulos(), elegido = presetDe(m);
  const msg = h("p", { class: "vid-ayuda", role: "status", text: aviso });
  const poner = async (nuevo) => {
    if (MODULOS.every((k) => !nuevo[k])) { panelModulos(cont, "Deja encendido al menos un módulo."); return; }
    const final = normalizar(nuevo);
    try {
      await guardar(final);
      panelModulos(cont, nuevo.cerebro && !final.cerebro ? "El Cerebro digital necesita Notas o Playbook: se ha apagado." : "Guardado.");
      window.dispatchEvent(new Event("hashchange")); // repinta el menú
    } catch (e) { msg.textContent = String(e); }
  };
  cont.replaceChildren(h("div", { class: "card" }, h("h2", { text: "Qué usas" }),
    h("div", { class: "qu-atajos" }, ATAJOS.map(([id, nombre, detalle]) => h("label", { class: "qu-atajo" },
      h("input", { type: "radio", name: "qu", checked: elegido === id || null, disabled: (id === "personalizado" && elegido !== id) || null, onchange: () => { if (PRESETS[id]) poner(PRESETS[id]); } }),
      h("span", null, h("b", { text: nombre }), h("small", { text: detalle }))))),
    h("div", { class: "qu-casillas" }, MODULOS.map((k) => h("label", { class: "ia-breve" },
      h("input", { type: "checkbox", checked: m[k] || null, onchange: (e) => poner({ ...m, [k]: e.target.checked }) }), ` ${NOMBRES_MODULO[k]}`))),
    h("p", { class: "vid-ayuda", text: "Ocultar un módulo no borra nada: vuelve a encenderlo y todo sigue ahí." }),
    h("p", { class: "vid-ayuda", text: "Equipos (con «Mis equipos») y Ajustes se ven siempre." }), msg));
}

export function primerArranque(root, alElegir) {
  const msg = h("p", { class: "vid-ayuda", role: "status" });
  const elegir = async (id) => {
    try { await guardar(PRESETS[id]); alElegir(PRESETS[id]); } catch (e) { msg.textContent = String(e); }
  };
  root.replaceChildren(h("div", { class: "titulo" }, h("h1", { text: "¿Para qué vas a usar SCOlab?" }), h("p", { text: "Se puede cambiar cuando quieras en Ajustes → Qué usas." })),
    h("div", { class: "card" }, h("div", { class: "qu-atajos" }, ATAJOS.filter(([id]) => PRESETS[id]).map(([id, nombre, detalle]) =>
      h("button", { type: "button", class: "btn qu-atajo", onclick: () => elegir(id) }, h("span", null, h("b", { text: nombre }), h("small", { text: detalle }))))), msg));
}
