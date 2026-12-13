# Avisos de CaducaLess por Telegram

En el proyecto publicado, abre [CaducaLess](https://whoslucia.github.io/CaducaLess/),
inicia sesión y entra en **Avisos de caducidad por Telegram**. Pulsa
**Vincular Telegram**, abre el bot y pulsa **Iniciar**. Vuelve a la web para
verificar la vinculación. Los pasos de activación siguientes son para
reproducir la instalación en otro proyecto.

El flujo anterior de n8n lee Google Sheets y usa un destinatario fijo. Esta
versión lee Supabase y usa el chat privado que cada usuario vincula desde su
cuenta. Usa un bot dedicado a esta versión y conserva el flujo anterior para
la demo de Google Sheets.

## Cómo funcionan los avisos

Cada día a las 09:00 (hora de París) el bot envía a cada chat vinculado los
alimentos disponibles que caducan hoy, mañana o en 2 días. Cada alimento se
avisa dos veces como máximo: una cuando faltan 1 o 2 días y otra el día en que
caduca. El mensaje termina con el enlace a la despensa. En la web, los mismos
alimentos aparecen en naranja.

Si alguien bloquea el bot o borra el chat, la función quita esa vinculación.
Se puede volver a vincular desde la web. Si alguien pulsa **Iniciar** en el
bot sin venir de la web, el bot le explica cómo vincularse.

## Activación

1. Ejecuta en el SQL Editor del proyecto
   `supabase/migrations/20261213000002_telegram.sql` y después
   `20261214000001_telegram_dos_avisos.sql`. Añade las tablas y
   funciones para vincular chats y consultar los lotes pendientes.
2. Usa el bot existente @caducaless_bot. Comprueba con `getWebhookInfo`
   que el bot no tenga otro webhook entrante que quieras conservar. Guarda su token en **Edge
   Functions → Secrets** como `TELEGRAM_BOT_TOKEN`. Crea dos secretos
   aleatorios distintos de al menos 32 caracteres, con letras, números,
   guiones o guiones bajos. Guárdalos como `TELEGRAM_WEBHOOK_SECRET` y
   `TELEGRAM_CRON_SECRET`.
3. Publica `supabase/functions/telegram-caducaless/index.ts` como Edge
   Function **telegram-caducaless** con **Verify JWT** desactivado. La función
   verifica uno de los dos secretos en cada petición.
4. Configura el webhook llamando una vez a la función con
   `?configurar=1` y el encabezado `X-CaducaLess-Cron` (puedes usar la
   consulta de la sección **Prueba** cambiando el parámetro). La función
   comprueba que el bot sea @caducaless_bot y que no tenga otro webhook, y
   ejecuta `setWebhook` con `TELEGRAM_WEBHOOK_SECRET` y
   `allowed_updates: ["message"]`. Así el token del bot no sale de Supabase.
5. Publica el HTML, CSS y JavaScript actualizados en
   GitHub Pages. Los secretos se quedan en Supabase.
6. En Supabase Cron, programa una petición POST con expresión `0 7,8 * * *`,
   en UTC. La URL es la de la función con `?programado=1`. Usa Vault para
   enviar el encabezado `X-CaducaLess-Cron` con el secreto correspondiente.
   La función comprueba que sean las 09:00 de París y omite la otra ejecución.

## Prueba

Desde dos cuentas de CaducaLess, pulsa **Vincular Telegram** y usa dos chats
privados distintos. En cada despensa añade un alimento de prueba diferente
que caduque mañana. Llama a la función con el encabezado del cron y sin el
parámetro `programado`. Cada chat debe recibir solo su propio alimento.

Para lanzar el envío al momento, ejecuta en el SQL Editor la consulta
siguiente. Sustituye `NOMBRE_DEL_SECRETO` por el nombre con el que guardaste
`TELEGRAM_CRON_SECRET` en Vault. Lo ves con `select name from vault.secrets;`.

```sql
select net.http_post(
  url := 'https://bzwtdgqylufumjigfdak.supabase.co/functions/v1/telegram-caducaless',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'X-CaducaLess-Cron', (select decrypted_secret from vault.decrypted_secrets
                          where name = 'NOMBRE_DEL_SECRETO')
  ),
  body := '{}'::jsonb
);
```

Unos segundos después, consulta la respuesta:

```sql
select status_code, content from net._http_response order by id desc limit 1;
```

- `{"enviados":1,"fallidos":0,"desvinculados":0}`: el mensaje se ha enviado.
- `"desvinculados":1`: un chat había bloqueado el bot y se ha desvinculado.
- `{"omitido":true}`: hubo otro envío hace menos de 15 minutos. Espera y repite.
- `{"enviados":0,"fallidos":0}`: no hay alimentos disponibles que caduquen
  entre hoy y dentro de 2 días sin avisar.
- `401`: el secreto no coincide con `TELEGRAM_CRON_SECRET`.

Cada envío reserva la ejecución durante 15 minutos, así que no hagas pruebas
entre las 08:45 y las 09:00 o se omitirá el aviso programado. Los alimentos
avisados quedan marcados: solo se vuelven a avisar el día en que caducan.

[Configurar secretos](https://supabase.com/docs/guides/functions/secrets)
[Programar la función](https://supabase.com/docs/guides/functions/schedule-functions)
[Vinculación mediante el bot](https://core.telegram.org/bots/features#deep-linking)
