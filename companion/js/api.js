// Capa de acceso a datos del usuario, FEB e IA. Modos:
//  - app de escritorio (Tauri): comandos nativos;
//  - web estática publicada: sin backend (enEscritorio = false).
import { h } from "./util.js";
import { llamarLocal, escucharLocal } from "./local.js";
import { desplegarPayload } from "./columnas.js";

const T = window.__TAURI__;

// Modos: "nativo" (app del Mac), "local" (iPad u otro navegador:
// todo en el propio dispositivo, sin Mac), "web" (servidor Python de desarrollo con su propia API).
let modo = T ? "nativo" : "local";
if (!T && location.protocol !== "file:") { // (como archivo suelto no hay servidor que consultar)
  if (modo === "local") { try { const r = await fetch("/api/grupos"); if (r.ok && (r.headers.get("content-type") || "").includes("json")) modo = "web"; } catch { /* no hay servidor Python */ } }
}

export const MODO = modo;
export const enLocal = modo === "local";
export const enEscritorio = modo !== "web";            // hay un backend (nativo, remoto o local)
export const conVideo = modo === "nativo";          // vídeo y capturas solo con la app del Mac
export const puedeExportar = modo === "nativo" || modo === "web";     // CSV/PNG de tablas y gráficos: solo en el Mac (no en el iPad)
export const puedeDescargar = modo === "nativo";     // el scraper solo corre en el Mac
export const invoke = (cmd, args) => (T ? (cmd === "leer_payload" ? T.core.invoke(cmd, args).then(desplegarPayload) : T.core.invoke(cmd, args)) : llamarLocal(cmd, args));
export const urlVideo = (v) => T.core.convertFileSrc(v.ruta, "febvideo");

export async function escuchar(nombre, cb) {
  return T ? T.event.listen(nombre, cb) : escucharLocal(nombre, cb);
}

export async function elegirCarpeta(inicial) { return T ? await T.dialog.open({ directory: true, multiple: false, defaultPath: inicial || undefined }) : null; }

export async function elegirVideo() {
  let inicial; try { inicial = (await invoke("leer_rutas")).rutas.find((r) => r.clave === "videos")?.ruta; } catch { /* sin carpeta */ }
  return await T.dialog.open({ multiple: false, defaultPath: inicial, filters: [{ name: "Vídeo", extensions: ["mp4", "m4v", "mov", "webm", "mkv"] }] });
}

// Guarda un archivo (CSV, PNG…) a partir de una URL de datos. En la app del Mac pregunta dónde; en un navegador lo descarga.
const aBase64 = (dataUrl) => {
  if (/;base64,/.test(dataUrl)) return dataUrl.split(",")[1];
  const bytes = new TextEncoder().encode(decodeURIComponent(dataUrl.slice(dataUrl.indexOf(",") + 1)));
  let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(bin);
};
export async function guardarArchivo(nombre, dataUrl) {
  if (T) {
    return await T.core.invoke("guardar_archivo_como", { nombre, base64: aBase64(dataUrl) });
  }
  const a = h("a", { href: dataUrl, download: nombre }); document.body.append(a); a.click(); a.remove(); return true;
}
