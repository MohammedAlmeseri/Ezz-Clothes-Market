-- =============================================================
-- IZZ store: database schema for Supabase (Postgres)
--
-- Run once in the Supabase dashboard: SQL Editor -> paste -> Run.
-- Then run seed.sql to load the catalog.
--
-- Rules followed:
--   * lowercase snake_case names
--   * row-level security (RLS) on every table
--   * every foreign key column is indexed
--   * orders and order items are written only by the server
--     (service role), never directly by the browser
-- =============================================================


-- -----------------------------
-- Extensions
-- -----------------------------
-- pgvector stores the OpenAI embeddings used for recommendations and the assistant.
create extension if not exists vector with schema extensions;


-- -----------------------------
-- Shared helpers
-- -----------------------------
-- Keeps updated_at current on every update.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- -----------------------------
-- Profiles and roles
-- -----------------------------
-- One row per signed-up user. role = 'owner' unlocks the dashboard.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  locale text not null default 'ar' check (locale in ('ar', 'en', 'tr')),
  role text not null default 'customer' check (role in ('customer', 'owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Creates the profile automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, locale)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    coalesce(nullif(new.raw_user_meta_data ->> 'locale', ''), 'ar')
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- True when the signed-in user is the shop owner. Security definer so
-- policies can call it without recursing into the profiles policies.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  );
$$;


-- -----------------------------
-- Catalog: products, colour variants, sizes
-- -----------------------------
-- A product is one model (for example "Oversize hoodie").
-- Names and descriptions are stored per language: {"ar": ..., "en": ..., "tr": ...}.
create table public.products (
  id bigint generated always as identity primary key,
  slug text not null unique,
  category text not null
    check (category in ('hoodie', 'sweatshirt', 'pants', 'tshirt', 'polo', 'jacket')),
  name jsonb not null,
  description jsonb not null default '{}'::jsonb,
  -- Bundle offer this product counts towards (see src/lib/pricing.ts).
  offer text check (offer in ('three_for_1000', 'four_for_1000')),
  status text not null default 'active' check (status in ('active', 'coming_soon', 'hidden')),
  sort integer not null default 0,
  -- OpenAI embedding of the product text; embedding_source is the text that
  -- was embedded, so the embed script only re-embeds changed products.
  embedding extensions.vector(1536),
  embedding_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create index products_status_sort_idx on public.products (status, sort);
create index products_embedding_idx on public.products
  using hnsw (embedding extensions.vector_cosine_ops);

-- A variant is one colour of a product, with its own price and photos.
create table public.product_variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products (id) on delete cascade,
  sku text not null unique,
  color jsonb not null,
  color_hex text not null default '#888888',
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  images text[] not null default '{}',
  status text not null default 'active' check (status in ('active', 'coming_soon', 'hidden')),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger product_variants_touch before update on public.product_variants
  for each row execute function public.touch_updated_at();

create index product_variants_product_id_idx on public.product_variants (product_id);

-- Stock per size. stock = null means "not counted, available";
-- 0 means sold out; a number is counted down when orders are paid.
create table public.variant_sizes (
  variant_id bigint not null references public.product_variants (id) on delete cascade,
  size text not null check (size in ('S', 'M', 'L', 'XL', 'XXL')),
  stock integer check (stock is null or stock >= 0),
  primary key (variant_id, size)
);


-- -----------------------------
-- Customer data: addresses, favourites, cart
-- -----------------------------
create table public.addresses (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null,
  phone text not null,
  city text not null,
  district text not null,
  line1 text not null,
  line2 text,
  postal_code text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index addresses_user_id_idx on public.addresses (user_id);

create table public.favourites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index favourites_product_id_idx on public.favourites (product_id);

create table public.cart_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  variant_id bigint not null references public.product_variants (id) on delete cascade,
  size text not null check (size in ('S', 'M', 'L', 'XL', 'XXL')),
  quantity integer not null default 1 check (quantity between 1 and 20),
  created_at timestamptz not null default now(),
  unique (user_id, variant_id, size)
);

create index cart_items_variant_id_idx on public.cart_items (variant_id);


-- -----------------------------
-- Orders
-- -----------------------------
-- Orders keep a snapshot of contact, address and item names, so they stay
-- correct after products change. user_id becomes null if the customer
-- deletes their account; the order itself is kept as the law requires.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  user_id uuid references public.profiles (id) on delete set null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'paid', 'preparing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal numeric(10, 2) not null,
  discount numeric(10, 2) not null default 0,
  shipping numeric(10, 2) not null default 0,
  total numeric(10, 2) not null,
  currency text not null default 'TRY',
  contact jsonb not null,
  shipping_address jsonb not null,
  locale text not null default 'ar',
  payment_provider text,
  payment_reference text,
  owner_note text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

create index orders_user_id_idx on public.orders (user_id);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_created_at_idx on public.orders (created_at desc);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id bigint references public.products (id) on delete set null,
  variant_id bigint references public.product_variants (id) on delete set null,
  product_name jsonb not null,
  color_name jsonb not null,
  image text,
  size text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null,
  line_total numeric(10, 2) not null
);

create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);
create index order_items_variant_id_idx on public.order_items (variant_id);

-- Audit log: every status change and note made from the dashboard.
create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('created', 'paid', 'status_change', 'note')),
  from_status text,
  to_status text,
  note text,
  created_at timestamptz not null default now()
);

create index order_events_order_id_idx on public.order_events (order_id);
create index order_events_actor_id_idx on public.order_events (actor_id);

-- Audit log for catalog edits (price, stock, status) made from the dashboard.
create table public.catalog_events (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  product_id bigint references public.products (id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index catalog_events_actor_id_idx on public.catalog_events (actor_id);
create index catalog_events_product_id_idx on public.catalog_events (product_id);


-- -----------------------------
-- Recommendation signals
-- -----------------------------
-- One row each time a signed-in user opens a product. Only signed-in users
-- are tracked; the rows are deleted with the account.
create table public.product_views (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id bigint not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index product_views_user_created_idx on public.product_views (user_id, created_at desc);
create index product_views_product_id_idx on public.product_views (product_id);


-- -----------------------------
-- Row-level security
-- -----------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.variant_sizes enable row level security;
alter table public.addresses enable row level security;
alter table public.favourites enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.catalog_events enable row level security;
alter table public.product_views enable row level security;

-- Profiles: read and edit your own; the owner reads all. The role column
-- can't be changed from the browser (see the grants below).
create policy profiles_select on public.profiles for select to authenticated
  using ((select auth.uid()) = id or (select public.is_owner()));
create policy profiles_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke update on public.profiles from authenticated;
grant update (full_name, phone, locale) on public.profiles to authenticated;

-- Catalog: everyone reads what isn't hidden; only the owner writes.
create policy products_select on public.products for select to anon, authenticated
  using (status <> 'hidden' or (select public.is_owner()));
create policy products_owner_write on public.products for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy variants_select on public.product_variants for select to anon, authenticated
  using (status <> 'hidden' or (select public.is_owner()));
create policy variants_owner_write on public.product_variants for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy sizes_select on public.variant_sizes for select to anon, authenticated
  using (true);
create policy sizes_owner_write on public.variant_sizes for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- Own rows only.
create policy addresses_own on public.addresses for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy favourites_own on public.favourites for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy cart_own on public.cart_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy views_insert_own on public.product_views for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy views_select_own on public.product_views for select to authenticated
  using ((select auth.uid()) = user_id);

-- Orders: customers read their own, the owner reads all and updates status
-- and notes. Nobody inserts from the browser; the server does it.
create policy orders_select on public.orders for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_owner()));
create policy orders_owner_update on public.orders for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

create policy order_items_select on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_owner()))
  ));

create policy order_events_owner on public.order_events for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
create policy catalog_events_owner on public.catalog_events for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));


-- -----------------------------
-- Search and recommendations (pgvector)
-- -----------------------------
-- Products closest to a query embedding, optionally filtered. Runs with
-- the caller's rights, so hidden products stay hidden.
create or replace function public.match_products(
  query_embedding extensions.vector(1536),
  match_count integer default 8,
  filter_category text default null,
  max_price numeric default null
)
returns table (product_id bigint, similarity double precision)
language sql
stable
set search_path = ''
as $$
  select p.id, 1 - (p.embedding operator(extensions.<=>) query_embedding) as similarity
  from public.products p
  where p.embedding is not null
    and p.status = 'active'
    and (filter_category is null or p.category = filter_category)
    and (max_price is null or exists (
      select 1 from public.product_variants v
      where v.product_id = p.id and v.status = 'active' and v.price <= max_price
    ))
  order by p.embedding operator(extensions.<=>) query_embedding
  limit least(match_count, 24);
$$;

-- "For you": the average of the last 10 products this user opened is their
-- taste; return the closest active products they haven't opened yet.
create or replace function public.recommend_for_me(match_count integer default 8)
returns table (product_id bigint, similarity double precision)
language sql
stable
set search_path = ''
as $$
  with recent as (
    select distinct on (v.product_id) v.product_id, v.created_at
    from public.product_views v
    where v.user_id = (select auth.uid())
    order by v.product_id, v.created_at desc
  ),
  last_ten as (
    select product_id from recent order by created_at desc limit 10
  ),
  taste as (
    select extensions.avg(p.embedding) as embedding
    from public.products p
    where p.id in (select product_id from last_ten) and p.embedding is not null
  )
  select p.id, 1 - (p.embedding operator(extensions.<=>) t.embedding) as similarity
  from public.products p, taste t
  where t.embedding is not null
    and p.embedding is not null
    and p.status = 'active'
    and p.id not in (select product_id from recent)
  order by p.embedding operator(extensions.<=>) t.embedding
  limit least(match_count, 24);
$$;

-- "Similar pieces" on a product page: nearest neighbours of that product.
create or replace function public.similar_products(p_product_id bigint, match_count integer default 4)
returns table (product_id bigint, similarity double precision)
language sql
stable
set search_path = ''
as $$
  select p.id, 1 - (p.embedding operator(extensions.<=>) src.embedding) as similarity
  from public.products p, public.products src
  where src.id = p_product_id
    and src.embedding is not null
    and p.embedding is not null
    and p.id <> src.id
    and p.status = 'active'
  order by p.embedding operator(extensions.<=>) src.embedding
  limit least(match_count, 12);
$$;

-- Best sellers for visitors and new users: product ids only, no personal
-- data, so it can safely read all paid orders.
create or replace function public.best_sellers(match_count integer default 8)
returns table (product_id bigint, units bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select i.product_id, sum(i.quantity)::bigint as units
  from public.order_items i
  join public.orders o on o.id = i.order_id
  join public.products p on p.id = i.product_id
  where o.status in ('paid', 'preparing', 'shipped', 'delivered')
    and p.status = 'active'
  group by i.product_id
  order by units desc
  limit least(match_count, 24);
$$;


-- -----------------------------
-- Payment completion
-- -----------------------------
-- Marks an order paid and counts stock down, in one transaction. Called
-- only by the server with the service role after the payment provider
-- confirms the payment.
create or replace function public.mark_order_paid(p_order_id uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  short_lines integer;
begin
  update public.orders
     set status = 'paid', paid_at = now(), payment_reference = p_reference
   where id = p_order_id and status = 'pending_payment';
  if not found then
    return; -- already paid or cancelled: nothing to do, safe to call twice
  end if;

  -- Lock this order's size rows until the transaction ends.
  perform 1
    from public.variant_sizes s
    join public.order_items i on i.variant_id = s.variant_id and i.size = s.size
   where i.order_id = p_order_id
     for update of s;

  select count(*) into short_lines
    from public.order_items i
    join public.variant_sizes s on s.variant_id = i.variant_id and s.size = i.size
   where i.order_id = p_order_id and s.stock is not null and s.stock < i.quantity;

  update public.variant_sizes s
     set stock = greatest(s.stock - i.quantity, 0)
    from public.order_items i
   where i.order_id = p_order_id
     and s.variant_id = i.variant_id
     and s.size = i.size
     and s.stock is not null;

  insert into public.order_events (order_id, kind, from_status, to_status)
  values (p_order_id, 'paid', 'pending_payment', 'paid');

  if short_lines > 0 then
    insert into public.order_events (order_id, kind, note)
    values (p_order_id, 'note', 'Oversold: stock was lower than this order when it was paid. Check before shipping.');
  end if;
end;
$$;

revoke execute on function public.mark_order_paid(uuid, text) from public, anon, authenticated;


-- -----------------------------
-- Dashboard figures
-- -----------------------------
-- Revenue, orders and units per month for paid orders. Runs with the
-- caller's rights: the owner sees the whole shop, anyone else only their own.
create or replace function public.sales_by_month(months integer default 12)
returns table (month date, revenue numeric, orders bigint, units bigint)
language sql
stable
set search_path = ''
as $$
  -- Months follow the shop's clock (Turkey), not the server's UTC clock.
  select date_trunc('month', o.created_at at time zone 'Europe/Istanbul')::date as month,
         sum(o.total) as revenue,
         count(*) as orders,
         coalesce(sum((select sum(i.quantity) from public.order_items i where i.order_id = o.id)), 0)::bigint as units
  from public.orders o
  where o.status in ('paid', 'preparing', 'shipped', 'delivered')
    and o.created_at at time zone 'Europe/Istanbul'
        >= date_trunc('month', now() at time zone 'Europe/Istanbul') - make_interval(months => months - 1)
  group by 1
  order by 1;
$$;


-- -----------------------------
-- Storage: product photos uploaded from the dashboard
-- -----------------------------
-- Images only, 5 MB at most (checked by Storage, not just the browser).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy product_images_owner_write on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_owner()));
create policy product_images_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_owner()));
create policy product_images_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_owner()));
