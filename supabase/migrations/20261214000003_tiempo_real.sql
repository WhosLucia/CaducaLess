-- Sincronización en tiempo real: Supabase Realtime avisa a la web de los cambios en alimentos.
-- Se puede ejecutar más de una vez sin error. No cambia datos.
-- Las políticas RLS se siguen aplicando: cada usuario solo recibe los cambios de sus alimentos.
-- (Los avisos de borrado no se filtran por usuario y solo contienen el id del registro.)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'alimentos'
  ) then
    alter publication supabase_realtime add table public.alimentos;
  end if;
end;
$$;
