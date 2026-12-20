// «Mis equipos» en el iPad: el paquete trae las tablas y aquí se componen como en el Mac (mis_equipos.rs).
const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");
const numero = (d) => (d === "" || d == null ? 1000 : Number(d));

const temporadas = (D, id) => [...new Set(D.plantillas.filter((p) => p.equipo_id === id).map((p) => p.temporada))].sort().reverse();
function plantilla(D, id, temporada) {
  const J = new Map(D.jugadores.map((j) => [j.jugador_id, j]));
  return D.plantillas.filter((p) => p.equipo_id === id && p.temporada === temporada && J.has(p.jugador_id))
    .map((p) => ({ ...J.get(p.jugador_id), dorsal: p.dorsal, temporada }))
    .sort((a, b) => numero(a.dorsal) - numero(b.dorsal) || porNombre(a, b));
}

export function listarEquipos(D, archivados) {
  return D.equipos.filter((e) => archivados || !e.archivado_ms).sort(porNombre).map((e) => {
    const t = temporadas(D, e.id), jugadores = plantilla(D, e.id, t[0] || "");
    return { ...e, temporadas: t, jugadores, n_jugadores: jugadores.length };
  });
}

export function leerEquipo(D, id, temporada) {
  const e = D.equipos.find((x) => x.id === id);
  if (!e) throw new Error("Ese equipo ya no existe.");
  const t = temporadas(D, id), elegida = temporada ?? t[0] ?? "";
  return { ...e, temporada: elegida, temporadas: t, jugadores: plantilla(D, id, elegida) };
}
