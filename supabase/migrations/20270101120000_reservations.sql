-- Nerdybles: reservas temporales de inventario (24 horas).
-- Esta migración es incremental. No volver a ejecutar la migración inicial.
-- Ejecutar primero en un entorno de prueba/preview y validar antes de producción.

begin;

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_code text not null unique
    default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12)),
  customer_name text not null,
  whatsapp text not null,
  status text not null default 'active'
    check (status in ('active', 'converted', 'cancelled', 'expired')),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  converted_sale_id uuid unique references public.sales(id) on delete restrict,
  converted_at timestamptz,
  cancelled_by uuid references public.profiles(user_id) on delete set null,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(trim(customer_name)) between 2 and 120),
  check (char_length(trim(whatsapp)) between 7 and 30),
  check (
    (status = 'converted' and converted_sale_id is not null and converted_at is not null)
    or (status <> 'converted' and converted_sale_id is null and converted_at is null)
  ),
  check (
    (status = 'cancelled' and cancelled_at is not null)
    or (status <> 'cancelled' and cancelled_at is null)
  )
);

create table public.reservation_items (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  created_at timestamptz not null default now(),
  unique (reservation_id, product_id)
);

create index reservations_active_expiry_idx
  on public.reservations(expires_at)
  where status = 'active';

create index reservation_items_product_reservation_idx
  on public.reservation_items(product_id, reservation_id);

-- Impide que una edición directa del stock deje sin cobertura reservas activas.
-- La función se ejecuta como su propietario para poder consultar las reservas
-- aunque el cambio de stock provenga de una operación administrativa protegida.
create or replace function public.guard_reserved_stock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  reserved_quantity bigint;
begin
  select coalesce(sum(ri.quantity), 0)
    into reserved_quantity
    from public.reservation_items ri
    join public.reservations r on r.id = ri.reservation_id
   where ri.product_id = new.id
     and r.status = 'active'
     and r.expires_at > clock_timestamp();

  if new.stock::bigint < reserved_quantity then
    raise exception 'El stock no puede quedar por debajo de las unidades reservadas';
  end if;

  return new;
end;
$function$;

create trigger products_guard_reserved_stock
before update of stock on public.products
for each row execute function public.guard_reserved_stock();

revoke all on function public.guard_reserved_stock() from public, anon, authenticated;

alter table public.reservations enable row level security;
alter table public.reservation_items enable row level security;

-- Los clientes no consultan directamente reservas ni datos personales.
-- El administrador autenticado puede consultar las reservas desde el panel.
revoke all on table public.reservations from anon, authenticated;
revoke all on table public.reservation_items from anon, authenticated;
grant select on table public.reservations, public.reservation_items to authenticated;

create policy reservations_admin_read
  on public.reservations
  for select to authenticated
  using ((select public.is_admin()));

create policy reservation_items_admin_read
  on public.reservation_items
  for select to authenticated
  using ((select public.is_admin()));

-- Crea una reserva completa o falla sin reservar parcialmente.
-- La disponibilidad se valida después de bloquear cada producto en orden estable.
create or replace function public.create_reservation(
  p_items jsonb,
  p_customer_name text,
  p_whatsapp text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  new_reservation_id uuid;
  new_reservation_code text;
  reservation_expiry timestamptz;
  item record;
  current_stock integer;
  reserved_quantity bigint;
  current_product_name text;
  current_product_price numeric(12,2);
begin
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Debes incluir al menos un producto';
  end if;

  if char_length(trim(coalesce(p_customer_name, ''))) not between 2 and 120 then
    raise exception 'El nombre debe tener entre 2 y 120 caracteres';
  end if;

  if char_length(trim(coalesce(p_whatsapp, ''))) not between 7 and 30 then
    raise exception 'El número de WhatsApp no es válido';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_items) as entry(value)
     where jsonb_typeof(entry.value) is distinct from 'object'
        or jsonb_typeof(entry.value -> 'product_id') is distinct from 'string'
        or nullif(trim(entry.value ->> 'product_id'), '') is null
        or jsonb_typeof(entry.value -> 'quantity') is distinct from 'number'
        or (entry.value ->> 'quantity') !~ '^[1-9][0-9]*$'
  ) then
    raise exception 'Hay productos o cantidades inválidos';
  end if;

  if exists (
    select 1
      from (
        select sum(item_data.quantity)::numeric as total_quantity
          from jsonb_to_recordset(p_items)
            as item_data(product_id text, quantity bigint)
         group by item_data.product_id
      ) totals
     where totals.total_quantity > 2147483647
  ) then
    raise exception 'La cantidad solicitada es demasiado grande';
  end if;

  reservation_expiry := clock_timestamp() + interval '24 hours';

  insert into public.reservations (
    customer_name,
    whatsapp,
    expires_at
  )
  values (
    trim(p_customer_name),
    trim(p_whatsapp),
    reservation_expiry
  )
  returning id, reservation_code
       into new_reservation_id, new_reservation_code;

  for item in
    select item_data.product_id,
           sum(item_data.quantity)::integer as quantity
      from jsonb_to_recordset(p_items)
        as item_data(product_id text, quantity bigint)
     group by item_data.product_id
     order by item_data.product_id
  loop
    select p.stock, p.name, p.price
      into current_stock, current_product_name, current_product_price
      from public.products p
     where p.id = item.product_id
       and p.is_published
     for update;

    if not found then
      raise exception 'Producto no encontrado o no publicado: %', item.product_id;
    end if;

    select coalesce(sum(ri.quantity), 0)
      into reserved_quantity
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
     where ri.product_id = item.product_id
       and r.status = 'active'
       and r.expires_at > clock_timestamp();

    if current_stock::bigint - reserved_quantity < item.quantity then
      raise exception 'Disponibilidad insuficiente para el producto %', item.product_id;
    end if;

    insert into public.reservation_items (
      reservation_id,
      product_id,
      product_name,
      quantity,
      unit_price
    )
    values (
      new_reservation_id,
      item.product_id,
      current_product_name,
      item.quantity,
      current_product_price
    );
  end loop;

  -- La vigencia de 24 horas comienza una vez validada y creada toda la reserva,
  -- no antes de esperar posibles bloqueos de inventario.
  reservation_expiry := clock_timestamp() + interval '24 hours';

  update public.reservations
     set expires_at = reservation_expiry,
         updated_at = clock_timestamp()
   where id = new_reservation_id;

  return jsonb_build_object(
    'reservation_code', new_reservation_code,
    'expires_at', reservation_expiry
  );
end;
$function$;

-- Las ventas administrativas normales solo pueden consumir unidades no reservadas.
-- Se conserva la firma de la función existente para no romper futuras llamadas RPC.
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
as $function$
declare
  new_sale_id uuid;
  item record;
  current_stock integer;
  reserved_quantity bigint;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta debe contener al menos un producto';
  end if;

  if exists (
    select 1
      from jsonb_array_elements(p_items) as entry(value)
     where jsonb_typeof(entry.value) is distinct from 'object'
        or jsonb_typeof(entry.value -> 'product_id') is distinct from 'string'
        or nullif(trim(entry.value ->> 'product_id'), '') is null
        or jsonb_typeof(entry.value -> 'quantity') is distinct from 'number'
        or (entry.value ->> 'quantity') !~ '^[1-9][0-9]*$'
  ) then
    raise exception 'Hay productos o cantidades inválidos';
  end if;

  if exists (
    select 1
      from (
        select sum(item_data.quantity)::numeric as total_quantity
          from jsonb_to_recordset(p_items)
            as item_data(product_id text, quantity bigint)
         group by item_data.product_id
      ) totals
     where totals.total_quantity > 2147483647
  ) then
    raise exception 'La cantidad solicitada es demasiado grande';
  end if;

  -- Bloquea todos los productos en el mismo orden para evitar carreras y deadlocks.
  for item in
    select item_data.product_id,
           sum(item_data.quantity)::integer as quantity
      from jsonb_to_recordset(p_items)
        as item_data(product_id text, quantity bigint)
     group by item_data.product_id
     order by item_data.product_id
  loop
    select p.stock
      into current_stock
      from public.products p
     where p.id = item.product_id
       and p.is_published
     for update;

    if not found then
      raise exception 'Producto no encontrado o no publicado: %', item.product_id;
    end if;

    select coalesce(sum(ri.quantity), 0)
      into reserved_quantity
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
     where ri.product_id = item.product_id
       and r.status = 'active'
       and r.expires_at > clock_timestamp();

    if current_stock::bigint - reserved_quantity < item.quantity then
      raise exception 'Stock disponible insuficiente para el producto %', item.product_id;
    end if;
  end loop;

  insert into public.sales(customer_name, whatsapp, notes, confirmed_by)
  values (
    nullif(trim(p_customer_name), ''),
    nullif(trim(p_whatsapp), ''),
    nullif(trim(p_notes), ''),
    (select auth.uid())
  )
  returning id into new_sale_id;

  for item in
    select item_data.product_id,
           sum(item_data.quantity)::integer as quantity
      from jsonb_to_recordset(p_items)
        as item_data(product_id text, quantity bigint)
     group by item_data.product_id
     order by item_data.product_id
  loop
    insert into public.sale_items(
      sale_id, product_id, product_name, quantity, unit_price
    )
    select new_sale_id, p.id, p.name, item.quantity, p.price
      from public.products p
     where p.id = item.product_id
       and p.is_published;

    if not found then
      raise exception 'Producto no encontrado o no publicado: %', item.product_id;
    end if;

    insert into public.inventory_movements(
      product_id, movement_type, quantity, stock_before, stock_after,
      sale_id, created_by
    )
    values (
      item.product_id, 'sale', item.quantity, 0, 0,
      new_sale_id, (select auth.uid())
    );
  end loop;

  return new_sale_id;
end;
$function$;

-- Convierte una reserva activa en venta, descontando stock una sola vez.
create or replace function public.confirm_reservation(
  p_reservation_id uuid,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  reservation_row public.reservations%rowtype;
  new_sale_id uuid;
  item record;
  current_stock integer;
  reserved_quantity bigint;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  select *
    into reservation_row
    from public.reservations
   where id = p_reservation_id
   for update;

  if not found then
    raise exception 'Reserva no encontrada';
  end if;

  if reservation_row.status <> 'active' then
    raise exception 'La reserva ya no está activa';
  end if;

  if reservation_row.expires_at <= clock_timestamp() then
    raise exception 'La reserva ha vencido';
  end if;

  -- Bloquea productos en orden estable y verifica que el stock aún cubra
  -- todas las reservas activas, incluida la que se está convirtiendo.
  for item in
    select ri.product_id, ri.quantity
      from public.reservation_items ri
     where ri.reservation_id = p_reservation_id
     order by ri.product_id
  loop
    select p.stock
      into current_stock
      from public.products p
     where p.id = item.product_id
     for update;

    if not found then
      raise exception 'Producto no encontrado: %', item.product_id;
    end if;

    select coalesce(sum(ri.quantity), 0)
      into reserved_quantity
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
     where ri.product_id = item.product_id
       and r.status = 'active'
       and r.expires_at > clock_timestamp();

    if current_stock::bigint < reserved_quantity then
      raise exception 'El inventario ya no cubre las reservas del producto %', item.product_id;
    end if;
  end loop;

  -- La reserva pudo vencer mientras se esperaban los bloqueos de productos.
  if reservation_row.expires_at <= clock_timestamp() then
    raise exception 'La reserva ha vencido';
  end if;

  insert into public.sales(customer_name, whatsapp, notes, confirmed_by)
  values (
    reservation_row.customer_name,
    reservation_row.whatsapp,
    nullif(trim(p_notes), ''),
    (select auth.uid())
  )
  returning id into new_sale_id;

  -- La reserva deja de comprometer disponibilidad antes de descontar el stock.
  -- Si cualquier operación posterior falla, toda la transacción se revierte.
  update public.reservations
     set status = 'converted',
         converted_sale_id = new_sale_id,
         converted_at = clock_timestamp(),
         updated_at = clock_timestamp()
   where id = p_reservation_id;

  for item in
    select ri.product_id, ri.product_name, ri.quantity, ri.unit_price
      from public.reservation_items ri
     where ri.reservation_id = p_reservation_id
     order by ri.product_id
  loop
    insert into public.sale_items(
      sale_id, product_id, product_name, quantity, unit_price
    )
    values (
      new_sale_id, item.product_id, item.product_name, item.quantity, item.unit_price
    );

    insert into public.inventory_movements(
      product_id, movement_type, quantity, stock_before, stock_after,
      sale_id, created_by
    )
    values (
      item.product_id, 'sale', item.quantity, 0, 0,
      new_sale_id, (select auth.uid())
    );
  end loop;

  return new_sale_id;
end;
$function$;

-- Los ajustes de salida tampoco pueden consumir unidades reservadas.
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
as $function$
declare
  new_movement_id uuid;
  current_stock integer;
  reserved_quantity bigint;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  if p_movement_type is null
     or p_movement_type not in ('purchase', 'adjustment_in', 'adjustment_out') then
    raise exception 'Tipo de movimiento no permitido';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'La cantidad debe ser mayor que cero';
  end if;

  select p.stock
    into current_stock
    from public.products p
   where p.id = p_product_id
   for update;

  if not found then
    raise exception 'Producto no encontrado: %', p_product_id;
  end if;

  if p_movement_type = 'adjustment_out' then
    select coalesce(sum(ri.quantity), 0)
      into reserved_quantity
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
     where ri.product_id = p_product_id
       and r.status = 'active'
       and r.expires_at > clock_timestamp();

    if current_stock::bigint - reserved_quantity < p_quantity then
      raise exception 'El ajuste dejaría sin cobertura unidades reservadas';
    end if;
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
$function$;

-- Cancela una reserva activa. Su disponibilidad se libera inmediatamente.
create or replace function public.cancel_reservation(
  p_reservation_id uuid,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  reservation_row public.reservations%rowtype;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  select *
    into reservation_row
    from public.reservations
   where id = p_reservation_id
   for update;

  if not found then
    raise exception 'Reserva no encontrada';
  end if;

  if reservation_row.status <> 'active' then
    raise exception 'La reserva ya no está activa';
  end if;

  if reservation_row.expires_at <= clock_timestamp() then
    update public.reservations
       set status = 'expired',
           updated_at = clock_timestamp()
     where id = p_reservation_id;
    return;
  end if;

  update public.reservations
     set status = 'cancelled',
         cancelled_by = (select auth.uid()),
         cancelled_at = clock_timestamp(),
         cancellation_reason = nullif(trim(p_reason), ''),
         updated_at = clock_timestamp()
   where id = p_reservation_id;
end;
$function$;

-- Limpieza de estado. La disponibilidad ya excluye vencidas por expires_at,
-- aunque esta tarea todavía no se haya ejecutado.
create or replace function public.expire_reservations()
returns integer
language plpgsql
security definer
set search_path = ''
as $function$
declare
  expired_count integer;
begin
  update public.reservations
     set status = 'expired',
         updated_at = clock_timestamp()
   where status = 'active'
     and expires_at <= clock_timestamp();

  get diagnostics expired_count = row_count;
  return expired_count;
end;
$function$;

-- RPC pública: solo permite crear reservas; nunca consultar ni modificar reservas.
revoke all on function public.create_reservation(jsonb, text, text) from public;
grant execute on function public.create_reservation(jsonb, text, text) to anon, authenticated;

revoke all on function public.confirm_sale(jsonb, text, text, text) from public, anon;
grant execute on function public.confirm_sale(jsonb, text, text, text) to authenticated;

revoke all on function public.confirm_reservation(uuid, text) from public, anon;
grant execute on function public.confirm_reservation(uuid, text) to authenticated;

revoke all on function public.register_inventory_movement(text, text, integer, text) from public, anon;
grant execute on function public.register_inventory_movement(text, text, integer, text) to authenticated;

revoke all on function public.cancel_reservation(uuid, text) from public, anon;
grant execute on function public.cancel_reservation(uuid, text) to authenticated;

revoke all on function public.expire_reservations() from public, anon, authenticated;
grant execute on function public.expire_reservations() to service_role;

commit;
