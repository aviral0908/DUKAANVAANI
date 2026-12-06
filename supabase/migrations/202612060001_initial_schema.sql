-- =====================================================================
-- DukaanVaani Production Database Schema & Row Level Security (RLS)
-- =====================================================================
-- Security guarantees:
-- 1. Every table has RLS enabled and enforced via auth.uid().
-- 2. Strictly one owner per shop (enforced via partial unique index).
-- 3. Staff-ready schema supporting owner, manager, and cashier roles.
-- 4. Server-side failed login rate-limit / lockout tracking via RPC.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. User Profiles
-- ---------------------------------------------------------------------
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  preferred_language text not null default 'en',
  auto_detect_voice boolean not null default true,
  tts_enabled boolean not null default true,
  voice_language_override text,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "Users read own profile" on public.user_profiles;
create policy "Users read own profile"
  on public.user_profiles for select
  using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.user_profiles;
create policy "Users insert own profile"
  on public.user_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.user_profiles;
create policy "Users update own profile"
  on public.user_profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users delete own profile" on public.user_profiles;
create policy "Users delete own profile"
  on public.user_profiles for delete
  using (auth.uid() = id);

-- ---------------------------------------------------------------------
-- 2. Shops & Staff Roles (one owner per shop, extensible to manager/cashier)
-- ---------------------------------------------------------------------
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  business_type text not null default 'kirana',
  low_stock_threshold numeric(12,2) not null default 5 check (low_stock_threshold >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'cashier')),
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

-- Enforce strictly one owner per shop
create unique index if not exists one_owner_per_shop_idx
  on public.shop_members(shop_id)
  where role = 'owner';

alter table public.shops enable row level security;
alter table public.shop_members enable row level security;

-- Helper membership/role functions (SECURITY DEFINER to avoid recursive RLS)
create or replace function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.owner_id = auth.uid()
  ) or exists (
    select 1
    from public.shop_members sm
    where sm.shop_id = p_shop_id
      and sm.user_id = auth.uid()
  );
$$;

create or replace function public.has_shop_role(p_shop_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    'owner' = any(p_roles)
    and exists (
      select 1
      from public.shops s
      where s.id = p_shop_id
        and s.owner_id = auth.uid()
    )
  ) or exists (
    select 1
    from public.shop_members sm
    where sm.shop_id = p_shop_id
      and sm.user_id = auth.uid()
      and sm.role = any(p_roles)
  );
$$;

drop policy if exists "Members read shop" on public.shops;
create policy "Members read shop"
  on public.shops for select
  using (auth.uid() = owner_id or public.is_shop_member(id));

drop policy if exists "Owner creates shop" on public.shops;
create policy "Owner creates shop"
  on public.shops for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Owner or manager updates shop" on public.shops;
create policy "Owner or manager updates shop"
  on public.shops for update
  using (auth.uid() = owner_id or public.has_shop_role(id, array['owner', 'manager']))
  with check (auth.uid() = owner_id or public.has_shop_role(id, array['owner', 'manager']));

drop policy if exists "Owner deletes shop" on public.shops;
create policy "Owner deletes shop"
  on public.shops for delete
  using (auth.uid() = owner_id);

drop policy if exists "Members read own membership" on public.shop_members;
create policy "Members read own membership"
  on public.shop_members for select
  using (
    user_id = auth.uid()
    or public.has_shop_role(shop_id, array['owner', 'manager'])
  );

drop policy if exists "Owner manages staff memberships" on public.shop_members;
create policy "Owner manages staff memberships"
  on public.shop_members for insert
  with check (
    (
      user_id = auth.uid()
      and role = 'owner'
      and exists (
        select 1 from public.shops s
        where s.id = shop_id and s.owner_id = auth.uid()
      )
    )
    or (
      role in ('manager', 'cashier')
      and public.has_shop_role(shop_id, array['owner'])
    )
  );

drop policy if exists "Owner updates staff roles" on public.shop_members;
create policy "Owner updates staff roles"
  on public.shop_members for update
  using (public.has_shop_role(shop_id, array['owner']))
  with check (role in ('manager', 'cashier') and public.has_shop_role(shop_id, array['owner']));

drop policy if exists "Owner removes staff" on public.shop_members;
create policy "Owner removes staff"
  on public.shop_members for delete
  using (public.has_shop_role(shop_id, array['owner']));

-- ---------------------------------------------------------------------
-- 3. Products (Inventory)
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  aliases text[] not null default '{}',
  unit text not null default 'pcs',
  price numeric(12,2) not null default 0 check (price >= 0),
  stock numeric(12,2) not null default 0,
  low_stock_threshold numeric(12,2),
  category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_shop_idx on public.products(shop_id);
alter table public.products enable row level security;

drop policy if exists "Shop members read products" on public.products;
create policy "Shop members read products"
  on public.products for select
  using (public.is_shop_member(shop_id));

drop policy if exists "Shop staff insert products" on public.products;
create policy "Shop staff insert products"
  on public.products for insert
  with check (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']));

drop policy if exists "Shop staff update products" on public.products;
create policy "Shop staff update products"
  on public.products for update
  using (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']))
  with check (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']));

drop policy if exists "Owner or manager deletes products" on public.products;
create policy "Owner or manager deletes products"
  on public.products for delete
  using (public.has_shop_role(shop_id, array['owner', 'manager']));

-- ---------------------------------------------------------------------
-- 4. Customers (Udhar Khata)
-- ---------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  aliases text[] not null default '{}',
  phone text,
  balance numeric(12,2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_shop_idx on public.customers(shop_id);
alter table public.customers enable row level security;

drop policy if exists "Shop members read customers" on public.customers;
create policy "Shop members read customers"
  on public.customers for select
  using (public.is_shop_member(shop_id));

drop policy if exists "Shop staff insert customers" on public.customers;
create policy "Shop staff insert customers"
  on public.customers for insert
  with check (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']));

drop policy if exists "Shop staff update customers" on public.customers;
create policy "Shop staff update customers"
  on public.customers for update
  using (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']))
  with check (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']));

drop policy if exists "Owner or manager deletes customers" on public.customers;
create policy "Owner or manager deletes customers"
  on public.customers for delete
  using (public.has_shop_role(shop_id, array['owner', 'manager']));

-- ---------------------------------------------------------------------
-- 5. Transactions & Line Items
-- ---------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('sale', 'khata', 'payment', 'stock_in')),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text,
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  payment_method text check (payment_method in ('cash', 'upi', 'card', 'credit')),
  transcript text,
  detected_language text,
  parsed_intent jsonb,
  ai_reply text,
  created_at timestamptz not null default now()
);

create index if not exists transactions_shop_created_idx
  on public.transactions(shop_id, created_at desc);

alter table public.transactions enable row level security;

drop policy if exists "Shop members read transactions" on public.transactions;
create policy "Shop members read transactions"
  on public.transactions for select
  using (public.is_shop_member(shop_id));

drop policy if exists "Shop staff insert transactions" on public.transactions;
create policy "Shop staff insert transactions"
  on public.transactions for insert
  with check (
    created_by = auth.uid()
    and public.has_shop_role(shop_id, array['owner', 'manager', 'cashier'])
  );

drop policy if exists "Owner or manager updates transactions" on public.transactions;
create policy "Owner or manager updates transactions"
  on public.transactions for update
  using (public.has_shop_role(shop_id, array['owner', 'manager']))
  with check (public.has_shop_role(shop_id, array['owner', 'manager']));

drop policy if exists "Owner or manager deletes transactions" on public.transactions;
create policy "Owner or manager deletes transactions"
  on public.transactions for delete
  using (public.has_shop_role(shop_id, array['owner', 'manager']));

create table if not exists public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity numeric(12,2) not null check (quantity >= 0),
  unit text not null default 'pcs',
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  line_total numeric(12,2) not null default 0 check (line_total >= 0)
);

create index if not exists tx_items_tx_idx on public.transaction_items(transaction_id);
alter table public.transaction_items enable row level security;

drop policy if exists "Shop members read tx items" on public.transaction_items;
create policy "Shop members read tx items"
  on public.transaction_items for select
  using (public.is_shop_member(shop_id));

drop policy if exists "Shop staff insert tx items" on public.transaction_items;
create policy "Shop staff insert tx items"
  on public.transaction_items for insert
  with check (public.has_shop_role(shop_id, array['owner', 'manager', 'cashier']));

drop policy if exists "Owner or manager updates tx items" on public.transaction_items;
create policy "Owner or manager updates tx items"
  on public.transaction_items for update
  using (public.has_shop_role(shop_id, array['owner', 'manager']))
  with check (public.has_shop_role(shop_id, array['owner', 'manager']));

drop policy if exists "Owner or manager deletes tx items" on public.transaction_items;
create policy "Owner or manager deletes tx items"
  on public.transaction_items for delete
  using (public.has_shop_role(shop_id, array['owner', 'manager']));

-- ---------------------------------------------------------------------
-- 6. Atomic Onboarding RPC (Shop + Owner Membership + Profile)
-- ---------------------------------------------------------------------
create or replace function public.create_shop_with_owner(
  p_name text,
  p_business_type text,
  p_language text,
  p_low_stock_threshold numeric
)
returns public.shops
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_shop public.shops;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  insert into public.user_profiles (id, preferred_language)
  values (v_uid, coalesce(nullif(trim(p_language), ''), 'en'))
  on conflict (id) do update
    set preferred_language = excluded.preferred_language,
        updated_at = now();

  insert into public.shops (owner_id, name, business_type, low_stock_threshold)
  values (
    v_uid,
    trim(p_name),
    coalesce(nullif(trim(p_business_type), ''), 'kirana'),
    greatest(coalesce(p_low_stock_threshold, 5), 0)
  )
  on conflict (owner_id) do update
    set name = excluded.name,
        business_type = excluded.business_type,
        low_stock_threshold = excluded.low_stock_threshold,
        updated_at = now()
  returning * into v_shop;

  insert into public.shop_members (shop_id, user_id, role)
  values (v_shop.id, v_uid, 'owner')
  on conflict (shop_id, user_id) do nothing;

  return v_shop;
end;
$$;

grant execute on function public.create_shop_with_owner(text, text, text, numeric) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Server-Side Login Rate Limiting & Lockout (RLS locked down)
-- ---------------------------------------------------------------------
create table if not exists public.auth_rate_limits (
  identifier_hash text primary key,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.auth_rate_limits enable row level security;
-- No client policies: direct table reads/writes are blocked; accessed only via RPCs below.

create or replace function public.check_login_lockout(p_identifier text)
returns table (is_locked boolean, retry_after_seconds integer, failed_attempts integer)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text := encode(digest(lower(trim(coalesce(p_identifier, ''))), 'sha256'), 'hex');
  v_row public.auth_rate_limits;
  v_remaining integer := 0;
begin
  select * into v_row from public.auth_rate_limits where identifier_hash = v_hash;
  if not found then
    return query select false, 0, 0;
    return;
  end if;

  if v_row.locked_until is not null and v_row.locked_until > now() then
    v_remaining := ceil(extract(epoch from (v_row.locked_until - now())))::integer;
    return query select true, greatest(v_remaining, 1), v_row.failed_attempts;
    return;
  end if;

  return query select false, 0, v_row.failed_attempts;
end;
$$;

create or replace function public.record_login_attempt(p_identifier text, p_success boolean)
returns table (is_locked boolean, retry_after_seconds integer, failed_attempts integer)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text := encode(digest(lower(trim(coalesce(p_identifier, ''))), 'sha256'), 'hex');
  v_attempts integer := 0;
  v_locked_until timestamptz := null;
  v_lock_seconds integer := 0;
begin
  if p_success then
    delete from public.auth_rate_limits where identifier_hash = v_hash;
    return query select false, 0, 0;
    return;
  end if;

  insert into public.auth_rate_limits (identifier_hash, failed_attempts, updated_at)
  values (v_hash, 1, now())
  on conflict (identifier_hash) do update
    set failed_attempts = public.auth_rate_limits.failed_attempts + 1,
        updated_at = now()
  returning public.auth_rate_limits.failed_attempts into v_attempts;

  if v_attempts >= 5 then
    -- Progressive lockout: 60s at 5 attempts, 180s at 8+, 300s at 10+
    v_lock_seconds := case
      when v_attempts >= 10 then 300
      when v_attempts >= 8 then 180
      else 60
    end;
    v_locked_until := now() + make_interval(secs => v_lock_seconds);
    update public.auth_rate_limits
      set locked_until = v_locked_until
      where identifier_hash = v_hash;
    return query select true, v_lock_seconds, v_attempts;
    return;
  end if;

  return query select false, 0, v_attempts;
end;
$$;

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_profiles_updated on public.user_profiles;
create trigger trg_user_profiles_updated
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_shops_updated on public.shops;
create trigger trg_shops_updated
  before update on public.shops
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated on public.customers;
create trigger trg_customers_updated
  before update on public.customers
  for each row execute function public.set_updated_at();

grant execute on function public.is_shop_member(uuid) to authenticated;
grant execute on function public.has_shop_role(uuid, text[]) to authenticated;
grant execute on function public.check_login_lockout(text) to anon, authenticated;
grant execute on function public.record_login_attempt(text, boolean) to anon, authenticated;

-- Table-level grants for PostgREST (Row Level Security enforces auth.uid() per-row access)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.shops to authenticated;
grant select, insert, update, delete on public.shop_members to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.transaction_items to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.auth_rate_limits from anon, authenticated;

-- Backfill owner membership for any shop created before shop_members existed
insert into public.shop_members (shop_id, user_id, role)
select id, owner_id, 'owner' from public.shops
on conflict (shop_id, user_id) do nothing;

select pg_notify('pgrst', 'reload schema');
