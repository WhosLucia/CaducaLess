begin;

-- A. Dos avisos por alimento: 1 = "caduca pronto" (1 o 2 días), 2 = "caduca hoy".
-- Los avisos ya enviados cuentan como aviso 1.
alter table public.telegram_avisados add column if not exists aviso smallint not null default 1;
alter table public.telegram_avisados drop constraint if exists telegram_avisados_aviso_check;
alter table public.telegram_avisados add constraint telegram_avisados_aviso_check check (aviso in (1, 2));
alter table public.telegram_avisados drop constraint if exists telegram_avisados_pkey;
alter table public.telegram_avisados add primary key (alimento_id, aviso);

drop function if exists public.telegram_pendientes();
create function public.telegram_pendientes()
returns table (usuario_id uuid, chat_id bigint, alimento_id uuid, nombre text, cantidad integer, dias integer, aviso smallint)
language sql stable security definer set search_path = ''
as $$
  with reloj as (select (now() at time zone 'Europe/Paris')::date as hoy)
  select vinculo.usuario_id, vinculo.chat_id, lote.id, lote.nombre, lote.cantidad, lote.dias, lote.aviso
  from public.telegram_vinculos vinculo
  cross join reloj
  cross join lateral (
    select alimento.id, alimento.nombre, alimento.cantidad, alimento.fecha - reloj.hoy as dias,
      (case when alimento.fecha = reloj.hoy then 2 else 1 end)::smallint as aviso
    from public.alimentos alimento
    where alimento.usuario_id = vinculo.usuario_id and alimento.estado = 'disponible'
      and alimento.fecha between reloj.hoy and reloj.hoy + 2
      and not exists (
        select 1 from public.telegram_avisados enviado
        where enviado.alimento_id = alimento.id
          and enviado.aviso = case when alimento.fecha = reloj.hoy then 2 else 1 end
      )
    order by alimento.fecha, alimento.id limit 25
  ) lote
  order by vinculo.usuario_id, lote.dias, lote.id;
$$;

-- C. Borra la vinculación de un chat que ha bloqueado el bot.
create or replace function public.telegram_borrar_chat(chat bigint)
returns void language sql security definer set search_path = ''
as $$ delete from public.telegram_vinculos where chat_id = chat; $$;

revoke all on function public.telegram_pendientes(), public.telegram_borrar_chat(bigint) from public, anon, authenticated;
grant execute on function public.telegram_pendientes(), public.telegram_borrar_chat(bigint) to service_role;

-- E. Índice para buscar los alimentos disponibles por fecha de cada usuario.
create index if not exists alimentos_usuario_estado_fecha on public.alimentos (usuario_id, estado, fecha);

commit;
