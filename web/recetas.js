"use strict";

const botonRecetas = document.querySelector("#sugerir-recetas");
const estadoRecetas = document.querySelector("#recetas-estado");
const listaRecetas = document.querySelector("#recetas-lista");
const cuotaRecetas = document.querySelector("#recetas-cuota");
const pestanaRecetas = document.querySelector("#tab-recetas");
let consultaRecetas = 0;
let revisionCuotaRecetas = 0;

async function actualizarCuotaRecetas() {
  if (!usuarioActivo) return;
  const revision = ++revisionCuotaRecetas;
  let mensaje = "Cuota no disponible";
  try {
    const { data, error } = await clienteSupabase.functions.invoke("recetas-caducaless", { method: "GET" });
    if (!error && Number.isInteger(data?.restantes)) {
      mensaje = data.restantes === 1 ? "1 consulta restante hoy" : `${data.restantes} consultas restantes hoy`;
    }
  } catch {
    // El contador es informativo. La generación conserva sus propios avisos.
  }
  if (revision === revisionCuotaRecetas) cuotaRecetas.textContent = mensaje;
}

new MutationObserver(() => {
  if (pestanaRecetas.getAttribute("aria-selected") === "true") void actualizarCuotaRecetas();
}).observe(pestanaRecetas, { attributes: true, attributeFilter: ["aria-selected"] });

function limpiarRecetas() {
  consultaRecetas++;
  revisionCuotaRecetas++;
  cuotaRecetas.textContent = "";
  listaRecetas.replaceChildren();
  estadoRecetas.textContent = "";
  botonRecetas.disabled = false;
}

function tarjetaReceta(receta) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "receta-tarjeta";
  const cabecera = document.createElement("div");
  cabecera.className = "receta-cabecera";
  const titulo = document.createElement("h3");
  titulo.textContent = receta.titulo;
  const tiempo = document.createElement("span");
  tiempo.className = "receta-tiempo";
  tiempo.textContent = receta.minutos + " min";
  cabecera.append(titulo, tiempo);
  tarjeta.append(cabecera);
  const rotulo = document.createElement("h4");
  rotulo.textContent = "Lista de ingredientes · 1 persona";
  const listaIngredientes = document.createElement("ul");
  for (const [ingredientes, estado] of [[receta.tienes, " (en tu despensa)"], [receta.faltan, ""]]) {
    for (const ingrediente of ingredientes) {
      const item = document.createElement("li");
      const cantidad = receta.cantidades?.[ingrediente];
      item.textContent = ingrediente + (cantidad ? " · " + cantidad : "") + estado;
      listaIngredientes.append(item);
    }
  }
  tarjeta.append(rotulo, listaIngredientes);
  const preparacion = document.createElement("h4");
  preparacion.textContent = "Preparación · 1 persona";
  const pasos = document.createElement("ol");
  for (const paso of receta.pasos) {
    const item = document.createElement("li");
    item.textContent = paso;
    pasos.append(item);
  }
  tarjeta.append(preparacion, pasos);
  return tarjeta;
}

botonRecetas.addEventListener("click", async () => {
  if (!usuarioActivo || botonRecetas.disabled) return;
  const turno = ++consultaRecetas;
  botonRecetas.disabled = true;
  estadoRecetas.textContent = "Preparando dos ideas…";
  try {
    const { data, error } = await clienteSupabase.functions.invoke("recetas-caducaless", { body: {} });
    const fallo = error ? await error.context?.json?.().catch(() => null) : null;
    if (turno !== consultaRecetas) return;
    if (error || !Array.isArray(data?.recetas) || data.recetas.length !== 2) {
      estadoRecetas.textContent = fallo?.mensaje || "No se pudieron preparar las recetas. Vuelve a intentarlo.";
      return;
    }
    listaRecetas.replaceChildren(...data.recetas.map(tarjetaReceta));
    estadoRecetas.textContent = "Dos recetas listas.";
  } catch {
    if (turno === consultaRecetas) estadoRecetas.textContent = "No se pudo conectar con el servicio de recetas.";
  } finally {
    if (turno === consultaRecetas) {
      botonRecetas.disabled = false;
      void actualizarCuotaRecetas();
    }
  }
});
