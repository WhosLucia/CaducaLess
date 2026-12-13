-- Fecha de alta de cada alimento, para mostrar los "Añadidos recientemente".
-- Se puede ejecutar más de una vez sin error. No borra datos.

-- 1. Columna nueva. La base de datos la rellena sola al crear un alimento.
--    A los alimentos que ya existen se les pone la fecha y hora de esta migración.
alter table public.alimentos add column if not exists creado_en timestamptz not null default now();

-- 2. Al separar unidades de un lote, el registro nuevo conserva la fecha de alta del original
--    (así no aparece como "recién añadido"). El resto de la función no cambia.
create or replace function public.separar_alimento(alimento uuid, unidades integer, nuevo_estado text)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  lote public.alimentos;
  nuevo uuid;
begin
  if nuevo_estado not in ('consumido', 'desperdiciado') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  select * into lote from public.alimentos
    where id = alimento and usuario_id = (select auth.uid()) and estado = 'disponible'
    for update;
  if not found then
    raise exception 'Alimento no encontrado o no disponible' using errcode = 'P0002';
  end if;
  if unidades is null or unidades < 1 or unidades >= lote.cantidad then
    raise exception 'Número de unidades no válido' using errcode = '22023';
  end if;
  update public.alimentos set cantidad = cantidad - unidades where id = lote.id;
  insert into public.alimentos (usuario_id, nombre, cantidad, categoria, fecha, estado, creado_en)
    values (lote.usuario_id, lote.nombre, unidades, lote.categoria, lote.fecha, nuevo_estado, lote.creado_en)
    returning id into nuevo;
  return nuevo;
end;
$$;

revoke all on function public.separar_alimento(uuid, integer, text) from public, anon;
grant execute on function public.separar_alimento(uuid, integer, text) to authenticated;
