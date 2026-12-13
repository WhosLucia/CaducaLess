"use strict";

const categorias = ["Frutas y verduras", "Lácteos", "Carne y pescado", "Pan y cereales", "Congelados", "Otros"];
const estados = ["disponible", "consumido", "desperdiciado"];
const panelCuenta = document.querySelector(".cuenta");
const pestanasCuenta = [...panelCuenta.querySelectorAll('[role="tab"]')];
const formulariosCuenta = [...panelCuenta.querySelectorAll(".cuenta-form")];
const mensajeCuenta = document.querySelector("#cuenta-aviso");
const cajaPestanas = panelCuenta.querySelector(".pestanas");
const formRecuperar = document.querySelector("#form-recuperar");
const formNueva = document.querySelector("#form-nueva");
const salir = document.querySelector("#salir");
let usuarioActivo = null;
let clienteSupabase;
// true mientras el usuario vuelve del enlace de recuperación y aún no ha elegido contraseña nueva.
let recuperando = false;

function urlVuelta() {
  return new URL(location.pathname, location.origin).href;
}

// vista: "pestanas" (iniciar sesión / crear cuenta), "recuperar" o "nueva".
function mostrarVistaCuenta(vista) {
  cajaPestanas.hidden = vista !== "pestanas";
  formRecuperar.hidden = vista !== "recuperar";
  formNueva.hidden = vista !== "nueva";
  if (vista === "pestanas") {
    elegirPestana(pestanasCuenta.find(pestana => pestana.getAttribute("aria-selected") === "true"), false, false);
  } else {
    formulariosCuenta.forEach(formulario => { formulario.hidden = true; });
  }
}

function aplicarVista() {
  const dentro = Boolean(usuarioActivo) && !recuperando;
  panelCuenta.hidden = dentro;
  salir.hidden = !usuarioActivo;
  document.querySelector("#despensa").hidden = !dentro;
  if (usuarioActivo && recuperando) mostrarVistaCuenta("nueva");
  else if (!usuarioActivo && !formRecuperar.hidden) mostrarVistaCuenta("recuperar");
  else if (!usuarioActivo) mostrarVistaCuenta("pestanas");
  if (dentro) setTimeout(() => {
    cargar();
    actualizarTelegram();
  }, 0);
}

function resultado({ data, error }) {
  if (error) throw error;
  return data;
}

const despensa = {
  async listar(usuario) {
    const registros = [];
    const tamanoPagina = 200;
    for (let inicio = 0; ; inicio += tamanoPagina) {
      const pagina = resultado(await clienteSupabase.from("alimentos")
        .select("id,nombre,cantidad,categoria,fecha,estado").eq("usuario_id", usuario)
        .order("id").range(inicio, inicio + tamanoPagina - 1));
      registros.push(...pagina);
      if (pagina.length < tamanoPagina) return registros;
    }
  },
  async crear(usuario, alimento) {
    resultado(await clienteSupabase.from("alimentos").insert({ ...alimento, usuario_id: usuario }));
  },
  async cambiarEstado(usuario, id, estado) {
    resultado(await clienteSupabase.from("alimentos").update({ estado }).eq("usuario_id", usuario).eq("id", id).select("id").single());
  },
  async editar(usuario, id, cambios) {
    resultado(await clienteSupabase.from("alimentos").update(cambios).eq("usuario_id", usuario).eq("id", id).select("id").single());
  },
  // Pasa algunas unidades de un lote disponible a un registro nuevo consumido o desperdiciado.
  async separar(id, unidades, estado) {
    resultado(await clienteSupabase.rpc("separar_alimento", { alimento: id, unidades, nuevo_estado: estado }));
  },
  async eliminar(usuario, id) {
    resultado(await clienteSupabase.from("alimentos").delete().eq("usuario_id", usuario).eq("id", id).select("id").single());
  }
};

function iniciarCuenta() {
  const { url, clavePublicable } = configSupabase;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url) || !clavePublicable.startsWith("sb_publishable_")) {
    panelCuenta.querySelector(".pestanas").hidden = true;
    formulariosCuenta.forEach(formulario => { formulario.hidden = true; });
    mensajeCuenta.textContent = "Falta conectar Supabase. Sigue la guía README.md de esta carpeta.";
    return;
  }
  if (!window.supabase) {
    panelCuenta.querySelector(".pestanas").hidden = true;
    formulariosCuenta.forEach(formulario => { formulario.hidden = true; });
    mensajeCuenta.textContent = "No se pudo cargar Supabase. Comprueba tu conexión.";
    return;
  }
  // Enlaces de correo caducados o ya usados llegan con un error en la URL.
  const datosEnlace = new URLSearchParams(location.hash.slice(1));
  if (datosEnlace.get("error_code")) {
    mensajeCuenta.textContent = datosEnlace.get("error_code") === "otp_expired"
      ? "El enlace del correo ha caducado o ya se ha usado. Pide uno nuevo."
      : "No se pudo validar el enlace del correo. Pide uno nuevo.";
    history.replaceState(null, "", location.pathname + location.search);
  } else if (datosEnlace.get("type") === "recovery") {
    recuperando = true;
  }
  clienteSupabase = window.supabase.createClient(url, clavePublicable);
  clienteSupabase.auth.onAuthStateChange((evento, sesion) => {
    if (evento === "PASSWORD_RECOVERY") recuperando = true;
    const usuario = sesion?.user.id ?? null;
    if (usuario === usuarioActivo) {
      if (evento === "PASSWORD_RECOVERY") aplicarVista();
      return;
    }
    usuarioActivo = usuario;
    alimentos = [];
    revisionInventario++;
    cambiosEnCurso.clear();
    formulario.reset();
    filtro.value = "";
    aviso.textContent = "";
    panelTelegram.hidden = true;
    panelTelegram.open = false;
    abrirTelegram.hidden = true;
    abrirTelegram.removeAttribute("href");
    estadoTelegram.textContent = "";
    limpiarRecetas();
    if (!usuario) {
      recuperando = false;
      lector.open = false;
      detenerCamara();
      campoCodigo.value = "";
      avisoCodigo.textContent = "";
    }
    mostrar();
    aplicarVista();
  });
}

function elegirPestana(pestana, conFoco = false, borrarMensaje = true) {
  pestanasCuenta.forEach(actual => {
    const elegida = actual === pestana;
    actual.setAttribute("aria-selected", String(elegida));
    actual.tabIndex = elegida ? 0 : -1;
    document.getElementById(actual.getAttribute("aria-controls")).hidden = !elegida;
  });
  if (borrarMensaje) mensajeCuenta.textContent = "";
  if (conFoco) pestana.focus();
}

pestanasCuenta.forEach((pestana, indice) => {
  pestana.addEventListener("click", () => elegirPestana(pestana));
  pestana.addEventListener("keydown", evento => {
    if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
    evento.preventDefault();
    const paso = evento.key === "ArrowRight" ? 1 : -1;
    elegirPestana(pestanasCuenta[(indice + paso + pestanasCuenta.length) % pestanasCuenta.length], true);
  });
});

formulariosCuenta.forEach(formularioCuenta => {
  const registro = formularioCuenta.id === "form-registro";
  const repetida = formularioCuenta.elements.repetida;
  formularioCuenta.addEventListener("input", () => repetida?.setCustomValidity(""));
  formularioCuenta.addEventListener("submit", async evento => {
    evento.preventDefault();
    const email = formularioCuenta.elements.correo.value.trim();
    const password = formularioCuenta.elements.contrasena.value;
    if (repetida && repetida.value !== password) {
      repetida.setCustomValidity("Las contraseñas no coinciden.");
      repetida.reportValidity();
      return;
    }
    const boton = formularioCuenta.querySelector("button");
    boton.disabled = true;
    try {
      const credenciales = { email, password };
      const auth = clienteSupabase.auth;
      const data = resultado(registro
        ? await auth.signUp({ ...credenciales, options: { emailRedirectTo: urlVuelta() } })
        : await auth.signInWithPassword(credenciales));
      formularioCuenta.elements.contrasena.value = "";
      if (repetida) repetida.value = "";
      mensajeCuenta.textContent = data.session ? "" : "Revisa tu correo para confirmar la cuenta e iniciar sesión.";
    } catch {
      mensajeCuenta.textContent = registro ? "No se pudo crear la cuenta. Revisa el correo y la contraseña o inténtalo en unos minutos." :
        "No se pudo iniciar sesión. Revisa las credenciales y confirma tu correo.";
    } finally {
      boton.disabled = false;
    }
  });
});

document.querySelector("#olvide").addEventListener("click", () => {
  formRecuperar.elements.correo.value = document.querySelector("#form-entrar").elements.correo.value;
  mensajeCuenta.textContent = "";
  mostrarVistaCuenta("recuperar");
  formRecuperar.elements.correo.focus();
});

document.querySelector("#volver-entrar").addEventListener("click", () => {
  mensajeCuenta.textContent = "";
  mostrarVistaCuenta("pestanas");
  elegirPestana(pestanasCuenta[0], true);
});

formRecuperar.addEventListener("submit", async evento => {
  evento.preventDefault();
  const boton = formRecuperar.querySelector("button");
  boton.disabled = true;
  try {
    resultado(await clienteSupabase.auth.resetPasswordForEmail(formRecuperar.elements.correo.value.trim(), { redirectTo: urlVuelta() }));
    // El mismo mensaje exista o no la cuenta, para no revelar qué correos están registrados.
    mensajeCuenta.textContent = "Si el correo pertenece a una cuenta, recibirás un enlace en unos minutos. Revisa también la carpeta de spam.";
  } catch (error) {
    mensajeCuenta.textContent = error?.status === 429
      ? "Se han pedido demasiados correos. Espera unos minutos y vuelve a intentarlo."
      : "No se pudo enviar el correo. Revisa la dirección o inténtalo en unos minutos.";
  } finally {
    boton.disabled = false;
  }
});

formNueva.addEventListener("input", () => formNueva.elements.repetida.setCustomValidity(""));
formNueva.addEventListener("submit", async evento => {
  evento.preventDefault();
  const password = formNueva.elements.contrasena.value;
  const repetida = formNueva.elements.repetida;
  if (repetida.value !== password) {
    repetida.setCustomValidity("Las contraseñas no coinciden.");
    repetida.reportValidity();
    return;
  }
  const boton = formNueva.querySelector("button");
  boton.disabled = true;
  try {
    resultado(await clienteSupabase.auth.updateUser({ password }));
    formNueva.reset();
    recuperando = false;
    mensajeCuenta.textContent = "";
    aviso.textContent = "Contraseña actualizada. Ya puedes usarla para iniciar sesión.";
    aplicarVista();
  } catch (error) {
    mensajeCuenta.textContent = error?.code === "same_password"
      ? "La contraseña nueva debe ser distinta de la anterior."
      : error?.code === "weak_password"
        ? "La contraseña es demasiado débil. Usa al menos 8 caracteres."
        : "No se pudo guardar la contraseña. Si el enlace es antiguo, pide uno nuevo.";
  } finally {
    boton.disabled = false;
  }
});

salir.addEventListener("click", async () => {
  salir.disabled = true;
  try {
    resultado(await clienteSupabase.auth.signOut({ scope: "local" }));
    mensajeCuenta.textContent = "Sesión cerrada.";
  } catch {
    aviso.textContent = "No se pudo cerrar sesión. Vuelve a intentarlo.";
  } finally {
    salir.disabled = false;
  }
});

window.addEventListener("DOMContentLoaded", iniciarCuenta);
