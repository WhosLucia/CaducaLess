-- Editar alimentos y consumo parcial de un lote.
-- Se puede ejecutar más de una vez sin error. No borra datos.

-- 1. Permitir cambiar nombre, cantidad, categoría y fecha (además del estado).
--    La política "Actualizar alimentos propios" ya limita los cambios a los alimentos de cada usuario.
grant update (nombre, cantidad, categoria, fecha, estado) on public.alimentos to authenticated;

-- 2. Separar unidades de un lote disponible en un registro nuevo consumido o desperdiciado.
--    Todo ocurre en una sola transacción: o se hacen los dos cambios o ninguno.
--    security invoker: se ejecuta con los permisos y las políticas del usuario que la llama.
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
  insert into public.alimentos (usuario_id, nombre, cantidad, categoria, fecha, estado)
    values (lote.usuario_id, lote.nombre, unidades, lote.categoria, lote.fecha, nuevo_estado)
    returning id into nuevo;
  return nuevo;
end;
$$;

revoke all on function public.separar_alimento(uuid, integer, text) from public, anon;
grant execute on function public.separar_alimento(uuid, integer, text) to authenticated;

-- 3. Si cambia la fecha de caducidad, olvidar los avisos de Telegram ya enviados
--    para que el alimento vuelva a avisar con la fecha nueva.
create or replace function public.alimentos_fecha_cambiada()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.telegram_avisados where alimento_id = new.id;
  return new;
end;
$$;

revoke all on function public.alimentos_fecha_cambiada() from public, anon, authenticated;

drop trigger if exists alimentos_fecha_cambiada on public.alimentos;
create trigger alimentos_fecha_cambiada
  after update of fecha on public.alimentos
  for each row when (old.fecha is distinct from new.fecha)
  execute function public.alimentos_fecha_cambiada();
