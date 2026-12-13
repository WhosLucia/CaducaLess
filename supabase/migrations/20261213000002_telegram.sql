begin;

create table if not exists public.telegram_vinculos (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  chat_id bigint not null unique
);
create table if not exists public.telegram_codigos (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  codigo uuid not null unique,
  vence timestamptz not null
);
create table if not exists public.telegram_avisados (
  alimento_id uuid primary key references public.alimentos(id) on delete cascade
);
create table if not exists public.telegram_ejecucion (
  id boolean primary key check (id),
  bloqueada_hasta timestamptz not null
);
alter table public.telegram_vinculos enable row level security;
alter table public.telegram_codigos enable row level security;
alter table public.telegram_avisados enable row level security;
alter table public.telegram_ejecucion enable row level security;
revoke all on public.telegram_vinculos, public.telegram_codigos, public.telegram_avisados,
  public.telegram_ejecucion from anon, authenticated;

create or replace function public.telegram_reservar_envio()
returns boolean language sql security definer set search_path = ''
as $$
  with reserva as (
    insert into public.telegram_ejecucion values (true, now() + interval '15 minutes')
    on conflict (id) do update set bloqueada_hasta = excluded.bloqueada_hasta
      where public.telegram_ejecucion.bloqueada_hasta <= now()
    returning id
  ) select exists (select 1 from reserva);
$$;

create or replace function public.telegram_estado()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.telegram_vinculos where usuario_id = auth.uid()); $$;

create or replace function public.telegram_codigo()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare nuevo uuid := gen_random_uuid();
begin
  insert into public.telegram_codigos values (auth.uid(), nuevo, now() + interval '10 minutes')
  on conflict (usuario_id) do update set codigo = excluded.codigo, vence = excluded.vence;
  return nuevo;
end; $$;

create or replace function public.telegram_desvincular()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.telegram_codigos where usuario_id = auth.uid();
  delete from public.telegram_vinculos where usuario_id = auth.uid();
end; $$;

create or replace function public.telegram_vincular(clave uuid, chat bigint)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare propietario uuid;
begin
  if chat <= 0 then return false; end if;
  delete from public.telegram_codigos where codigo = clave and vence > now()
  returning usuario_id into propietario;
  if propietario is null then return false; end if;
  insert into public.telegram_vinculos values (propietario, chat)
  on conflict (usuario_id) do update set chat_id = excluded.chat_id;
  return true;
exception when unique_violation then
  return false;
end; $$;

create or replace function public.telegram_pendientes()
returns table (usuario_id uuid, chat_id bigint, alimento_id uuid, nombre text, cantidad integer, dias integer)
language sql stable security definer set search_path = ''
as $$
  with reloj as (select (now() at time zone 'Europe/Paris')::date as hoy)
  select vinculo.usuario_id, vinculo.chat_id, lote.id, lote.nombre, lote.cantidad, lote.fecha - reloj.hoy as dias
  from public.telegram_vinculos vinculo
  cross join reloj
  cross join lateral (
    select alimento.* from public.alimentos alimento
    where alimento.usuario_id = vinculo.usuario_id and alimento.estado = 'disponible'
      and alimento.fecha between reloj.hoy and reloj.hoy + 2
      and not exists (select 1 from public.telegram_avisados aviso where aviso.alimento_id = alimento.id)
    order by alimento.fecha, alimento.id limit 25
  ) lote
  order by vinculo.usuario_id, dias, lote.id;
$$;

revoke all on function public.telegram_estado(), public.telegram_codigo(), public.telegram_desvincular(),
  public.telegram_vincular(uuid,bigint), public.telegram_pendientes(), public.telegram_reservar_envio()
  from public, anon, authenticated;
grant execute on function public.telegram_estado(), public.telegram_codigo(), public.telegram_desvincular() to authenticated;
grant execute on function public.telegram_vincular(uuid,bigint), public.telegram_pendientes(),
  public.telegram_reservar_envio() to service_role;
grant insert, select, update on public.telegram_avisados to service_role;

commit;
