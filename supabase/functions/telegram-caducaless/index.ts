const url = Deno.env.get("SUPABASE_URL");
const clave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const tokenBot = Deno.env.get("TELEGRAM_BOT_TOKEN");
const secretoWebhook = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
const secretoCron = Deno.env.get("TELEGRAM_CRON_SECRET");
const enlaceWeb = "https://whoslucia.github.io/CaducaLess/";

async function base(ruta, datos = {}, extra = {}) {
  const respuesta = await fetch(url + "/rest/v1/" + ruta, {
    method: "POST",
    headers: { apikey: clave, Authorization: "Bearer " + clave, "Content-Type": "application/json", ...extra },
    body: JSON.stringify(datos),
    signal: AbortSignal.timeout(10000)
  });
  if (!respuesta.ok) throw new Error("Supabase " + respuesta.status);
  return respuesta;
}

async function rpc(funcion, datos) {
  return (await base("rpc/" + funcion, datos)).json();
}

async function telegram(operacion, datos = {}) {
  const respuesta = await fetch("https://api.telegram.org/bot" + tokenBot + "/" + operacion, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
    signal: AbortSignal.timeout(10000)
  });
  const cuerpo = await respuesta.json();
  if (!respuesta.ok || !cuerpo.ok) {
    const error = new Error("Telegram " + respuesta.status);
    error.estado = respuesta.status;
    throw error;
  }
  return cuerpo.result;
}

function enviar(chatId, texto) {
  return telegram("sendMessage", { chat_id: chatId, text: texto });
}

async function configurarBot() {
  const bot = await telegram("getMe");
  if (bot.username?.toLowerCase() !== "caducaless_bot") {
    return Response.json({ error: "Bot inesperado" }, { status: 409 });
  }
  const destino = url + "/functions/v1/telegram-caducaless";
  const actual = await telegram("getWebhookInfo");
  if (actual.url && actual.url !== destino) {
    return Response.json({ error: "Existe otro webhook" }, { status: 409 });
  }
  await telegram("setWebhook", { url: destino, secret_token: secretoWebhook, allowed_updates: ["message"] });
  return Response.json({ bot: bot.username, vinculacion: true });
}

async function vincular(peticion) {
  const { message } = await peticion.json();
  if (message?.chat?.type !== "private" || !Number.isSafeInteger(message.chat.id)
      || message.from?.id !== message.chat.id) return;
  const clave = message.text?.match(/^\/start(?:@\w+)? ([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i)?.[1];
  if (!clave) {
    if (/^\/start(?:@\w+)?$/i.test(message.text ?? "")) {
      await enviar(message.chat.id, "Para recibir avisos, entra en CaducaLess y pulsa Vincular Telegram.\n" + enlaceWeb);
    }
    return;
  }
  const enlazado = await rpc("telegram_vincular", { clave, chat: message.chat.id });
  await enviar(message.chat.id, enlazado
    ? "Telegram está vinculado a tu despensa de CaducaLess."
    : "Ese código no está disponible. Genera otro en CaducaLess o desvincula primero este chat de su otra cuenta.");
}

async function avisar() {
  if (!await rpc("telegram_reservar_envio")) return { omitido: true };
  const filas = await rpc("telegram_pendientes");
  const grupos = new Map();
  for (const fila of filas) {
    const grupo = grupos.get(fila.usuario_id) ?? [];
    grupo.push(fila);
    grupos.set(fila.usuario_id, grupo);
  }
  let enviados = 0;
  let fallidos = 0;
  let desvinculados = 0;
  for (const lotes of grupos.values()) {
    try {
      const lineas = lotes.map(lote => {
        const plazo = ["hoy", "mañana", "en 2 días"][lote.dias];
        return "• " + lote.nombre.replace(/\s+/g, " ") + " (" + lote.cantidad + ") · " + plazo;
      });
      const texto = ["CaducaLess · Próximas caducidades", "", ...lineas, "", "Abre tu despensa: " + enlaceWeb].join("\n");
      await enviar(lotes[0].chat_id, texto);
      await base("telegram_avisados?on_conflict=alimento_id,aviso",
        lotes.map(lote => ({ alimento_id: lote.alimento_id, aviso: lote.aviso })),
        { Prefer: "resolution=ignore-duplicates,return=minimal" });
      enviados++;
    } catch (error) {
      // 403: el usuario ha bloqueado el bot o ha borrado el chat. Se quita la vinculación.
      if (error?.estado === 403) {
        try {
          await base("rpc/telegram_borrar_chat", { chat: lotes[0].chat_id });
          desvinculados++;
        } catch {
          fallidos++;
        }
      } else {
        fallidos++;
      }
    }
  }
  return { enviados, fallidos, desvinculados };
}

Deno.serve(async peticion => {
  if (peticion.method !== "POST") return new Response(null, { status: 405 });
  try {
    if (tokenBot && secretoWebhook && peticion.headers.get("X-Telegram-Bot-Api-Secret-Token") === secretoWebhook) {
      await vincular(peticion);
      return Response.json({ ok: true });
    }
    if (tokenBot && secretoCron && peticion.headers.get("X-CaducaLess-Cron") === secretoCron) {
      const parametros = new URL(peticion.url).searchParams;
      if (parametros.get("configurar") === "1") return await configurarBot();
      const horaParis = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23"
      }).format(new Date());
      if (parametros.get("programado") === "1" && horaParis !== "09") {
        return Response.json({ omitido: true });
      }
      const resumen = await avisar();
      return Response.json(resumen, { status: resumen.fallidos ? 502 : 200 });
    }
    return new Response(null, { status: 401 });
  } catch {
    return Response.json({ error: "No se pudo completar la operación." }, { status: 502 });
  }
});
