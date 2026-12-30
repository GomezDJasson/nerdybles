-- Nerdybles: esquema inicial de catálogo e inventario.
-- Esta migración se debe revisar y ejecutar en Supabase SQL Editor.
-- No contiene credenciales ni modifica datos existentes.

create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  display_order integer not null default 0,
  image_url text,
  show_in_web boolean not null default true,
  show_in_filters boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id text primary key,
  sku text not null unique,
  name text not null,
  date_added date,
  brand text,
  line text,
  category_id uuid references public.categories(id) on delete restrict,
  product_number text,
  variant text,
  collection text,
  stock integer not null default 0 check (stock >= 0),
  price numeric(12,2) not null default 0 check (price >= 0),
  technical_description text,
  commercial_description text,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_id_idx on public.products(category_id);
create index products_published_featured_idx on public.products(is_published, is_featured);
create index products_name_idx on public.products using gin (to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(brand, '') || ' ' || coalesce(line, '') || ' ' || coalesce(collection, '') || ' ' || coalesce(sku, '')));

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text,
  display_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index product_images_product_order_idx on public.product_images(product_id, display_order);
create unique index product_images_one_primary_per_product_idx
  on public.product_images(product_id) where is_primary;

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  customer_name text,
  whatsapp text,
  notes text,
  confirmed_by uuid not null references public.profiles(user_id),
  confirmed_at timestamptz not null default now(),
  cancelled_by uuid references public.profiles(user_id),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (status = 'confirmed' and cancelled_at is null and cancelled_by is null)
    or (status = 'cancelled' and cancelled_at is not null and cancelled_by is not null)
  )
);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete restrict,
  product_id text not null references public.products(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  created_at timestamptz not null default now()
);

create index sale_items_sale_id_idx on public.sale_items(sale_id);
create index sale_items_product_id_idx on public.sale_items(product_id);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete restrict,
  movement_type text not null check (
    movement_type in ('purchase', 'sale', 'adjustment_in', 'adjustment_out', 'return')
  ),
  quantity integer not null check (quantity > 0),
  stock_before integer not null check (stock_before >= 0),
  stock_after integer not null check (stock_after >= 0),
  sale_id uuid references public.sales(id) on delete restrict,
  notes text,
  created_by uuid not null references public.profiles(user_id),
  created_at timestamptz not null default now(),
  check (
    (movement_type in ('purchase', 'adjustment_in', 'return') and stock_after = stock_before + quantity)
    or
    (movement_type in ('sale', 'adjustment_out') and stock_after = stock_before - quantity)
  )
);

create index inventory_movements_product_date_idx
  on public.inventory_movements(product_id, created_at desc);
create index inventory_movements_sale_id_idx on public.inventory_movements(sale_id);

-- La existencia solo cambia mediante movimientos registrados.
create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  current_stock integer;
  next_stock integer;
begin
  select p.stock
    into current_stock
    from public.products p
   where p.id = new.product_id
   for update;

  if not found then
    raise exception 'Producto no encontrado: %', new.product_id;
  end if;

  if new.movement_type in ('purchase', 'adjustment_in', 'return') then
    next_stock := current_stock + new.quantity;
  else
    next_stock := current_stock - new.quantity;
  end if;

  if next_stock < 0 then
    raise exception 'Stock insuficiente para el producto %', new.product_id;
  end if;

  new.stock_before := current_stock;
  new.stock_after := next_stock;

  update public.products
     set stock = next_stock,
         updated_at = now()
   where id = new.product_id;

  return new;
end;
$$;

create trigger inventory_movement_apply_stock
before insert on public.inventory_movements
for each row execute function public.apply_inventory_movement();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
     where p.user_id = (select auth.uid())
       and p.role = 'admin'
  );
$$;

-- Confirma una venta y descuenta el inventario dentro de una sola transacción.
-- p_items: [{"product_id":"NER-0002","quantity":2}, ...]
create or replace function public.confirm_sale(
  p_items jsonb,
  p_customer_name text default null,
  p_whatsapp text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_sale_id uuid;
  item record;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Los productos de la venta deben enviarse como una lista';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe contener al menos un producto';
  end if;

  insert into public.sales(customer_name, whatsapp, notes, confirmed_by)
  values (nullif(trim(p_customer_name), ''), nullif(trim(p_whatsapp), ''), nullif(trim(p_notes), ''), (select auth.uid()))
  returning id into new_sale_id;

  for item in
    select product_id, sum(quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id text, quantity integer)
     group by product_id
  loop
    if item.product_id is null or item.quantity is null or item.quantity <= 0 then
      raise exception 'Producto o cantidad inválidos';
    end if;

    insert into public.sale_items(sale_id, product_id, product_name, quantity, unit_price)
    select new_sale_id, p.id, p.name, item.quantity, p.price
      from public.products p
     where p.id = item.product_id and p.is_published;

    if not found then
      raise exception 'Producto no encontrado o no publicado: %', item.product_id;
    end if;

    insert into public.inventory_movements(
      product_id, movement_type, quantity, stock_before, stock_after, sale_id, created_by
    )
    values (item.product_id, 'sale', item.quantity, 0, 0, new_sale_id, (select auth.uid()));
  end loop;

  return new_sale_id;
end;
$$;

-- Registra entradas y ajustes manuales. Las devoluciones de ventas se hacen
-- exclusivamente mediante cancel_sale para conservar la trazabilidad.
create or replace function public.register_inventory_movement(
  p_product_id text,
  p_movement_type text,
  p_quantity integer,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_movement_id uuid;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  if p_movement_type not in ('purchase', 'adjustment_in', 'adjustment_out') then
    raise exception 'Tipo de movimiento no permitido';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'La cantidad debe ser mayor que cero';
  end if;

  insert into public.inventory_movements(
    product_id, movement_type, quantity, stock_before, stock_after, notes, created_by
  )
  values (
    p_product_id, p_movement_type, p_quantity, 0, 0,
    nullif(trim(p_notes), ''), (select auth.uid())
  )
  returning id into new_movement_id;

  return new_movement_id;
end;
$$;

-- Cancela una venta confirmada y devuelve sus unidades al inventario.
-- La venta original y sus movimientos permanecen en el historial.
create or replace function public.cancel_sale(p_sale_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  sale_status text;
  item record;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  select status into sale_status
    from public.sales
   where id = p_sale_id
   for update;

  if not found then
    raise exception 'Venta no encontrada';
  end if;

  if sale_status <> 'confirmed' then
    raise exception 'La venta ya fue cancelada';
  end if;

  for item in
    select product_id, quantity
      from public.sale_items
     where sale_id = p_sale_id
  loop
    insert into public.inventory_movements(
      product_id, movement_type, quantity, stock_before, stock_after,
      sale_id, notes, created_by
    )
    values (
      item.product_id, 'return', item.quantity, 0, 0,
      p_sale_id, coalesce(nullif(trim(p_reason), ''), 'Reversión por cancelación de venta'),
      (select auth.uid())
    );
  end loop;

  update public.sales
     set status = 'cancelled',
         cancelled_by = (select auth.uid()),
         cancelled_at = now()
   where id = p_sale_id;
end;
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.inventory_movements enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "categories_public_read_visible" on public.categories
for select to anon, authenticated
using (show_in_web or show_in_filters or (select public.is_admin()));

create policy "categories_admin_manage" on public.categories
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "products_public_read_published" on public.products
for select to anon, authenticated
using (is_published or (select public.is_admin()));

create policy "products_admin_manage" on public.products
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "product_images_public_read_published" on public.product_images
for select to anon, authenticated
using (
  exists (
    select 1 from public.products p
     where p.id = product_id
       and (p.is_published or (select public.is_admin()))
  )
);

create policy "product_images_admin_manage" on public.product_images
for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "sales_admin_read" on public.sales
for select to authenticated
using ((select public.is_admin()));

create policy "sale_items_admin_read" on public.sale_items
for select to authenticated
using ((select public.is_admin()));

create policy "inventory_movements_admin_read" on public.inventory_movements
for select to authenticated
using ((select public.is_admin()));

-- Las inserciones de movimientos se realizan mediante funciones RPC administrativas
-- o futuras operaciones backend protegidas; no se permite insertarlas desde clientes.
revoke all on function public.confirm_sale(jsonb, text, text, text) from public, anon;
grant execute on function public.confirm_sale(jsonb, text, text, text) to authenticated;
revoke all on function public.cancel_sale(uuid, text) from public, anon;
grant execute on function public.cancel_sale(uuid, text) to authenticated;
revoke all on function public.register_inventory_movement(text, text, integer, text) from public, anon;
grant execute on function public.register_inventory_movement(text, text, integer, text) to authenticated;

revoke all on function public.apply_inventory_movement() from public, anon, authenticated;
-- Las políticas públicas consultan is_admin(); la función solo devuelve un booleano
-- y auth.uid() es NULL para visitantes anónimos.
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- El primer administrador se asignará manualmente después de crear su usuario
-- en Supabase Auth, insertando su UUID en public.profiles.
