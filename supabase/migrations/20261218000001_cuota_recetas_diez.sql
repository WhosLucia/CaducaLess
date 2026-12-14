create or replace function public.reservar_consulta_recetas(usuario uuid)
returns boolean language sql security definer set search_path = ''
as $$
  with reserva as (
    insert into public.recetas_cuota as cuota values (usuario, (now() at time zone 'Europe/Paris')::date, 1, now())
    on conflict (usuario_id) do update
      set dia = excluded.dia,
          consultas = case when cuota.dia = excluded.dia then cuota.consultas + 1 else 1 end,
          ultima = excluded.ultima
      where cuota.ultima <= now() - interval '30 seconds'
        and (cuota.dia <> excluded.dia or cuota.consultas < 10)
    returning usuario_id
  ) select exists (select 1 from reserva);
$$;
