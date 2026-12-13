# Recetas de CaducaLess con Gemini

En la web, el botón **Sugerir recetas** pide dos recetas de hasta 20 minutos
con los alimentos disponibles de la despensa. La petición pasa por la Edge
Function `recetas-caducaless`, que es la única que conoce la clave de Gemini.

## Qué se envía a Gemini

Solo los nombres de hasta 10 alimentos en estado **disponible** cuya fecha de
caducidad no haya pasado, ordenados de la que caduca antes a la que caduca
después. No se envían el correo, las cantidades ni las fechas.

Se usa el modelo `gemini-3.5-flash-lite` (constante `modelo` de la función).
Las recetas solo pueden añadir como extra agua, sal, aceite o pimienta; el
resto de ingredientes sale de la despensa.

## Límites de uso

Cada cuenta puede pedir recetas 5 veces al día (día natural de París) y debe
esperar 30 segundos entre peticiones. La cuota se guarda en la tabla
`recetas_cuota`, que solo puede modificar la función.

## Activación

1. Ejecuta en el SQL Editor `supabase/migrations/20261213000003_recetas.sql`
   y después `20261213000004_recetas_devolver.sql`. Crean la tabla de cuota y
   las funciones que reservan y devuelven consultas.
2. Crea una clave en [Google AI Studio](https://aistudio.google.com/apikey).
   Guárdala en **Edge Functions → Secrets** como `GEMINI_API_KEY`.
3. Publica `supabase/functions/recetas-caducaless/index.ts` como Edge Function
   **recetas-caducaless** con **Verify JWT** activado. La función comprueba la
   sesión del usuario y lee solo su despensa.
4. Si la web se publica en otra dirección, cambia `origenWeb` al principio de
   la función. Solo esa dirección puede llamarla desde el navegador.

## Prueba

1. Inicia sesión y añade al menos un alimento disponible que no haya caducado.
2. Pulsa **Sugerir recetas**. Deben aparecer dos recetas con los ingredientes
   que tienes y los que te faltan.
3. Pulsa de nuevo antes de 30 segundos. Debe aparecer el aviso de espera.

## Mensajes de error

- **El servicio de recetas aún no está activado**: falta `GEMINI_API_KEY`.
- **Añade un alimento disponible…**: la despensa no tiene alimentos válidos.
- **Espera 30 segundos…**: se ha alcanzado el límite de uso.
- **No se pudieron preparar dos recetas válidas**: Gemini no respondió o su
  respuesta no cumplía el formato. La consulta se devuelve y no cuenta para
  el límite diario. El motivo aparece en **Edge Functions → recetas-caducaless
  → Logs**.
