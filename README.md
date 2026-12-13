# CaducaLess con cuentas

Cada cuenta tiene una despensa privada. Puedes abrirla con la misma cuenta en
el móvil y en el ordenador. Esta edición guarda los datos en Supabase.

## Conectar el proyecto

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard). En **SQL
   Editor**, abre una consulta nueva, pega el contenido de `esquema.sql` y
   ejecútalo una vez. Crea la tabla y restringe las operaciones a su propietario.
2. Desde **Connect** en el panel del proyecto, copia **Project URL** y
   **Publishable key** (empieza por `sb_publishable_`). Rellena los dos valores
   en `supabase-config.js`. Las claves secretas y `service_role` pertenecen
   al servidor.
3. En **Authentication → URL Configuration**, configura **Site URL** con la
   dirección completa de tu web, incluida la ruta del repositorio y la barra
   final. Añade esa misma dirección a **Redirect URLs**.
4. Sube los archivos de la web a la raíz del repositorio de GitHub Pages.
   Deja `index.html` en el primer nivel. `esquema.sql` solo se necesita en
   Supabase. Abre el enlace HTTPS publicado para crear una cuenta y confirmar
   el correo. Para registrar cuentas con correos externos al proyecto, configura
   un proveedor SMTP propio en **Authentication → SMTP Settings**.

## Probar la privacidad

1. Crea dos cuentas y abre cada una en un navegador o perfil diferente.
2. Guarda un lote en la cuenta A. Comprueba que la cuenta B no lo muestra y
   que la cuenta A sí lo muestra al iniciar sesión desde otro dispositivo.
3. Cambia el estado del lote y bórralo desde la cuenta A. Recarga en el otro
   dispositivo para comprobar los cambios.

La demo anterior conserva sus datos locales. Esta edición empieza con
despensas vacías. Los avisos de Telegram y las recetas de la demo tienen
sus propios flujos. El lector sigue utilizando Open Food Facts.
