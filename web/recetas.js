"use strict";

const botonRecetas = document.querySelector("#sugerir-recetas");
const estadoRecetas = document.querySelector("#recetas-estado");
const listaRecetas = document.querySelector("#recetas-lista");
let consultaRecetas = 0;

function limpiarRecetas() {
  consultaRecetas++;
  listaRecetas.replaceChildren();
  estadoRecetas.textContent = "";
  botonRecetas.disabled = false;
}

function tarjetaReceta(receta) {
  const tarjeta = document.createElement("article");
  const titulo = document.createElement("h3");
  titulo.textContent = receta.titulo + " · " + receta.minutos + " min";
  tarjeta.append(titulo);
  for (const [etiqueta, ingredientes] of [["Tienes", receta.tienes], ["Te faltan", receta.faltan]]) {
    const texto = document.createElement("p");
    const rotulo = document.createElement("strong");
    rotulo.textContent = etiqueta + ". ";
    texto.append(rotulo, ingredientes.join(", ") || "Ninguno");
    tarjeta.append(texto);
  }
  const pasos = document.createElement("ol");
  for (const paso of receta.pasos) {
    const item = document.createElement("li");
    item.textContent = paso;
    pasos.append(item);
  }
  tarjeta.append(pasos);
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
    if (turno === consultaRecetas) botonRecetas.disabled = false;
  }
});
