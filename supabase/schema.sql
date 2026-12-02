-- Amplifiers & Meters CMS — run in Supabase SQL Editor (once).
-- Then create a Storage bucket named `product-images` (public).

-- Categories
create table if not exists public.categories (
  id text primary key,
  name text not null,
  sort_order integer not null default 0
);

-- Products
create table if not exists public.products (
  id text primary key,
  name text not null,
  category_id text not null references public.categories (id) on delete restrict,
  day_rate numeric not null default 0,
  quantity integer not null default 1,
  image_url text not null default '',
  active boolean not null default true,
  notes text,
  updated_at timestamptz not null default now()
);

create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_active_idx on public.products (active);

-- Orders & quotes
create table if not exists public.orders (
  id text primary key,
  type text not null check (type in ('order', 'quote')),
  status text not null check (status in ('pending', 'paid', 'cancelled', 'quote')),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  start_date date,
  end_date date,
  shoot_dates text,
  location text,
  shoot_notes text,
  pickup_or_delivery text,
  budget_note text,
  items jsonb not null default '[]'::jsonb,
  total_ngn numeric not null default 0,
  policy_accepted boolean not null default false,
  created_at timestamptz not null default now(),
  email_sent boolean,
  vitalswap_session_id text
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- Service role (used by the app server) bypasses RLS.
-- Enable RLS so anon/authenticated clients cannot mutate directly.
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Public read for catalog.
create policy "Public read categories"
  on public.categories for select
  to anon, authenticated
  using (true);

create policy "Public read active products"
  on public.products for select
  to anon, authenticated
  using (active = true);

-- Site settings (pricing rules, etc.)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
