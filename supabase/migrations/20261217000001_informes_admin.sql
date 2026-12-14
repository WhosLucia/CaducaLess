begin;

create table if not exists public.informes_config (
  unica boolean primary key default true check (unica),
  administrador uuid not null references auth.users(id) on delete cascade,
  clave_hash bytea
);
create table if not exists public.informes_semanales (
  semana date primary key check (extract(isodow from semana) = 1),
  respuestas integer not null check (respuestas >= 0),
  recibieron_aviso integer not null check (recibieron_aviso between 0 and respuestas),
  encontraron_util integer not null check (encontraron_util between 0 and recibieron_aviso),
  alimentos integer not null check (alimentos >= 0),
  actualizado_en timestamptz not null default now()
);
alter table public.informes_config enable row level security;
alter table public.informes_semanales enable row level security;
revoke all on public.informes_config, public.informes_semanales from public, anon, authenticated;

-- NULL identifica a una cuenta sin acceso. Un arreglo vacío identifica al administrador sin informes.
create or replace function public.informes_admin()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when exists (select from public.informes_config where administrador = auth.uid())
    then coalesce((
      select jsonb_agg(to_jsonb(informe) order by informe.semana desc)
      from (select * from public.informes_semanales order by semana desc limit 52) informe
    ), '[]'::jsonb)
    else null end;
$$;

create or replace function public.informes_importar(datos jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  filas integer;
  clave text := current_setting('request.headers', true)::jsonb ->> 'x-caducaless-informes';
begin
  if clave is null or length(clave) <> 64 or not exists (
    select from public.informes_config where clave_hash = sha256(convert_to(clave, 'UTF8'))
  ) then
    raise sqlstate 'PT403' using message = 'Credencial del informe inválida';
  end if;
  if jsonb_typeof(datos) is distinct from 'array' then
    raise sqlstate 'PT400' using message = 'Se esperaba un arreglo de semanas';
  end if;
  if jsonb_array_length(datos) > 156 then
    raise sqlstate 'PT400' using message = 'Se esperaba un máximo de 156 semanas';
  end if;
  insert into public.informes_semanales (semana, respuestas, recibieron_aviso, encontraron_util, alimentos)
  select semana, respuestas, recibieron_aviso, encontraron_util, alimentos
  from jsonb_to_recordset(datos) as fila(semana date, respuestas integer, recibieron_aviso integer, encontraron_util integer, alimentos integer)
  on conflict (semana) do update set
    respuestas = excluded.respuestas,
    recibieron_aviso = excluded.recibieron_aviso,
    encontraron_util = excluded.encontraron_util,
    alimentos = excluded.alimentos,
    actualizado_en = now()
  where (informes_semanales.respuestas, informes_semanales.recibieron_aviso, informes_semanales.encontraron_util, informes_semanales.alimentos)
    is distinct from (excluded.respuestas, excluded.recibieron_aviso, excluded.encontraron_util, excluded.alimentos);
  get diagnostics filas = row_count;
  return filas;
end;
$$;

revoke all on function public.informes_admin(), public.informes_importar(jsonb) from public, anon, authenticated;
grant execute on function public.informes_admin() to authenticated;
grant execute on function public.informes_importar(jsonb) to anon, authenticated;

commit;
