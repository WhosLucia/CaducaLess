begin;

create table if not exists public.alimentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  cantidad integer not null check (cantidad between 1 and 99999),
  categoria text not null check (categoria in ('Frutas y verduras', 'Lácteos', 'Carne y pescado', 'Pan y cereales', 'Congelados', 'Otros')),
  fecha date not null check (fecha between date '1000-01-01' and date '9999-12-31'),
  estado text not null default 'disponible' check (estado in ('disponible', 'consumido', 'desperdiciado'))
);

create index if not exists alimentos_usuario_id on public.alimentos (usuario_id, id);
alter table public.alimentos enable row level security;
revoke all on public.alimentos from anon, authenticated;
grant select, insert, delete on public.alimentos to authenticated;
grant update (estado) on public.alimentos to authenticated;

drop policy if exists "Leer alimentos propios" on public.alimentos;
create policy "Leer alimentos propios" on public.alimentos for select to authenticated
  using ((select auth.uid()) = usuario_id);
drop policy if exists "Crear alimentos propios" on public.alimentos;
create policy "Crear alimentos propios" on public.alimentos for insert to authenticated
  with check ((select auth.uid()) = usuario_id);
drop policy if exists "Actualizar alimentos propios" on public.alimentos;
create policy "Actualizar alimentos propios" on public.alimentos for update to authenticated
  using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id);
drop policy if exists "Borrar alimentos propios" on public.alimentos;
create policy "Borrar alimentos propios" on public.alimentos for delete to authenticated
  using ((select auth.uid()) = usuario_id);

commit;
