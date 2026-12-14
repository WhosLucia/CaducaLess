"use strict";

const panelEncuesta = document.querySelector("#encuesta-satisfaccion");
let avisoEncuesta = null;
let revisionEncuesta = 0;
let propietarioEncuesta = null;
let confirmandoEncuesta = null;

async function consultarEncuesta() {
  const usuario = usuarioActivo;
  if (propietarioEncuesta !== usuario) {
    propietarioEncuesta = usuario;
    avisoEncuesta = null;
    panelEncuesta.hidden = true;
  }
  if (usuario && confirmandoEncuesta === usuario) return;
  const revision = ++revisionEncuesta;
  if (!usuario || recuperando) {
    avisoEncuesta = null;
    panelEncuesta.hidden = true;
    return;
  }
  try {
    const aviso = resultado(await clienteSupabase.rpc("encuesta_estado"));
    if (revision !== revisionEncuesta || usuario !== usuarioActivo) return;
    avisoEncuesta = aviso;
    panelEncuesta.hidden = aviso === null;
  } catch {
    // Un fallo de la encuesta no impide usar la despensa. Se reintenta en la próxima consulta.
  }
}

async function cerrarEncuesta() {
  const usuario = usuarioActivo;
  const confirmar = avisoEncuesta;
  if (!usuario || confirmar === null) return;
  const revision = ++revisionEncuesta;
  confirmandoEncuesta = usuario;
  avisoEncuesta = null;
  panelEncuesta.hidden = true;
  try {
    resultado(await clienteSupabase.rpc("encuesta_estado", { confirmar }));
  } catch {
    if (revision === revisionEncuesta && usuario === usuarioActivo) {
      avisoEncuesta = confirmar;
      panelEncuesta.hidden = false;
    }
  } finally {
    if (confirmandoEncuesta === usuario) confirmandoEncuesta = null;
  }
}

document.querySelector("#encuesta-abrir").addEventListener("click", cerrarEncuesta);
document.querySelector("#encuesta-cerrar").addEventListener("click", cerrarEncuesta);
window.addEventListener("focus", consultarEncuesta);
