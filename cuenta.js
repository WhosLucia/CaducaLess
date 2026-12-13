"use strict";

const categorias = ["Frutas y verduras", "Lácteos", "Carne y pescado", "Pan y cereales", "Congelados", "Otros"];
const estados = ["disponible", "consumido", "desperdiciado"];
const panelCuenta = document.querySelector(".cuenta");
const pestanasCuenta = [...panelCuenta.querySelectorAll('[role="tab"]')];
const formulariosCuenta = [...panelCuenta.querySelectorAll(".cuenta-form")];
const mensajeCuenta = document.querySelector("#cuenta-aviso");
const salir = document.querySelector("#salir");
let usuarioActivo = null;
let clienteSupabase;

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
  clienteSupabase = window.supabase.createClient(url, clavePublicable);
  clienteSupabase.auth.onAuthStateChange((_evento, sesion) => {
    const usuario = sesion?.user.id ?? null;
    if (usuario === usuarioActivo) return;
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
      lector.open = false;
      detenerCamara();
      campoCodigo.value = "";
      avisoCodigo.textContent = "";
    }
    mostrar();
    panelCuenta.hidden = Boolean(usuario);
    salir.hidden = !usuario;
    document.querySelector("#despensa").hidden = !usuario;
    if (usuario) setTimeout(() => {
      cargar();
      actualizarTelegram();
    }, 0);
  });
}

function elegirPestana(pestana, conFoco = false) {
  pestanasCuenta.forEach(actual => {
    const elegida = actual === pestana;
    actual.setAttribute("aria-selected", String(elegida));
    actual.tabIndex = elegida ? 0 : -1;
    document.getElementById(actual.getAttribute("aria-controls")).hidden = !elegida;
  });
  mensajeCuenta.textContent = "";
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
      const vuelta = new URL(location.pathname, location.origin).href;
      const data = resultado(registro
        ? await auth.signUp({ ...credenciales, options: { emailRedirectTo: vuelta } })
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
