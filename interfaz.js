"use strict";

const formulario = document.querySelector("#entry");
const campos = formulario.elements;
const filtro = document.querySelector("#filter");
const lista = document.querySelector("#items");
const aviso = document.querySelector("#notice");
const formatoFecha = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeZone: "UTC" });
const formatoHoy = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" });
let alimentos = [];
const cambiosEnCurso = new Set();
let revisionInventario = 0;

function diasRestantes(fecha, ahora) {
  const inicio = Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  return (Date.parse(fecha + "T00:00:00Z") - inicio) / 86400000;
}

function textoPlazo(dias) {
  if (dias === 0) return "Caduca hoy";
  if (dias === 1) return "Caduca mañana";
  if (dias < 0) return "Caducó hace " + Math.abs(dias) + (dias === -1 ? " día" : " días");
  return "Quedan " + dias + " días";
}

function tarjeta(alimento, ahora) {
  const articulo = document.querySelector("#record").content.firstElementChild.cloneNode(true);
  const selector = articulo.querySelector("select");
  const eliminar = articulo.querySelector(".eliminar");
  eliminar.dataset.id = alimento.id;
  eliminar.setAttribute("aria-label", "Eliminar " + alimento.nombre + " de la despensa");
  eliminar.disabled = cambiosEnCurso.has(alimento.id);
  selector.dataset.id = alimento.id;
  selector.value = alimento.estado;
  selector.disabled = cambiosEnCurso.has(alimento.id);
  selector.setAttribute("aria-label", "Estado de " + alimento.nombre);
  articulo.querySelector("h3").textContent = alimento.nombre;
  articulo.querySelector(".badge").textContent = alimento.estado;
  const fecha = formatoFecha.format(new Date(alimento.fecha + "T00:00:00Z"));
  articulo.querySelector(".detail").textContent = [alimento.categoria, alimento.cantidad + " ud.", fecha].join(" · ");
  const dias = diasRestantes(alimento.fecha, ahora);
  const plazo = articulo.querySelector(".days");
  plazo.textContent = alimento.estado === "disponible" ? textoPlazo(dias) : "Registro cerrado";
  plazo.classList.toggle("urgent", alimento.estado === "disponible" && dias <= 2);
  return articulo;
}

function mostrar() {
  const ahora = new Date();
  document.querySelector("#today").textContent = formatoHoy.format(ahora);
  const contadores = ["#available", "#used", "#lost"];
  estados.forEach((estado, indice) => {
    document.querySelector(contadores[indice]).textContent = alimentos.filter(item => item.estado === estado).length;
  });
  const ordenados = [...alimentos].sort((primero, segundo) =>
    Number(segundo.estado === "disponible") - Number(primero.estado === "disponible") ||
    primero.fecha.localeCompare(segundo.fecha));
  const proximo = ordenados.find(item => item.estado === "disponible");
  document.querySelector("#summary").textContent = proximo
    ? proximo.nombre + " · " + textoPlazo(diasRestantes(proximo.fecha, ahora))
    : "Consulta qué alimentos caducan primero.";
  const visibles = ordenados.filter(item => !filtro.value || item.estado === filtro.value);
  lista.replaceChildren(...visibles.map(item => tarjeta(item, ahora)));
  if (!visibles.length) {
    const vacio = document.createElement("div");
    vacio.className = "empty";
    const titulo = document.createElement("strong");
    titulo.textContent = alimentos.length ? "Ningún alimento en este estado" : "Inventario vacío";
    const ayuda = document.createElement("p");
    ayuda.textContent = alimentos.length ? "Elige otro estado para ver más alimentos." : "Añade el primer alimento con su fecha de caducidad.";
    vacio.append(titulo, ayuda);
    lista.append(vacio);
  }
}

async function cargar() {
  try {
    const usuario = usuarioActivo;
    if (!usuario) return;
    const revision = ++revisionInventario;
    const registros = await despensa.listar(usuario);
    if (revision !== revisionInventario || usuario !== usuarioActivo) return;
    alimentos = registros;
    mostrar();
  } catch {
    aviso.textContent = "No se ha podido leer el inventario. Comprueba tu conexión.";
  }
}

categorias.forEach(categoria => campos.category.add(new Option(categoria, categoria)));
campos.name.addEventListener("input", () => campos.name.setCustomValidity(""));
formulario.addEventListener("submit", async evento => {
  evento.preventDefault();
  const nombre = campos.name.value.trim();
  if (!nombre) {
    campos.name.setCustomValidity("Escribe el nombre del alimento.");
    campos.name.reportValidity();
    return;
  }
  const boton = formulario.querySelector("button");
  boton.disabled = true;
  const usuario = usuarioActivo;
  try {
    await despensa.crear(usuario, {
      nombre, cantidad: campos.quantity.valueAsNumber, categoria: campos.category.value, fecha: campos.expiry.value
    });
    if (usuario !== usuarioActivo) return;
    formulario.reset();
    buscarCodigo.reset();
    avisoCodigo.textContent = "";
    detenerCamara();
    filtro.value = "";
    aviso.textContent = nombre + " se ha añadido al inventario.";
    await cargar();
  } catch {
    aviso.textContent = "No se ha podido guardar el alimento. Comprueba tu conexión y vuelve a intentarlo.";
  } finally {
    boton.disabled = false;
  }
});

lista.addEventListener("change", async evento => {
  const selector = evento.target.closest("select");
  if (!selector) return;
  const id = selector.dataset.id;
  const estado = selector.value;
  const lote = alimentos.find(alimento => alimento.id === id);
  if (!lote || lote.estado === estado || cambiosEnCurso.has(id)) return;
  const usuario = usuarioActivo;
  cambiosEnCurso.add(id);
  mostrar();
  try {
    await despensa.cambiarEstado(usuario, id, estado);
    if (usuario !== usuarioActivo) return;
    await cargar();
    aviso.textContent = "Estado guardado en la despensa.";
  } catch {
    aviso.textContent = "No se pudo confirmar el cambio. Puedes volver a seleccionar el estado.";
  } finally {
    cambiosEnCurso.delete(id);
  }
  if (usuario !== usuarioActivo) return;
  mostrar();
  const actual = Array.from(lista.querySelectorAll("select")).find(elemento => elemento.dataset.id === selector.dataset.id);
  (actual || filtro).focus();
});

lista.addEventListener("click", async evento => {
  const boton = evento.target.closest(".eliminar");
  if (!boton || cambiosEnCurso.has(boton.dataset.id)) return;
  const lote = alimentos.find(alimento => alimento.id === boton.dataset.id);
  if (!lote || !window.confirm("¿Eliminar «" + lote.nombre + "» de la despensa?")) return;
  const botones = Array.from(lista.querySelectorAll(".eliminar"));
  const indice = botones.indexOf(boton);
  const usuario = usuarioActivo;
  boton.disabled = true;
  try {
    await despensa.eliminar(usuario, lote.id);
    if (usuario !== usuarioActivo) return;
    await cargar();
    if (usuario !== usuarioActivo) return;
    const restantes = lista.querySelectorAll(".eliminar");
    const siguiente = restantes[Math.min(indice, restantes.length - 1)];
    (siguiente && !siguiente.disabled ? siguiente : lista).focus({ preventScroll: true });
    aviso.textContent = lote.nombre + " se ha eliminado de la despensa.";
  } catch {
    aviso.textContent = "No se pudo eliminar el alimento de la despensa.";
    boton.disabled = false;
  }
});

filtro.addEventListener("change", () => {
  mostrar();
  lista.scrollTop = 0;
});
window.addEventListener("focus", cargar);
function actualizarAlCambiarElDia() {
  const ahora = new Date();
  const medianoche = new Date(ahora);
  medianoche.setHours(24, 0, 0, 0);
  setTimeout(() => {
    mostrar();
    actualizarAlCambiarElDia();
  }, medianoche - ahora);
}

actualizarAlCambiarElDia();
