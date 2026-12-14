begin;

create table if not exists public.encuesta_altas (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  altas bigint not null default 0,
  ultimo_aviso bigint not null default 0,
  check (altas >= ultimo_aviso and ultimo_aviso >= 0 and ultimo_aviso % 5 = 0)
);

alter table public.encuesta_altas enable row level security;
revoke all on public.encuesta_altas from public, anon, authenticated;

-- Una separación parcial crea una fila cerrada y no cuenta como alta.
create or replace function public.encuesta_contar_alta()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.encuesta_altas as contador (usuario_id, altas)
  values (new.usuario_id, 1)
  on conflict (usuario_id) do update set altas = contador.altas + 1;
  return new;
end;
$$;

revoke all on function public.encuesta_contar_alta() from public, anon, authenticated;

create or replace trigger encuesta_contar_alta
  after insert on public.alimentos
  for each row when (new.estado = 'disponible')
  execute function public.encuesta_contar_alta();

-- Devuelve el siguiente aviso pendiente de la cuenta autenticada.
create or replace function public.encuesta_estado(confirmar bigint default null)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  cuenta uuid := auth.uid();
begin
  if confirmar is not null then
    update public.encuesta_altas
    set ultimo_aviso = confirmar
    where usuario_id = cuenta and confirmar = ultimo_aviso + 5 and altas >= confirmar;
  end if;

  return (select ultimo_aviso + 5 from public.encuesta_altas
          where usuario_id = cuenta and altas >= ultimo_aviso + 5);
end;
$$;

revoke all on function public.encuesta_estado(bigint) from public, anon, authenticated;
grant execute on function public.encuesta_estado(bigint) to authenticated;

commit;
