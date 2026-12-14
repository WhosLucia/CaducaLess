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
const dialogoEditar = document.querySelector("#dialogo-editar");
const formEditar = document.querySelector("#form-editar");
const dialogoUnidades = document.querySelector("#dialogo-unidades");
const formUnidades = document.querySelector("#form-unidades");
let idEditando = null;
let revisionInventario = 0;
const chipsCategorias = document.querySelector("#chips-categorias");
const listaRecientes = document.querySelector("#recientes");
let categoriaFiltro = "";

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

function plazoCorto(dias) {
  if (dias < 0) return "Caducado";
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Mañana";
  return dias + " días";
}

function tarjeta(alimento, ahora) {
  const articulo = document.querySelector("#record").content.firstElementChild.cloneNode(true);
  const selector = articulo.querySelector("select");
  const eliminar = articulo.querySelector(".eliminar");
  eliminar.dataset.id = alimento.id;
  eliminar.setAttribute("aria-label", "Eliminar " + alimento.nombre + " de la despensa");
  eliminar.disabled = cambiosEnCurso.has(alimento.id);
  const editar = articulo.querySelector(".editar");
  editar.dataset.id = alimento.id;
  editar.setAttribute("aria-label", "Editar " + alimento.nombre);
  editar.title = "Editar";
  eliminar.title = "Eliminar";
  editar.disabled = cambiosEnCurso.has(alimento.id);
  selector.dataset.id = alimento.id;
  selector.value = alimento.estado;
  selector.disabled = cambiosEnCurso.has(alimento.id);
  selector.setAttribute("aria-label", "Estado de " + alimento.nombre);
  articulo.classList.add(claseCategoria(alimento.categoria));
  articulo.querySelector(".emoji").textContent = emojiAlimento(alimento.nombre, alimento.categoria);
  articulo.querySelector("h3").textContent = alimento.nombre;
  articulo.querySelector("h3").title = alimento.nombre;
  const fecha = formatoFecha.format(new Date(alimento.fecha + "T00:00:00Z"));
  articulo.querySelector(".detail").textContent = alimento.cantidad + " ud. · " + fecha;
  const dias = diasRestantes(alimento.fecha, ahora);
  const plazo = articulo.querySelector(".days");
  // En la tarjeta se ve la versión corta; el lector de pantalla lee la frase completa.
  const abierto = alimento.estado === "disponible";
  plazo.textContent = abierto ? plazoCorto(dias) : "Cerrado";
  plazo.setAttribute("aria-label", abierto ? textoPlazo(dias) : "Registro cerrado");
  plazo.title = abierto ? textoPlazo(dias) : "Registro cerrado";
  plazo.classList.toggle("urgent", alimento.estado === "disponible" && dias <= 2);
  return articulo;
}

// Estadísticas de desperdicio, en unidades, calculadas con los alimentos ya cargados.
const contenidoEstadisticas = document.querySelector("#estadisticas-contenido");
const formatoMes = new Intl.DateTimeFormat("es", { month: "short", year: "2-digit" });

function elemento(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

function sumar(registros) {
  const consumidas = registros.filter(item => item.estado === "consumido").reduce((total, item) => total + item.cantidad, 0);
  const tiradas = registros.filter(item => item.estado === "desperdiciado").reduce((total, item) => total + item.cantidad, 0);
  const total = consumidas + tiradas;
  return { consumidas, tiradas, total, porcentaje: total ? Math.round(tiradas / total * 100) : null };
}

function tarjetaResumen(titulo, datos) {
  const caja = elemento("div", "est-tarjeta");
  caja.append(elemento("h3", "", titulo));
  const datosLista = elemento("dl");
  [["Consumidas", datos.consumidas + " ud."], ["Desperdiciadas", datos.tiradas + " ud."],
    ["Desperdicio", datos.porcentaje === null ? "—" : datos.porcentaje + " %"]].forEach(([nombre, valor]) => {
    datosLista.append(elemento("dt", "", nombre), elemento("dd", "", valor));
  });
  caja.append(datosLista);
  return caja;
}

function mostrarEstadisticas(ahora) {
  const cerrados = alimentos.filter(item => item.estado !== "disponible");
  if (!cerrados.length) {
    contenidoEstadisticas.replaceChildren(elemento("p", "detail",
      "Aún no hay datos. Cuando marques alimentos como consumidos o desperdiciados, aquí verás cuánto aprovechas y cuánto tiras."));
    return;
  }
  const claveMes = fecha => fecha.getFullYear() + "-" + fecha.getMonth();
  const conFecha = cerrados.filter(item => item.cerrado_en);
  const esteMes = conFecha.filter(item => claveMes(new Date(item.cerrado_en)) === claveMes(ahora));
  const resumen = elemento("div", "est-resumen");
  resumen.append(tarjetaResumen("Este mes", sumar(esteMes)), tarjetaResumen("En total", sumar(cerrados)));

  const meses = [];
  for (let atras = 5; atras >= 0; atras--) {
    const inicio = new Date(ahora.getFullYear(), ahora.getMonth() - atras, 1);
    meses.push({ inicio, ...sumar(conFecha.filter(item => claveMes(new Date(item.cerrado_en)) === claveMes(inicio))) });
  }
  const maximo = Math.max(1, ...meses.map(mes => mes.total));
  const barras = elemento("div", "est-meses");
  meses.forEach(mes => {
    const fila = elemento("div", "est-mes");
    fila.setAttribute("aria-label", formatoMes.format(mes.inicio) + ": " + mes.consumidas + " consumidas, " + mes.tiradas + " desperdiciadas");
    const pista = elemento("div", "est-pista");
    const consumido = elemento("span", "est-consumido");
    consumido.style.width = mes.consumidas / maximo * 100 + "%";
    const tirado = elemento("span", "est-tirado");
    tirado.style.width = mes.tiradas / maximo * 100 + "%";
    pista.append(consumido, tirado);
    fila.append(elemento("span", "est-etiqueta", formatoMes.format(mes.inicio)), pista,
      elemento("span", "est-cifras", mes.consumidas + " / " + mes.tiradas));
    barras.append(fila);
  });
  const leyenda = elemento("p", "est-leyenda");
  leyenda.append(elemento("span", "est-punto est-consumido"), " Consumidas ", elemento("span", "est-punto est-tirado"), " Desperdiciadas (ud.)");

  const porCategoria = categorias.map(categoria => ({
    categoria, unidades: cerrados.filter(item => item.estado === "desperdiciado" && item.categoria === categoria)
      .reduce((total, item) => total + item.cantidad, 0)
  })).filter(fila => fila.unidades).sort((primera, segunda) => segunda.unidades - primera.unidades);
  const listaCategorias = elemento("ol", "est-categorias");
  porCategoria.forEach(fila => listaCategorias.append(elemento("li", "", fila.categoria + ": " + fila.unidades + " ud.")));

  const partes = [resumen, elemento("h3", "", "Últimos 6 meses"), barras, leyenda, elemento("h3", "", "Lo que más desperdicias")];
  partes.push(porCategoria.length ? listaCategorias : elemento("p", "detail", "Todavía no has desperdiciado nada. ¡Bien hecho!"));
  const sinFecha = cerrados.length - conFecha.length;
  if (sinFecha) {
    partes.push(elemento("p", "est-nota", sinFecha + (sinFecha === 1 ? " registro antiguo no tiene" : " registros antiguos no tienen") +
      " fecha: cuenta en el total, pero no en los meses."));
  }
  contenidoEstadisticas.replaceChildren(...partes);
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
  mostrarEstadisticas(ahora);
  mostrarRecientes(ahora);
  mostrarChips();
  const visibles = ordenados.filter(item => (!filtro.value || item.estado === filtro.value) &&
    (!categoriaFiltro || item.categoria === categoriaFiltro));
  // Catálogo agrupado por categoría, en el orden fijo de las categorías.
  lista.replaceChildren(...categorias.map(categoria => {
    const delGrupo = visibles.filter(item => item.categoria === categoria);
    if (!delGrupo.length) return null;
    const grupo = elemento("section", "grupo " + claseCategoria(categoria));
    const titulo = elemento("h3", "grupo-titulo");
    titulo.append(categoria + " ", elemento("span", "grupo-numero", String(delGrupo.length)));
    const rejilla = elemento("div", "rejilla");
    rejilla.append(...delGrupo.map(item => tarjeta(item, ahora)));
    grupo.append(titulo, rejilla);
    return grupo;
  }).filter(Boolean));
  if (!visibles.length) {
    const vacio = document.createElement("div");
    vacio.className = "empty";
    const titulo = document.createElement("strong");
    titulo.textContent = alimentos.length ? "Ningún alimento con estos filtros" : "Inventario vacío";
    const ayuda = document.createElement("p");
    ayuda.textContent = alimentos.length ? "Elige otro estado o categoría para ver más alimentos." : "Añade el primer alimento con su fecha de caducidad.";
    vacio.append(titulo, ayuda);
    lista.append(vacio);
  }
}

// Botones de categoría del catálogo: "Todas" y una por categoría, con su número de alimentos.
function mostrarChips() {
  const opciones = [["", "Todas", "🧺", alimentos.length], ...categorias.map(categoria =>
    [categoria, categoria, estiloCategorias[categoria].emoji, alimentos.filter(item => item.categoria === categoria).length])];
  chipsCategorias.replaceChildren(...opciones.map(([valor, texto, emoji, numero]) => {
    const boton = elemento("button", "chip" + (valor ? " " + claseCategoria(valor) : ""));
    boton.type = "button";
    boton.dataset.categoria = valor;
    boton.setAttribute("aria-pressed", String(valor === categoriaFiltro));
    const icono = elemento("span", "", emoji);
    icono.setAttribute("aria-hidden", "true");
    boton.append(icono, texto + " ", elemento("span", "chip-numero", String(numero)));
    return boton;
  }));
}

// Los 5 alimentos disponibles añadidos más recientemente.
function mostrarRecientes(ahora) {
  const recientes = alimentos.filter(item => item.estado === "disponible")
    .sort((primero, segundo) => (segundo.creado_en || "").localeCompare(primero.creado_en || ""))
    .slice(0, 5);
  if (!recientes.length) {
    listaRecientes.replaceChildren(elemento("li", "reciente-vacio", "Aquí aparecerán los últimos alimentos que añadas."));
    return;
  }
  listaRecientes.replaceChildren(...recientes.map(item => {
    const fila = elemento("li", "reciente " + claseCategoria(item.categoria));
    const icono = elemento("span", "emoji", emojiAlimento(item.nombre, item.categoria));
    icono.setAttribute("aria-hidden", "true");
    const dias = diasRestantes(item.fecha, ahora);
    const plazo = elemento("span", "reciente-plazo" + (dias <= 2 ? " urgent" : ""), textoPlazo(dias));
    fila.append(icono, elemento("strong", "", item.nombre), plazo);
    return fila;
  }));
}

chipsCategorias.addEventListener("click", evento => {
  const boton = evento.target.closest(".chip");
  if (!boton) return;
  categoriaFiltro = boton.dataset.categoria;
  mostrar();
  chipsCategorias.querySelector('[data-categoria="' + CSS.escape(categoriaFiltro) + '"]').focus();
});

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

categorias.forEach(categoria => {
  campos.category.add(new Option(categoria, categoria));
  formEditar.elements.category.add(new Option(categoria, categoria));
});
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
    if (typeof consultarEncuesta === "function") consultarEncuesta();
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
  let unidades = lote.cantidad;
  if (lote.estado === "disponible" && lote.cantidad > 1) {
    unidades = await pedirUnidades(lote, estado);
    if (!unidades || usuario !== usuarioActivo) {
      mostrar();
      return;
    }
  }
  cambiosEnCurso.add(id);
  mostrar();
  try {
    if (unidades < lote.cantidad) await despensa.separar(id, unidades, estado);
    else await despensa.cambiarEstado(usuario, id, estado);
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

// Pregunta cuántas unidades del lote cambian de estado. Devuelve null si se cancela.
function pedirUnidades(lote, estado) {
  return new Promise(resolver => {
    let elegidas = null;
    const entrada = formUnidades.elements.unidades;
    entrada.max = lote.cantidad;
    entrada.value = lote.cantidad;
    entrada.setCustomValidity("");
    formUnidades.querySelector(".dialogo-aviso").textContent = "";
    document.querySelector("#unidades-ayuda").textContent = "Tienes " + lote.cantidad + " ud. de «" + lote.nombre +
      "». Indica cuántas se marcan como " + estado + ". El resto seguirá disponible.";
    const alEnviar = evento => {
      evento.preventDefault();
      const valor = entrada.valueAsNumber;
      if (!Number.isInteger(valor) || valor < 1 || valor > lote.cantidad) {
        entrada.setCustomValidity("Elige un número entre 1 y " + lote.cantidad + ".");
        entrada.reportValidity();
        return;
      }
      elegidas = valor;
      dialogoUnidades.close();
    };
    const alCerrar = () => {
      formUnidades.removeEventListener("submit", alEnviar);
      dialogoUnidades.removeEventListener("close", alCerrar);
      resolver(elegidas);
    };
    formUnidades.addEventListener("submit", alEnviar);
    dialogoUnidades.addEventListener("close", alCerrar);
    dialogoUnidades.showModal();
    entrada.select();
  });
}

formUnidades.elements.unidades.addEventListener("input", evento => evento.target.setCustomValidity(""));
[dialogoEditar, dialogoUnidades].forEach(dialogo => {
  dialogo.querySelector(".secundario").addEventListener("click", () => dialogo.close());
});

function abrirEdicion(lote) {
  idEditando = lote.id;
  const elementos = formEditar.elements;
  elementos.name.value = lote.nombre;
  elementos.name.setCustomValidity("");
  elementos.quantity.value = lote.cantidad;
  elementos.category.value = lote.categoria;
  elementos.expiry.value = lote.fecha;
  formEditar.querySelector(".dialogo-aviso").textContent = "";
  dialogoEditar.showModal();
  elementos.name.focus();
}

formEditar.elements.name.addEventListener("input", evento => evento.target.setCustomValidity(""));
formEditar.addEventListener("submit", async evento => {
  evento.preventDefault();
  const elementos = formEditar.elements;
  const lote = alimentos.find(alimento => alimento.id === idEditando);
  if (!lote) {
    dialogoEditar.close();
    return;
  }
  const nombre = elementos.name.value.trim();
  if (!nombre) {
    elementos.name.setCustomValidity("Escribe el nombre del alimento.");
    elementos.name.reportValidity();
    return;
  }
  const cambios = {};
  if (nombre !== lote.nombre) cambios.nombre = nombre;
  if (elementos.quantity.valueAsNumber !== lote.cantidad) cambios.cantidad = elementos.quantity.valueAsNumber;
  if (elementos.category.value !== lote.categoria) cambios.categoria = elementos.category.value;
  if (elementos.expiry.value !== lote.fecha) cambios.fecha = elementos.expiry.value;
  if (!Object.keys(cambios).length) {
    dialogoEditar.close();
    return;
  }
  const usuario = usuarioActivo;
  const boton = formEditar.querySelector(".primary");
  boton.disabled = true;
  cambiosEnCurso.add(lote.id);
  try {
    await despensa.editar(usuario, lote.id, cambios);
    if (usuario !== usuarioActivo) return;
    dialogoEditar.close();
    await cargar();
    aviso.textContent = (cambios.nombre ?? lote.nombre) + ": cambios guardados.";
  } catch {
    formEditar.querySelector(".dialogo-aviso").textContent = "No se pudieron guardar los cambios. Comprueba tu conexión y vuelve a intentarlo.";
  } finally {
    boton.disabled = false;
    cambiosEnCurso.delete(lote.id);
    if (usuario === usuarioActivo) mostrar();
  }
});

dialogoEditar.addEventListener("close", () => {
  const boton = Array.from(lista.querySelectorAll(".editar")).find(elemento => elemento.dataset.id === idEditando);
  idEditando = null;
  boton?.focus();
});

lista.addEventListener("click", evento => {
  const boton = evento.target.closest(".editar");
  if (!boton || cambiosEnCurso.has(boton.dataset.id)) return;
  const lote = alimentos.find(alimento => alimento.id === boton.dataset.id);
  if (lote) abrirEdicion(lote);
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

// Tiempo real: Supabase avisa cuando cambia un alimento del usuario y la despensa se vuelve a leer.
// Los datos del aviso no se usan; solo sirven como señal. Varios avisos seguidos se juntan en una lectura.
let canalDespensa = null;
let recargaPendiente;

function programarRecarga() {
  clearTimeout(recargaPendiente);
  recargaPendiente = setTimeout(cargar, 300);
}

function escucharDespensa(usuario) {
  clearTimeout(recargaPendiente);
  if (canalDespensa) clienteSupabase.removeChannel(canalDespensa);
  canalDespensa = null;
  if (!usuario) return;
  const tabla = { schema: "public", table: "alimentos" };
  const propios = { ...tabla, filter: "usuario_id=eq." + usuario };
  canalDespensa = clienteSupabase.channel("despensa-" + usuario)
    .on("postgres_changes", { ...propios, event: "INSERT" }, programarRecarga)
    .on("postgres_changes", { ...propios, event: "UPDATE" }, programarRecarga)
    // Los borrados no se pueden filtrar por usuario: solo traen el id y se ignoran si no es de esta despensa.
    .on("postgres_changes", { ...tabla, event: "DELETE" }, cambio => {
      if (alimentos.some(alimento => alimento.id === cambio.old?.id)) programarRecarga();
    })
    .subscribe();
}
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

// Apartados en diapositivas: las pestañas y el deslizamiento horizontal muestran una diapositiva cada vez.
const pestanasApartados = Array.from(document.querySelectorAll(".secciones [role=tab]"));
const carrusel = document.querySelector("#carrusel");
const barraApartados = document.querySelector(".secciones");
const diapositivas = Array.from(carrusel.children);
const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
let diapositivaActiva = 0;
let finDeslizamiento;

// El carrusel toma la altura de la diapositiva visible para no dejar huecos debajo.
// En ordenador el panel ocupa la ventana y cada diapositiva tiene su propio desplazamiento (CSS).
const pantallaCompleta = window.matchMedia("(min-width: 1024px) and (min-height: 640px)");
function ajustarAlturaCarrusel() {
  carrusel.style.height = pantallaCompleta.matches ? "" : diapositivas[diapositivaActiva].offsetHeight + "px";
}
pantallaCompleta.addEventListener("change", ajustarAlturaCarrusel);

function marcarDiapositiva(indice) {
  diapositivaActiva = indice;
  pestanasApartados.forEach((pestana, posicion) => {
    pestana.setAttribute("aria-selected", String(posicion === indice));
    pestana.tabIndex = posicion === indice ? 0 : -1;
  });
  diapositivas.forEach((diapositiva, posicion) => { diapositiva.inert = posicion !== indice; });
  ajustarAlturaCarrusel();
}

function irADiapositiva(indice, conFoco = false) {
  const comportamiento = movimientoReducido.matches ? "auto" : "smooth";
  marcarDiapositiva(indice);
  carrusel.scrollTo({ left: indice * carrusel.clientWidth, behavior: comportamiento });
  // Si se había bajado por la página, se sube al principio del apartado nuevo.
  const inicioApartados = barraApartados.getBoundingClientRect().top + window.scrollY;
  if (window.scrollY > inicioApartados) window.scrollTo({ top: inicioApartados, behavior: comportamiento });
  if (conFoco) pestanasApartados[indice].focus({ preventScroll: true });
}

pestanasApartados.forEach((pestana, indice) => {
  pestana.addEventListener("click", () => irADiapositiva(indice));
  pestana.addEventListener("keydown", evento => {
    const ultimo = pestanasApartados.length - 1;
    const destino = { ArrowRight: indice === ultimo ? 0 : indice + 1, ArrowLeft: indice === 0 ? ultimo : indice - 1, Home: 0, End: ultimo }[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    irADiapositiva(destino, true);
  });
});

// Al deslizar con el dedo o el trackpad, la pestaña se actualiza cuando el carrusel se detiene.
carrusel.addEventListener("scroll", () => {
  clearTimeout(finDeslizamiento);
  finDeslizamiento = setTimeout(() => {
    const indice = Math.round(carrusel.scrollLeft / carrusel.clientWidth);
    if (indice !== diapositivaActiva && diapositivas[indice]) marcarDiapositiva(indice);
  }, 90);
}, { passive: true });

window.addEventListener("resize", () => {
  carrusel.scrollLeft = diapositivaActiva * carrusel.clientWidth;
  ajustarAlturaCarrusel();
});
new ResizeObserver(ajustarAlturaCarrusel).observe(carrusel.parentElement);
diapositivas.forEach(diapositiva => new ResizeObserver(ajustarAlturaCarrusel).observe(diapositiva));
marcarDiapositiva(0);
document.querySelector("#ver-catalogo").addEventListener("click", () => irADiapositiva(1));
