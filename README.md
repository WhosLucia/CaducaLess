# CaducaLess con cuentas

Cada cuenta tiene una despensa privada. Puedes abrirla con la misma cuenta en
el móvil y en el ordenador. Esta edición guarda los datos en Supabase.

## Conectar el proyecto

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard). En **SQL
   Editor**, abre una consulta nueva, pega el contenido de
   `supabase/migrations/20261213000001_esquema.sql` y ejecútalo. Crea la tabla
   y restringe las operaciones a su propietario. Puede ejecutarse de nuevo sin
   errores ni pérdida de datos.
2. Desde **Connect** en el panel del proyecto, copia **Project URL** y
   **Publishable key** (empieza por `sb_publishable_`). Rellena los dos valores
   en `supabase-config.js`. Las claves secretas y `service_role` pertenecen
   al servidor.
3. En **Authentication → URL Configuration**, configura **Site URL** con la
   dirección completa de tu web, incluida la ruta del repositorio y la barra
   final. Añade esa misma dirección a **Redirect URLs**.
4. Sube los archivos de la web a la raíz del repositorio de GitHub Pages.
   Deja `index.html` en el primer nivel. La carpeta `supabase/` solo se
   necesita en Supabase. Abre el enlace HTTPS publicado para crear una cuenta y confirmar
   el correo. Para registrar cuentas con correos externos al proyecto, configura
   un proveedor SMTP propio en **Authentication → SMTP Settings**.

## Probar la privacidad

1. Crea dos cuentas y abre cada una en un navegador o perfil diferente.
2. Guarda un lote en la cuenta A. Comprueba que la cuenta B no lo muestra y
   que la cuenta A sí lo muestra al iniciar sesión desde otro dispositivo.
3. Cambia el estado del lote y bórralo desde la cuenta A. Recarga en el otro
   dispositivo para comprobar los cambios.

La demo anterior conserva sus datos locales. Esta edición empieza con
despensas vacías. El lector sigue utilizando Open Food Facts.

## Borrar la cuenta

En **Tu cuenta**, al final de la despensa, cada persona puede borrar su cuenta.
La web pide la contraseña, vuelve a iniciar sesión con ella y llama a la Edge
Function `borrar-cuenta-caducaless`
(`supabase/functions/borrar-cuenta-caducaless/index.ts`). La función:

- comprueba quién hace la petición y solo borra su propia cuenta;
- exige que la contraseña se haya escrito hace menos de 5 minutos;
- borra el usuario con la clave de servidor. Sus alimentos, avisos de Telegram,
  vínculo de Telegram y cuota de recetas se borran solos (`on delete cascade`).

Para instalarla: **Edge Functions → Deploy a new function → Via Editor**, pega
el archivo con el nombre `borrar-cuenta-caducaless` y despliega. Deja activado
**Verify JWT**, como en la función de recetas.

## Otras guías

- [TELEGRAM.md](TELEGRAM.md): avisos de caducidad por Telegram.
- [RECETAS.md](RECETAS.md): sugerencia de recetas con Gemini.

Los archivos SQL de `supabase/migrations/` se ejecutan en orden numérico.

## Créditos

- Foto de la pantalla de inicio de sesión (`img/verduras.webp`): [Marisol Benitez](https://unsplash.com/es/@marisolbenitez) en [Unsplash](https://unsplash.com/es/fotos/pila-de-verduras-QvkAQTNj4zk), con la licencia de Unsplash.
