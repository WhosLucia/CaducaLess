"use strict";

const panelTelegram = document.querySelector("#telegram");
const vincularTelegram = document.querySelector("#telegram-vincular");
const quitarTelegram = document.querySelector("#telegram-quitar");
const abrirTelegram = document.querySelector("#telegram-abrir");
const estadoTelegram = document.querySelector("#telegram-estado");
const botTelegram = "caducaless_bot";

async function actualizarTelegram() {
  const usuario = usuarioActivo;
  if (!usuario || !/^[a-zA-Z0-9_]{5,32}bot$/i.test(botTelegram)) return;
  try {
    const enlazado = resultado(await clienteSupabase.rpc("telegram_estado"));
    if (usuario !== usuarioActivo) return;
    panelTelegram.hidden = false;
    vincularTelegram.hidden = enlazado;
    quitarTelegram.hidden = !enlazado;
    if (enlazado) abrirTelegram.hidden = true;
    estadoTelegram.textContent = enlazado ? "Telegram vinculado a esta despensa." :
      (abrirTelegram.hidden ? "" : "Abre el bot y pulsa Iniciar. Después vuelve a CaducaLess.");
  } catch {
    if (usuario === usuarioActivo) estadoTelegram.textContent = "No se pudo consultar la vinculación.";
  }
}

vincularTelegram.addEventListener("click", async () => {
  const usuario = usuarioActivo;
  vincularTelegram.disabled = true;
  abrirTelegram.hidden = true;
  try {
    const codigo = resultado(await clienteSupabase.rpc("telegram_codigo"));
    if (usuario !== usuarioActivo) return;
    abrirTelegram.href = "https://t.me/" + botTelegram + "?start=" + encodeURIComponent(codigo);
    abrirTelegram.hidden = false;
    estadoTelegram.textContent = "Abre el bot y pulsa Iniciar. El enlace caduca en 10 minutos.";
  } catch {
    if (usuario === usuarioActivo) estadoTelegram.textContent = "No se pudo generar el enlace. Vuelve a intentarlo.";
  } finally {
    vincularTelegram.disabled = false;
  }
});

quitarTelegram.addEventListener("click", async () => {
  const usuario = usuarioActivo;
  quitarTelegram.disabled = true;
  try {
    resultado(await clienteSupabase.rpc("telegram_desvincular"));
    if (usuario === usuarioActivo) await actualizarTelegram();
  } catch {
    if (usuario === usuarioActivo) estadoTelegram.textContent = "No se pudo desvincular Telegram.";
  } finally {
    quitarTelegram.disabled = false;
  }
});

window.addEventListener("focus", actualizarTelegram);
