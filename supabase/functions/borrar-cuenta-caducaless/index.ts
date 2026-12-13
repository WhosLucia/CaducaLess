// Borra la cuenta de quien hace la petición y, en cascada, todos sus datos:
// alimentos, avisos de Telegram enviados, vínculo y código de Telegram y cuota de recetas.
// La web pide antes la contraseña y vuelve a iniciar sesión, así que aquí se exige un
// inicio de sesión reciente (menos de 5 minutos).
const origenWeb = "https://whoslucia.github.io";
const cabeceras = {
  "Access-Control-Allow-Origin": origenWeb,
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store"
};
const url = Deno.env.get("SUPABASE_URL");
const claveServidor = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const minutosMaximos = 5;

function salida(status, data) {
  return Response.json(data, { status, headers: cabeceras });
}

// Momento en que se escribió la contraseña por última vez (claim amr del JWT, en segundos).
// A diferencia de iat, no cambia cuando la sesión se renueva sola.
function ultimaContrasena(token) {
  try {
    const carga = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const amr = JSON.parse(atob(carga)).amr;
    return Math.max(0, ...amr.filter(metodo => metodo.method === "password").map(metodo => Number(metodo.timestamp) || 0));
  } catch {
    return 0;
  }
}

Deno.serve(async peticion => {
  if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeceras });
  if (peticion.method !== "POST") return salida(405, {});
  const authorization = peticion.headers.get("Authorization");
  const apikey = peticion.headers.get("apikey");
  if (!authorization?.startsWith("Bearer ") || !apikey?.startsWith("sb_publishable_")) {
    return salida(401, { mensaje: "Inicia sesión para borrar tu cuenta." });
  }
  try {
    const sesion = await fetch(url + "/auth/v1/user", {
      headers: { Authorization: authorization, apikey }, signal: AbortSignal.timeout(6000)
    });
    if (!sesion.ok) return salida(401, { mensaje: "Vuelve a iniciar sesión para borrar tu cuenta." });
    const { id } = await sesion.json();
    const segundos = Date.now() / 1000 - ultimaContrasena(authorization.slice(7));
    if (segundos > minutosMaximos * 60) {
      return salida(403, { mensaje: "Por seguridad, vuelve a escribir tu contraseña." });
    }
    const borrado = await fetch(url + "/auth/v1/admin/users/" + id, {
      method: "DELETE",
      headers: { apikey: claveServidor, Authorization: "Bearer " + claveServidor },
      signal: AbortSignal.timeout(8000)
    });
    if (!borrado.ok) throw Error("Respuesta " + borrado.status + ": " + await borrado.text());
    return salida(200, { borrada: true });
  } catch (error) {
    console.error("No se pudo borrar la cuenta:", error);
    return salida(502, { mensaje: "No se pudo borrar la cuenta. Inténtalo de nuevo en unos minutos." });
  }
});
