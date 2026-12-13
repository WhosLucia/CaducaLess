-- Estadísticas de desperdicio: guardar cuándo se cierra cada registro.
-- Se puede ejecutar más de una vez sin error. No borra datos.
-- Los registros ya cerrados antes de esta migración quedan sin fecha (cerrado_en vacío).

alter table public.alimentos add column if not exists cerrado_en timestamptz;

-- La fecha la pone siempre la base de datos:
--   pasa a consumido o desperdiciado (o se crea así) -> ahora;
--   vuelve a disponible -> vacía;
--   cualquier otro cambio -> se conserva la que tenía.
create or replace function public.alimentos_fecha_cierre()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if new.estado = 'disponible' then
    new.cerrado_en := null;
  elsif tg_op = 'INSERT' or old.estado is distinct from new.estado then
    new.cerrado_en := now();
  else
    new.cerrado_en := old.cerrado_en;
  end if;
  return new;
end;
$$;

revoke all on function public.alimentos_fecha_cierre() from public, anon, authenticated;

drop trigger if exists alimentos_fecha_cierre on public.alimentos;
create trigger alimentos_fecha_cierre
  before insert or update on public.alimentos
  for each row execute function public.alimentos_fecha_cierre();
