"use strict";

const categorias = ["Frutas y verduras", "Lácteos", "Carne y pescado", "Pan y cereales", "Congelados", "Otros"];
const estados = ["disponible", "consumido", "desperdiciado"];
const formularioCuenta = document.querySelector("#cuenta-form");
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
    formularioCuenta.hidden = true;
    mensajeCuenta.textContent = "Falta conectar Supabase. Sigue la guía README.md de esta carpeta.";
    return;
  }
  if (!window.supabase) {
    formularioCuenta.hidden = true;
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
    formularioCuenta.closest(".cuenta").hidden = Boolean(usuario);
    salir.hidden = !usuario;
    document.querySelector("#despensa").hidden = !usuario;
    if (usuario) setTimeout(() => {
      cargar();
      actualizarTelegram();
    }, 0);
  });
}

formularioCuenta.addEventListener("submit", async evento => {
  evento.preventDefault();
  const registro = evento.submitter?.value === "registro";
  const email = formularioCuenta.elements.correo.value.trim();
  const password = formularioCuenta.elements.contrasena.value;
  const botones = [...formularioCuenta.querySelectorAll("button")];
  botones.forEach(boton => { boton.disabled = true; });
  try {
    const credenciales = { email, password };
    const auth = clienteSupabase.auth;
    const vuelta = new URL(location.pathname, location.origin).href;
    const data = resultado(registro
      ? await auth.signUp({ ...credenciales, options: { emailRedirectTo: vuelta } })
      : await auth.signInWithPassword(credenciales));
    formularioCuenta.elements.contrasena.value = "";
    mensajeCuenta.textContent = data.session ? "" : "Revisa tu correo para confirmar la cuenta e iniciar sesión.";
  } catch {
    mensajeCuenta.textContent = registro ? "No se pudo crear la cuenta. Revisa el correo y la contraseña o inténtalo en unos minutos." :
      "No se pudo iniciar sesión. Revisa las credenciales y confirma tu correo.";
  } finally {
    botones.forEach(boton => { boton.disabled = false; });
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
