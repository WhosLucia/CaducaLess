begin;

-- Devuelve una consulta de recetas cuando Gemini falla o responde mal.
-- Mantiene la espera de 30 segundos para evitar peticiones seguidas.
create or replace function public.devolver_consulta_recetas(usuario uuid)
returns void language sql security definer set search_path = ''
as $$
  update public.recetas_cuota
  set consultas = consultas - 1
  where usuario_id = usuario
    and dia = (now() at time zone 'Europe/Paris')::date
    and consultas > 0;
$$;

revoke all on function public.devolver_consulta_recetas(uuid) from public, anon, authenticated;
grant execute on function public.devolver_consulta_recetas(uuid) to service_role;

commit;
