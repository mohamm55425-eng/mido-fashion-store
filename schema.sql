-- ============================================================================
-- Mido Wear (ميدو للملابس) — Complete Supabase PostgreSQL Schema (Stage 1)
-- Idempotent: Safe to run on a fresh Supabase project AND safe to re-run
-- without wiping existing data or raising errors.
-- ============================================================================

-- 1. Extensions
create extension if not exists pgcrypto;
-- Ensure pgcrypto functions resolve cleanly whether installed in public or extensions
set search_path = public, extensions;

-- 2. Sequences (auto-generated codes: MW-P0001, MW-V00001, MW-O0001)
create sequence if not exists public.seq_product_code start 1 increment 1 minvalue 1;
create sequence if not exists public.seq_variant_sku start 1 increment 1 minvalue 1;
create sequence if not exists public.seq_order_number start 1 increment 1 minvalue 1;

-- ============================================================================
-- 3. Tables (17 Core Tables)
-- ============================================================================

-- 3.1 Store Settings (singleton row id = 1)
create table if not exists public.store_settings (
  id smallint primary key default 1 check (id = 1),
  store_name text not null default 'ميدو للملابس - Mido Wear',
  store_tagline text not null default 'ستايل شبابي عصري يليق بيك',
  store_description text not null default 'متجر ميدو للملابس — أحدث صيحات الأزياء الشبابية بجودة عالية وأسعار منافسة وشحن لجميع محافظات مصر.',
  logo_url text not null default '/assets/aistudio/________________78d26e13.jpeg',
  footer_text text not null default 'جميع الحقوق محفوظة © متجر ميدو للملابس - Mido Wear',
  banner_slides jsonb not null default '[]'::jsonb,
  theme_colors jsonb not null default '{"primary":"#14162B","accent":"#FF5A4E","offer":"#FFC83D","background":"#F7F5F2","surface":"#FFFFFF","text":"#14162B"}'::jsonb,
  whatsapp_number text not null default '201283460724',
  social_links jsonb not null default '{"facebook":"","instagram":"","tiktok":"","whatsapp":"201283460724"}'::jsonb,
  shipping_enabled boolean not null default true,
  free_shipping_threshold numeric(12,2) default 1500,
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  meta_pixel_id text not null default '',
  tiktok_pixel_id text not null default '',
  size_guide jsonb not null default '{}'::jsonb,
  return_policy text not null default '',
  qr_url text not null default '',
  catalog_version bigint not null default 1,
  updated_at timestamptz not null default now()
);

-- 3.2 Admin Credentials (private — never readable from browser)
create table if not exists public.admin_credentials (
  id smallint primary key default 1 check (id = 1),
  password_hash text not null,
  is_default_password boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  password_changed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 3.3 Staff Accounts (private — never readable from browser)
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  full_name text not null,
  phone text not null default '',
  password_hash text not null,
  permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.4 Admin & Staff Sessions (private — stores SHA-256 hash of session token)
create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  actor_type text not null check (actor_type in ('admin', 'staff')),
  staff_id uuid references public.staff(id) on delete cascade,
  actor_name text not null,
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now()
);

-- 3.5 Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  image_url text not null default '',
  thumb_url text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.6 Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text not null default '',
  price_before numeric(12,2) check (price_before is null or price_before >= 0),
  price_after numeric(12,2) not null check (price_after >= 0),
  images jsonb not null default '[]'::jsonb,
  image_thumbs jsonb not null default '[]'::jsonb,
  primary_image_url text not null default '',
  primary_thumb_url text not null default '',
  is_trending boolean not null default false,
  is_new boolean not null default false,
  is_recommended boolean not null default false,
  is_visible boolean not null default true,
  complete_look_ids uuid[] not null default '{}'::uuid[],
  avg_rating numeric(3,2) not null default 0,
  review_count integer not null default 0,
  total_stock integer not null default 0,
  available_sizes text[] not null default '{}'::text[],
  available_colors text[] not null default '{}'::text[],
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.7 Product Variants (size + color + stock)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique,
  size text not null,
  color text not null,
  color_hex text not null default '',
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.8 Product Costs (private — never readable from browser)
create table if not exists public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  cost_price numeric(12,2) not null default 0 check (cost_price >= 0),
  updated_at timestamptz not null default now()
);

-- 3.9 Governorates & Shipping Fees
create table if not exists public.governorates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.10 Payment Methods
create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  account_number text not null default '',
  instructions text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 3.11 Discount Codes (private — never readable directly from browser)
create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_percent numeric(5,2) not null check (discount_percent > 0 and discount_percent <= 100),
  description text not null default '',
  is_active boolean not null default true,
  is_visible boolean not null default false,
  min_order_amount numeric(12,2) not null default 0 check (min_order_amount >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.12 Promo Cards
create table if not exists public.promo_cards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  badge_text text not null default '',
  image_url text not null default '',
  thumb_url text not null default '',
  target_type text not null default 'category' check (target_type in ('product', 'category', 'custom')),
  target_id uuid,
  target_ids uuid[] not null default '{}'::uuid[],
  cta_text text not null default 'تسوق الآن',
  bg_color text not null default '#14162B',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.13 Orders (private — never readable directly from browser)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  idempotency_key text not null unique,
  customer_name text not null,
  customer_phone text not null,
  governorate_id uuid references public.governorates(id) on delete set null,
  governorate_name text not null,
  address text not null,
  notes text not null default '',
  payment_method_code text not null,
  payment_method_name text not null,
  payment_instructions_snapshot text not null default '',
  discount_code text,
  discount_percent numeric(5,2) not null default 0,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(12,2) not null default 0 check (discount_amount >= 0),
  shipping_fee numeric(12,2) not null default 0 check (shipping_fee >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  total_cost numeric(12,2) not null default 0 check (total_cost >= 0),
  status text not null default 'new' check (status in ('new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  stock_restored boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.14 Order Items (private — snapshots preserve history even if products deleted)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_code text not null default '',
  product_name text not null,
  variant_sku text not null default '',
  size text not null default '',
  color text not null default '',
  image_url text not null default '',
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_cost numeric(12,2) not null default 0 check (unit_cost >= 0),
  line_total numeric(12,2) not null default 0 check (line_total >= 0),
  line_cost numeric(12,2) not null default 0 check (line_cost >= 0),
  created_at timestamptz not null default now()
);

-- 3.15 Reviews (real verified orders only; private phone stays hidden via RPC)
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  order_number text not null,
  customer_name text not null,
  customer_phone text not null,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '',
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.16 Notifications (private)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'info' check (type in ('new_order', 'low_stock', 'new_review', 'order_cancelled', 'system')),
  title text not null,
  message text not null default '',
  ref_id text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3.17 Activity Log (private)
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_type text not null check (actor_type in ('admin', 'staff', 'system')),
  staff_id uuid references public.staff(id) on delete set null,
  actor_name text not null,
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Safe column checks for idempotent re-runs on existing DBs
alter table public.products add column if not exists is_recommended boolean not null default false;
alter table public.products add column if not exists primary_image_url text not null default '';
alter table public.products add column if not exists primary_thumb_url text not null default '';
alter table public.promo_cards add column if not exists target_ids uuid[] not null default '{}'::uuid[];
alter table public.orders add column if not exists stock_restored boolean not null default false;
alter table public.orders add column if not exists payment_instructions_snapshot text not null default '';

-- ============================================================================
-- 4. Indexes (Free-tier performance & uniqueness)
-- ============================================================================
create unique index if not exists idx_product_variants_unique_combo
  on public.product_variants (product_id, lower(btrim(size)), lower(btrim(color)));

create unique index if not exists idx_reviews_unique_product_order
  on public.reviews (product_id, order_id)
  where order_id is not null;

create index if not exists idx_categories_active_sort on public.categories (is_active, sort_order, created_at);
create index if not exists idx_products_visible_category on public.products (is_visible, category_id, sort_order, created_at desc);
create index if not exists idx_products_visible_price on public.products (is_visible, price_after);
create index if not exists idx_products_visible_trending on public.products (is_visible, is_trending) where is_trending = true;
create index if not exists idx_products_visible_new on public.products (is_visible, is_new) where is_new = true;
create index if not exists idx_products_visible_recommended on public.products (is_visible, is_recommended) where is_recommended = true;
create index if not exists idx_products_sizes_gin on public.products using gin (available_sizes);
create index if not exists idx_products_colors_gin on public.products using gin (available_colors);
create index if not exists idx_products_name_lower on public.products (lower(name));

create index if not exists idx_variants_product_active on public.product_variants (product_id, is_active);
create index if not exists idx_variants_low_stock on public.product_variants (stock) where is_active = true;

create index if not exists idx_orders_created_desc on public.orders (created_at desc);
create index if not exists idx_orders_status_created on public.orders (status, created_at desc);
create index if not exists idx_orders_lookup on public.orders (upper(btrim(order_number)), customer_phone);
create index if not exists idx_order_items_order on public.order_items (order_id);
create index if not exists idx_order_items_product on public.order_items (product_id);

create index if not exists idx_reviews_product_approved on public.reviews (product_id, is_approved, created_at desc);
create index if not exists idx_reviews_approved_created on public.reviews (is_approved, created_at desc);

create index if not exists idx_sessions_expires on public.admin_sessions (expires_at);
create index if not exists idx_notifications_created on public.notifications (created_at desc);
create index if not exists idx_notifications_unread on public.notifications (is_read) where is_read = false;
create index if not exists idx_activity_log_created on public.activity_log (created_at desc);
create index if not exists idx_activity_log_staff on public.activity_log (staff_id, created_at desc);
create index if not exists idx_promo_cards_active_sort on public.promo_cards (is_active, sort_order);
create index if not exists idx_governorates_active_sort on public.governorates (is_active, sort_order);

-- ============================================================================
-- 5. Internal Helper Functions (Revoked from public/anon/authenticated)
-- ============================================================================

create or replace function public._normalize_egyptian_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_digits text;
begin
  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  -- Convert +20 / 0020 / 20 prefix to local 01...
  if v_digits ~ '^00201[0125][0-9]{8}$' then
    v_digits := '0' || substr(v_digits, 5);
  elsif v_digits ~ '^201[0125][0-9]{8}$' then
    v_digits := '0' || substr(v_digits, 3);
  elsif v_digits ~ '^1[0125][0-9]{8}$' then
    v_digits := '0' || v_digits;
  end if;

  if v_digits !~ '^01[0125][0-9]{8}$' then
    return null;
  end if;
  return v_digits;
end;
$$;

create or replace function public._normalize_whatsapp_number(p_phone text)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_digits text;
begin
  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if v_digits = '' then
    return '';
  end if;
  if v_digits ~ '^00' then
    v_digits := substr(v_digits, 3);
  end if;
  if v_digits ~ '^01[0125][0-9]{8}$' then
    return '2' || v_digits;
  elsif v_digits ~ '^1[0125][0-9]{8}$' then
    return '20' || v_digits;
  end if;
  return v_digits;
end;
$$;

create or replace function public._hash_token(p_token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

create or replace function public._safe_slug(p_text text)
returns text
language plpgsql
immutable
set search_path = public, extensions
as $$
declare
  v_slug text;
begin
  v_slug := lower(btrim(coalesce(p_text, '')));
  v_slug := regexp_replace(v_slug, '[\s_]+', '-', 'g');
  v_slug := regexp_replace(v_slug, '[^a-z0-9ء-ي-]+', '', 'g');
  v_slug := regexp_replace(v_slug, '-+', '-', 'g');
  v_slug := btrim(v_slug, '-');
  if v_slug = '' then
    v_slug := 'cat-' || substr(gen_random_uuid()::text, 1, 8);
  end if;
  return v_slug;
end;
$$;

create or replace function public._generate_product_code()
returns text
language sql
set search_path = public, extensions
as $$
  select 'MW-P' || lpad(nextval('public.seq_product_code')::text, 4, '0');
$$;

create or replace function public._generate_variant_sku()
returns text
language sql
set search_path = public, extensions
as $$
  select 'MW-V' || lpad(nextval('public.seq_variant_sku')::text, 5, '0');
$$;

create or replace function public._generate_order_number()
returns text
language sql
set search_path = public, extensions
as $$
  select 'MW-O' || lpad(nextval('public.seq_order_number')::text, 4, '0');
$$;

create or replace function public._bump_catalog_version()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update public.store_settings
  set catalog_version = catalog_version + 1,
      updated_at = now()
  where id = 1;
end;
$$;

create or replace function public._cleanup_old_records()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.admin_sessions where expires_at <= now();
  delete from public.notifications where created_at < now() - interval '90 days';
  delete from public.activity_log where created_at < now() - interval '90 days';
end;
$$;

create or replace function public._require_session(p_token text, p_permission text default null)
returns public.admin_sessions
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_has_perm boolean;
begin
  if p_token is null or length(btrim(p_token)) < 20 then
    raise exception 'جلسة غير صالحة. يرجى تسجيل الدخول مرة أخرى.' using errcode = '28000';
  end if;

  select * into v_session
  from public.admin_sessions s
  where s.token_hash = public._hash_token(btrim(p_token))
    and s.expires_at > now()
  limit 1;

  if not found then
    raise exception 'انتهت صلاحية الجلسة أو غير مصرح لك بالدخول.' using errcode = '28000';
  end if;

  if v_session.actor_type = 'staff' then
    -- Ensure staff account is still active
    perform 1 from public.staff st where st.id = v_session.staff_id and st.is_active = true;
    if not found then
      delete from public.admin_sessions where id = v_session.id;
      raise exception 'تم تعطيل هذا الحساب.' using errcode = '28000';
    end if;

    if p_permission is not null then
      if p_permission = 'admin_only' then
        raise exception 'هذا الإجراء متاح للمدير الرئيسي فقط.' using errcode = '42501';
      end if;
      v_has_perm := coalesce((v_session.permissions ->> p_permission)::boolean, false);
      if not v_has_perm then
        raise exception 'ليس لديك صلاحية لهذا الإجراء.' using errcode = '42501';
      end if;
    end if;
  end if;

  update public.admin_sessions
  set last_seen_at = now()
  where id = v_session.id;

  return v_session;
end;
$$;

create or replace function public._log_activity(
  p_session public.admin_sessions,
  p_action text,
  p_entity_type text default '',
  p_entity_id text default '',
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.activity_log (actor_type, staff_id, actor_name, action, entity_type, entity_id, details)
  values (
    coalesce(p_session.actor_type, 'system'),
    p_session.staff_id,
    coalesce(p_session.actor_name, 'النظام'),
    p_action,
    coalesce(p_entity_type, ''),
    coalesce(p_entity_id, ''),
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

create or replace function public._sync_product_aggregates(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_total_stock integer;
  v_sizes text[];
  v_colors text[];
begin
  if p_product_id is null then
    return;
  end if;

  select
    coalesce(sum(v.stock) filter (where v.is_active), 0)::integer,
    coalesce(array_agg(distinct btrim(v.size)) filter (where v.is_active and v.stock > 0 and btrim(v.size) <> ''), '{}'::text[]),
    coalesce(array_agg(distinct btrim(v.color)) filter (where v.is_active and v.stock > 0 and btrim(v.color) <> ''), '{}'::text[])
  into v_total_stock, v_sizes, v_colors
  from public.product_variants v
  where v.product_id = p_product_id;

  update public.products
  set total_stock = coalesce(v_total_stock, 0),
      available_sizes = coalesce(v_sizes, '{}'::text[]),
      available_colors = coalesce(v_colors, '{}'::text[]),
      updated_at = now()
  where id = p_product_id;
end;
$$;

create or replace function public._sync_product_ratings(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_avg numeric(3,2);
  v_count integer;
begin
  if p_product_id is null then
    return;
  end if;

  select
    coalesce(round(avg(r.rating)::numeric, 2), 0),
    count(*)::integer
  into v_avg, v_count
  from public.reviews r
  where r.product_id = p_product_id
    and r.is_approved = true;

  update public.products
  set avg_rating = coalesce(v_avg, 0),
      review_count = coalesce(v_count, 0),
      updated_at = now()
  where id = p_product_id;
end;
$$;

create or replace function public._restore_order_stock(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_order public.orders;
  v_item record;
begin
  select * into v_order
  from public.orders o
  where o.id = p_order_id
  for update;

  if not found then
    return;
  end if;

  -- Restore ONLY ONCE and NEVER for delivered orders
  if v_order.stock_restored or v_order.status = 'delivered' then
    return;
  end if;

  for v_item in
    select oi.variant_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
      and oi.variant_id is not null
    order by oi.variant_id
  loop
    update public.product_variants pv
    set stock = pv.stock + v_item.quantity,
        updated_at = now()
    where pv.id = v_item.variant_id;
  end loop;

  if v_order.discount_code is not null and btrim(v_order.discount_code) <> '' then
    update public.discount_codes dc
    set used_count = greatest(0, dc.used_count - 1),
        updated_at = now()
    where upper(dc.code) = upper(btrim(v_order.discount_code));
  end if;

  update public.orders
  set stock_restored = true,
      updated_at = now()
  where id = p_order_id;
end;
$$;

-- ============================================================================
-- 6. Triggers
-- ============================================================================

create or replace function public._trg_set_updated_at()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._trg_product_before_write()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_candidate text;
begin
  if new.code is null or btrim(new.code) = '' then
    loop
      v_candidate := public._generate_product_code();
      exit when not exists (select 1 from public.products where upper(code) = v_candidate);
    end loop;
    new.code := v_candidate;
  else
    new.code := upper(btrim(new.code));
  end if;

  if jsonb_typeof(new.images) = 'array' and jsonb_array_length(new.images) > 0 then
    new.primary_image_url := coalesce(new.images->>0, '');
  else
    new.primary_image_url := coalesce(new.primary_image_url, '');
  end if;

  if jsonb_typeof(new.image_thumbs) = 'array' and jsonb_array_length(new.image_thumbs) > 0 then
    new.primary_thumb_url := coalesce(new.image_thumbs->>0, new.primary_image_url, '');
  else
    new.primary_thumb_url := coalesce(nullif(new.primary_thumb_url, ''), new.primary_image_url, '');
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._trg_variant_before_write()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_candidate text;
begin
  if new.sku is null or btrim(new.sku) = '' then
    loop
      v_candidate := public._generate_variant_sku();
      exit when not exists (select 1 from public.product_variants where upper(sku) = v_candidate);
    end loop;
    new.sku := v_candidate;
  else
    new.sku := upper(btrim(new.sku));
  end if;
  new.size := btrim(coalesce(new.size, ''));
  new.color := btrim(coalesce(new.color, ''));
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._trg_order_before_insert()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  v_candidate text;
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    loop
      v_candidate := public._generate_order_number();
      exit when not exists (select 1 from public.orders where upper(order_number) = v_candidate);
    end loop;
    new.order_number := v_candidate;
  else
    new.order_number := upper(btrim(new.order_number));
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._trg_variant_after_change()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if tg_op = 'DELETE' then
    perform public._sync_product_aggregates(old.product_id);
  else
    perform public._sync_product_aggregates(new.product_id);
    if tg_op = 'UPDATE' and old.product_id is distinct from new.product_id then
      perform public._sync_product_aggregates(old.product_id);
    end if;
  end if;
  return null;
end;
$$;

create or replace function public._trg_review_after_change()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if tg_op = 'DELETE' then
    perform public._sync_product_ratings(old.product_id);
    if old.is_approved then
      perform public._bump_catalog_version();
    end if;
  else
    perform public._sync_product_ratings(new.product_id);
    if (tg_op = 'INSERT' and new.is_approved)
       or (tg_op = 'UPDATE' and (old.is_approved is distinct from new.is_approved or old.rating is distinct from new.rating)) then
      perform public._bump_catalog_version();
    end if;
  end if;
  return null;
end;
$$;

create or replace function public._trg_catalog_bump()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if pg_trigger_depth() <= 1 then
    perform public._bump_catalog_version();
  end if;
  return null;
end;
$$;

-- Attach Triggers (idempotent drop + create)
drop trigger if exists trg_products_before_write on public.products;
create trigger trg_products_before_write
  before insert or update on public.products
  for each row execute function public._trg_product_before_write();

drop trigger if exists trg_variants_before_write on public.product_variants;
create trigger trg_variants_before_write
  before insert or update on public.product_variants
  for each row execute function public._trg_variant_before_write();

drop trigger if exists trg_orders_before_insert on public.orders;
create trigger trg_orders_before_insert
  before insert on public.orders
  for each row execute function public._trg_order_before_insert();

drop trigger if exists trg_variants_after_change on public.product_variants;
create trigger trg_variants_after_change
  after insert or update or delete on public.product_variants
  for each row execute function public._trg_variant_after_change();

drop trigger if exists trg_reviews_after_change on public.reviews;
create trigger trg_reviews_after_change
  after insert or update or delete on public.reviews
  for each row execute function public._trg_review_after_change();

drop trigger if exists trg_categories_updated on public.categories;
create trigger trg_categories_updated before update on public.categories
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_governorates_updated on public.governorates;
create trigger trg_governorates_updated before update on public.governorates
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_payment_methods_updated on public.payment_methods;
create trigger trg_payment_methods_updated before update on public.payment_methods
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_discount_codes_updated on public.discount_codes;
create trigger trg_discount_codes_updated before update on public.discount_codes
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_promo_cards_updated on public.promo_cards;
create trigger trg_promo_cards_updated before update on public.promo_cards
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_staff_updated on public.staff;
create trigger trg_staff_updated before update on public.staff
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders
  for each row execute function public._trg_set_updated_at();

drop trigger if exists trg_categories_bump on public.categories;
create trigger trg_categories_bump after insert or update or delete on public.categories
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_products_bump on public.products;
create trigger trg_products_bump after insert or update or delete on public.products
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_variants_bump on public.product_variants;
create trigger trg_variants_bump after insert or update or delete on public.product_variants
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_governorates_bump on public.governorates;
create trigger trg_governorates_bump after insert or update or delete on public.governorates
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_payment_methods_bump on public.payment_methods;
create trigger trg_payment_methods_bump after insert or update or delete on public.payment_methods
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_promo_cards_bump on public.promo_cards;
create trigger trg_promo_cards_bump after insert or update or delete on public.promo_cards
  for each statement execute function public._trg_catalog_bump();

drop trigger if exists trg_discount_codes_bump on public.discount_codes;
create trigger trg_discount_codes_bump after insert or update or delete on public.discount_codes
  for each statement execute function public._trg_catalog_bump();

-- ============================================================================
-- 7. Public Storefront RPC Functions
-- ============================================================================

-- 7.1 Lightweight version check (free-tier caching)
create or replace function public.get_catalog_version()
returns bigint
language sql
stable
security definer
set search_path = public, extensions
as $$
  select coalesce((select catalog_version from public.store_settings where id = 1), 1);
$$;

-- 7.2 Bootstrap (settings + categories w/ counts + governorates + payment methods + promo cards + visible discounts)
create or replace function public.get_store_bootstrap()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_settings jsonb;
  v_categories jsonb;
  v_governorates jsonb;
  v_payment_methods jsonb;
  v_promo_cards jsonb;
  v_discounts jsonb;
  v_total_products integer;
begin
  select to_jsonb(s) into v_settings
  from (
    select
      store_name, store_tagline, store_description, logo_url, footer_text,
      banner_slides, theme_colors, whatsapp_number, social_links,
      shipping_enabled, free_shipping_threshold, low_stock_threshold,
      meta_pixel_id, tiktok_pixel_id, size_guide, return_policy,
      qr_url, catalog_version
    from public.store_settings
    where id = 1
  ) s;

  select count(*)::integer into v_total_products
  from public.products p
  where p.is_visible = true;

  select coalesce(jsonb_agg(c_row order by c_row.sort_order, c_row.name), '[]'::jsonb)
  into v_categories
  from (
    select
      c.id, c.name, c.slug, c.image_url, c.thumb_url, c.sort_order,
      (select count(*)::integer from public.products p where p.category_id = c.id and p.is_visible = true) as product_count
    from public.categories c
    where c.is_active = true
  ) c_row;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'shipping_fee', g.shipping_fee, 'sort_order', g.sort_order
  ) order by g.sort_order, g.name), '[]'::jsonb)
  into v_governorates
  from public.governorates g
  where g.is_active = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pm.id, 'code', pm.code, 'name', pm.name,
    'account_number', pm.account_number, 'instructions', pm.instructions, 'sort_order', pm.sort_order
  ) order by pm.sort_order), '[]'::jsonb)
  into v_payment_methods
  from public.payment_methods pm
  where pm.is_active = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pc.id, 'title', pc.title, 'subtitle', pc.subtitle, 'badge_text', pc.badge_text,
    'image_url', pc.image_url, 'thumb_url', pc.thumb_url, 'target_type', pc.target_type,
    'target_id', pc.target_id, 'target_ids', pc.target_ids, 'cta_text', pc.cta_text,
    'bg_color', pc.bg_color, 'sort_order', pc.sort_order
  ) order by pc.sort_order, pc.created_at desc), '[]'::jsonb)
  into v_promo_cards
  from public.promo_cards pc
  where pc.is_active = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'code', dc.code,
    'discount_percent', dc.discount_percent,
    'description', dc.description,
    'min_order_amount', dc.min_order_amount,
    'expires_at', dc.expires_at
  ) order by dc.discount_percent desc), '[]'::jsonb)
  into v_discounts
  from public.discount_codes dc
  where dc.is_active = true
    and dc.is_visible = true
    and (dc.expires_at is null or dc.expires_at > now())
    and (dc.max_uses is null or dc.used_count < dc.max_uses);

  return jsonb_build_object(
    'settings', coalesce(v_settings, '{}'::jsonb),
    'total_products', v_total_products,
    'categories', v_categories,
    'governorates', v_governorates,
    'payment_methods', v_payment_methods,
    'promo_cards', v_promo_cards,
    'visible_discount_codes', v_discounts
  );
end;
$$;

-- 7.3 Paginated product cards (ONLY card fields, max 20 per page)
create or replace function public.list_products(
  p_category_id uuid default null,
  p_search text default null,
  p_size text default null,
  p_color text default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_is_trending boolean default null,
  p_is_new boolean default null,
  p_is_recommended boolean default null,
  p_sort text default 'newest',
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(20, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_size text := nullif(btrim(coalesce(p_size, '')), '');
  v_color text := nullif(btrim(coalesce(p_color, '')), '');
  v_total integer;
  v_items jsonb;
begin
  select count(*)::integer into v_total
  from public.products p
  where p.is_visible = true
    and (p_category_id is null or p.category_id = p_category_id)
    and (v_search is null or p.name ilike '%' || v_search || '%' or p.code ilike '%' || v_search || '%')
    and (v_size is null or exists (select 1 from unnest(p.available_sizes) s where lower(s) = lower(v_size)))
    and (v_color is null or exists (select 1 from unnest(p.available_colors) c where lower(c) = lower(v_color)))
    and (p_min_price is null or p.price_after >= p_min_price)
    and (p_max_price is null or p.price_after <= p_max_price)
    and (p_is_trending is null or p.is_trending = p_is_trending)
    and (p_is_new is null or p.is_new = p_is_new)
    and (p_is_recommended is null or p.is_recommended = p_is_recommended);

  select coalesce(jsonb_agg(row_json), '[]'::jsonb)
  into v_items
  from (
    select jsonb_build_object(
      'id', p.id,
      'code', p.code,
      'category_id', p.category_id,
      'category_name', c.name,
      'name', p.name,
      'price_before', p.price_before,
      'price_after', p.price_after,
      'primary_image_url', p.primary_image_url,
      'primary_thumb_url', coalesce(nullif(p.primary_thumb_url, ''), p.primary_image_url),
      'is_trending', p.is_trending,
      'is_new', p.is_new,
      'is_recommended', p.is_recommended,
      'avg_rating', p.avg_rating,
      'review_count', p.review_count,
      'total_stock', p.total_stock,
      'available_sizes', p.available_sizes,
      'available_colors', p.available_colors
    ) as row_json
    from public.products p
    left join public.categories c on c.id = p.category_id
    where p.is_visible = true
      and (p_category_id is null or p.category_id = p_category_id)
      and (v_search is null or p.name ilike '%' || v_search || '%' or p.code ilike '%' || v_search || '%')
      and (v_size is null or exists (select 1 from unnest(p.available_sizes) s where lower(s) = lower(v_size)))
      and (v_color is null or exists (select 1 from unnest(p.available_colors) c where lower(c) = lower(v_color)))
      and (p_min_price is null or p.price_after >= p_min_price)
      and (p_max_price is null or p.price_after <= p_max_price)
      and (p_is_trending is null or p.is_trending = p_is_trending)
      and (p_is_new is null or p.is_new = p_is_new)
      and (p_is_recommended is null or p.is_recommended = p_is_recommended)
    order by
      case when p_sort = 'price_asc' then p.price_after end asc nulls last,
      case when p_sort = 'price_desc' then p.price_after end desc nulls last,
      case when p_sort = 'rating' then p.avg_rating end desc nulls last,
      case when p_sort = 'trending' then (case when p.is_trending then 0 else 1 end) end asc,
      p.sort_order asc,
      p.created_at desc
    limit v_limit offset v_offset
  ) sub;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', v_page,
    'page_size', v_limit,
    'has_more', (v_offset + v_limit) < v_total
  );
end;
$$;

-- 7.4 Product detail (full description, 4 images, live variants, complete look cards)
create or replace function public.get_product_detail(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_product record;
  v_variants jsonb;
  v_complete_look jsonb;
begin
  select p.*, c.name as category_name
  into v_product
  from public.products p
  left join public.categories c on c.id = p.category_id
  where p.id = p_product_id and p.is_visible = true;

  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'sku', v.sku, 'size', v.size, 'color', v.color,
    'color_hex', v.color_hex, 'stock', v.stock
  ) order by v.size, v.color), '[]'::jsonb)
  into v_variants
  from public.product_variants v
  where v.product_id = p_product_id and v.is_active = true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', cp.id,
    'code', cp.code,
    'name', cp.name,
    'price_before', cp.price_before,
    'price_after', cp.price_after,
    'primary_image_url', cp.primary_image_url,
    'primary_thumb_url', coalesce(nullif(cp.primary_thumb_url, ''), cp.primary_image_url),
    'is_new', cp.is_new,
    'avg_rating', cp.avg_rating,
    'review_count', cp.review_count,
    'total_stock', cp.total_stock
  )), '[]'::jsonb)
  into v_complete_look
  from public.products cp
  where cp.id = any(v_product.complete_look_ids)
    and cp.is_visible = true
    and cp.id <> p_product_id;

  return jsonb_build_object(
    'id', v_product.id,
    'code', v_product.code,
    'category_id', v_product.category_id,
    'category_name', v_product.category_name,
    'name', v_product.name,
    'description', v_product.description,
    'price_before', v_product.price_before,
    'price_after', v_product.price_after,
    'images', v_product.images,
    'image_thumbs', v_product.image_thumbs,
    'primary_image_url', v_product.primary_image_url,
    'primary_thumb_url', coalesce(nullif(v_product.primary_thumb_url, ''), v_product.primary_image_url),
    'is_trending', v_product.is_trending,
    'is_new', v_product.is_new,
    'is_recommended', v_product.is_recommended,
    'avg_rating', v_product.avg_rating,
    'review_count', v_product.review_count,
    'total_stock', v_product.total_stock,
    'available_sizes', v_product.available_sizes,
    'available_colors', v_product.available_colors,
    'variants', v_variants,
    'complete_look', v_complete_look
  );
end;
$$;

-- 7.5 Approved reviews only (never exposes customer phone or order number)
create or replace function public.get_product_reviews(
  p_product_id uuid,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(20, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_total integer;
  v_items jsonb;
begin
  select count(*)::integer into v_total
  from public.reviews r
  where r.product_id = p_product_id and r.is_approved = true;

  select coalesce(jsonb_agg(row_json), '[]'::jsonb) into v_items
  from (
    select jsonb_build_object(
      'id', r.id,
      'product_id', r.product_id,
      'customer_name', r.customer_name,
      'rating', r.rating,
      'comment', r.comment,
      'created_at', r.created_at
    ) as row_json
    from public.reviews r
    where r.product_id = p_product_id and r.is_approved = true
    order by r.created_at desc
    limit v_limit offset v_offset
  ) s;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', v_page,
    'has_more', (v_offset + v_limit) < v_total
  );
end;
$$;

-- 7.6 Validate discount code safely server-side
create or replace function public.validate_discount_code(
  p_code text,
  p_subtotal numeric default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_dc public.discount_codes;
  v_subtotal numeric(12,2) := greatest(0, coalesce(p_subtotal, 0));
  v_amount numeric(12,2);
begin
  if v_code = '' then
    return jsonb_build_object('valid', false, 'message', 'أدخل كود الخصم أولاً.');
  end if;

  select * into v_dc
  from public.discount_codes dc
  where upper(btrim(dc.code)) = v_code
  limit 1;

  if not found or not v_dc.is_active then
    return jsonb_build_object('valid', false, 'message', 'كود الخصم غير صحيح أو غير مفعل.');
  end if;

  if v_dc.expires_at is not null and v_dc.expires_at <= now() then
    return jsonb_build_object('valid', false, 'message', 'كود الخصم منتهي الصلاحية.');
  end if;

  if v_dc.max_uses is not null and v_dc.used_count >= v_dc.max_uses then
    return jsonb_build_object('valid', false, 'message', 'تم استخدام كود الخصم الحد الأقصى من المرات.');
  end if;

  if v_subtotal > 0 and v_dc.min_order_amount > 0 and v_subtotal < v_dc.min_order_amount then
    return jsonb_build_object(
      'valid', false,
      'message', format('الحد الأدنى لاستخدام الكود هو %s جنيه.', v_dc.min_order_amount)
    );
  end if;

  v_amount := round(v_subtotal * v_dc.discount_percent / 100.0, 2);

  return jsonb_build_object(
    'valid', true,
    'code', v_dc.code,
    'discount_percent', v_dc.discount_percent,
    'discount_amount', v_amount,
    'min_order_amount', v_dc.min_order_amount,
    'description', v_dc.description,
    'message', format('تم تطبيق خصم %s%%', trim(trailing '.' from trim(trailing '0' from v_dc.discount_percent::text)))
  );
end;
$$;

-- 7.7 Atomic create_order (never trusts client prices/totals/stock, idempotent)
create or replace function public.create_order(
  p_idempotency_key text,
  p_customer_name text,
  p_customer_phone text,
  p_governorate_id uuid,
  p_address text,
  p_notes text default '',
  p_payment_method_code text default 'cod',
  p_discount_code text default null,
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_idem text := btrim(coalesce(p_idempotency_key, ''));
  v_existing public.orders;
  v_existing_items jsonb;
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_phone text;
  v_address text := btrim(coalesce(p_address, ''));
  v_notes text := btrim(coalesce(p_notes, ''));
  v_gov public.governorates;
  v_pm public.payment_methods;
  v_settings public.store_settings;
  v_dc public.discount_codes;
  v_dc_code text := nullif(upper(btrim(coalesce(p_discount_code, ''))), '');
  v_dc_percent numeric(5,2) := 0;
  v_subtotal numeric(12,2) := 0;
  v_discount_amount numeric(12,2) := 0;
  v_after_discount numeric(12,2) := 0;
  v_shipping_fee numeric(12,2) := 0;
  v_total numeric(12,2) := 0;
  v_total_cost numeric(12,2) := 0;
  v_order public.orders;
  v_req record;
  v_var record;
  v_cost numeric(12,2);
  v_line_total numeric(12,2);
  v_line_cost numeric(12,2);
  v_items_summary jsonb := '[]'::jsonb;
  v_item_count integer := 0;
begin
  if v_idem = '' or length(v_idem) < 8 then
    raise exception 'معرّف الطلب غير صالح.' using errcode = '22023';
  end if;

  -- Check idempotency BEFORE locking/deducting stock
  select * into v_existing
  from public.orders o
  where o.idempotency_key = v_idem
  limit 1;

  if found then
    select coalesce(jsonb_agg(jsonb_build_object(
      'product_name', oi.product_name, 'product_code', oi.product_code,
      'size', oi.size, 'color', oi.color, 'quantity', oi.quantity,
      'unit_price', oi.unit_price, 'line_total', oi.line_total
    )), '[]'::jsonb) into v_existing_items
    from public.order_items oi
    where oi.order_id = v_existing.id;

    return jsonb_build_object(
      'already_exists', true,
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'customer_name', v_existing.customer_name,
      'customer_phone', v_existing.customer_phone,
      'governorate_name', v_existing.governorate_name,
      'address', v_existing.address,
      'payment_method_code', v_existing.payment_method_code,
      'payment_method_name', v_existing.payment_method_name,
      'payment_instructions', v_existing.payment_instructions_snapshot,
      'discount_code', v_existing.discount_code,
      'discount_percent', v_existing.discount_percent,
      'subtotal', v_existing.subtotal,
      'discount_amount', v_existing.discount_amount,
      'shipping_fee', v_existing.shipping_fee,
      'total', v_existing.total,
      'items', v_existing_items,
      'created_at', v_existing.created_at
    );
  end if;

  -- Validate customer info
  if length(v_name) < 2 then
    raise exception 'يرجى إدخال الاسم بالكامل.' using errcode = '22023';
  end if;

  v_phone := public._normalize_egyptian_phone(p_customer_phone);
  if v_phone is null then
    raise exception 'يرجى إدخال رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010 أو 011 أو 012 أو 015).' using errcode = '22023';
  end if;

  if length(v_address) < 5 then
    raise exception 'يرجى إدخال العنوان بالتفصيل.' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'السلة فارغة.' using errcode = '22023';
  end if;

  select * into v_settings from public.store_settings where id = 1;

  select * into v_gov
  from public.governorates g
  where g.id = p_governorate_id and g.is_active = true;
  if not found then
    raise exception 'يرجى اختيار محافظة صحيحة.' using errcode = '22023';
  end if;

  select * into v_pm
  from public.payment_methods pm
  where pm.code = btrim(coalesce(p_payment_method_code, 'cod')) and pm.is_active = true;
  if not found then
    raise exception 'طريقة الدفع المختارة غير متاحة حالياً.' using errcode = '22023';
  end if;

  -- Lock & merge requested variants in deterministic ID order (prevents deadlocks)
  for v_req in
    select
      (elem->>'variant_id')::uuid as variant_id,
      sum((elem->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'variant_id')::uuid
    order by (elem->>'variant_id')::uuid
  loop
    v_item_count := v_item_count + 1;
    if v_req.variant_id is null or v_req.quantity is null or v_req.quantity <= 0 then
      raise exception 'كمية غير صالحة لأحد المنتجات.' using errcode = '22023';
    end if;

    select
      pv.id as variant_id, pv.sku, pv.size, pv.color, pv.stock, pv.is_active as var_active,
      p.id as product_id, p.code as product_code, p.name as product_name,
      p.price_after, p.primary_image_url, p.is_visible
    into v_var
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    where pv.id = v_req.variant_id
    for update of pv;

    if not found or not v_var.var_active or not v_var.is_visible then
      raise exception 'أحد المنتجات لم يعد متاحاً للطلب.' using errcode = '22023';
    end if;

    if v_var.stock < v_req.quantity then
      raise exception 'الكمية المطلوبة غير متاحة للمنتج "%" (% / %). المتاح حالياً: %',
        v_var.product_name, v_var.size, v_var.color, v_var.stock
        using errcode = 'P0001';
    end if;

    select coalesce(pc.cost_price, 0) into v_cost
    from public.product_costs pc
    where pc.product_id = v_var.product_id;
    v_cost := coalesce(v_cost, 0);

    v_line_total := round(v_var.price_after * v_req.quantity, 2);
    v_line_cost := round(v_cost * v_req.quantity, 2);
    v_subtotal := v_subtotal + v_line_total;
    v_total_cost := v_total_cost + v_line_cost;

    v_items_summary := v_items_summary || jsonb_build_object(
      'product_id', v_var.product_id,
      'variant_id', v_var.variant_id,
      'product_code', v_var.product_code,
      'product_name', v_var.product_name,
      'variant_sku', v_var.sku,
      'size', v_var.size,
      'color', v_var.color,
      'image_url', v_var.primary_image_url,
      'quantity', v_req.quantity,
      'unit_price', v_var.price_after,
      'unit_cost', v_cost,
      'line_total', v_line_total,
      'line_cost', v_line_cost,
      'remaining_stock', v_var.stock - v_req.quantity
    );
  end loop;

  if v_item_count = 0 then
    raise exception 'السلة فارغة.' using errcode = '22023';
  end if;

  -- Validate & lock discount code if provided
  if v_dc_code is not null then
    select * into v_dc
    from public.discount_codes dc
    where upper(btrim(dc.code)) = v_dc_code
    for update;

    if not found or not v_dc.is_active then
      raise exception 'كود الخصم غير صحيح أو غير مفعل.' using errcode = '22023';
    end if;
    if v_dc.expires_at is not null and v_dc.expires_at <= now() then
      raise exception 'كود الخصم منتهي الصلاحية.' using errcode = '22023';
    end if;
    if v_dc.max_uses is not null and v_dc.used_count >= v_dc.max_uses then
      raise exception 'تم استنفاد الحد الأقصى لاستخدام كود الخصم.' using errcode = '22023';
    end if;
    if v_dc.min_order_amount > 0 and v_subtotal < v_dc.min_order_amount then
      raise exception 'الحد الأدنى لاستخدام هذا الكود هو % جنيه.', v_dc.min_order_amount using errcode = '22023';
    end if;

    v_dc_percent := v_dc.discount_percent;
    v_discount_amount := round(v_subtotal * v_dc_percent / 100.0, 2);

    update public.discount_codes
    set used_count = used_count + 1,
        updated_at = now()
    where id = v_dc.id;
  end if;

  v_after_discount := greatest(0, v_subtotal - v_discount_amount);

  if not coalesce(v_settings.shipping_enabled, true) then
    v_shipping_fee := 0;
  elsif v_settings.free_shipping_threshold is not null and v_after_discount >= v_settings.free_shipping_threshold then
    v_shipping_fee := 0;
  else
    v_shipping_fee := v_gov.shipping_fee;
  end if;

  v_total := round(v_after_discount + v_shipping_fee, 2);

  -- Insert order (protect concurrent double-click race via unique constraint)
  begin
    insert into public.orders (
      idempotency_key, customer_name, customer_phone, governorate_id, governorate_name,
      address, notes, payment_method_code, payment_method_name, payment_instructions_snapshot,
      discount_code, discount_percent, subtotal, discount_amount, shipping_fee, total, total_cost, status
    ) values (
      v_idem, v_name, v_phone, v_gov.id, v_gov.name,
      v_address, v_notes, v_pm.code, v_pm.name,
      btrim(coalesce(v_pm.account_number, '') || case when v_pm.account_number <> '' and v_pm.instructions <> '' then ' — ' else '' end || coalesce(v_pm.instructions, '')),
      v_dc_code, v_dc_percent, v_subtotal, v_discount_amount, v_shipping_fee, v_total, v_total_cost, 'new'
    )
    returning * into v_order;
  exception when unique_violation then
    select * into v_existing from public.orders o where o.idempotency_key = v_idem limit 1;
    if found then
      raise exception 'تم تسجيل هذا الطلب بالفعل برقم %.', v_existing.order_number using errcode = '23505';
    end if;
    raise;
  end;

  -- Insert order items, deduct stock, check low stock notification
  for v_req in
    select
      (e->>'product_id')::uuid as product_id,
      (e->>'variant_id')::uuid as variant_id,
      e->>'product_code' as product_code,
      e->>'product_name' as product_name,
      e->>'variant_sku' as variant_sku,
      e->>'size' as size,
      e->>'color' as color,
      e->>'image_url' as image_url,
      (e->>'quantity')::integer as quantity,
      (e->>'unit_price')::numeric(12,2) as unit_price,
      (e->>'unit_cost')::numeric(12,2) as unit_cost,
      (e->>'line_total')::numeric(12,2) as line_total,
      (e->>'line_cost')::numeric(12,2) as line_cost,
      (e->>'remaining_stock')::integer as remaining_stock
    from jsonb_array_elements(v_items_summary) as e
  loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_code, product_name, variant_sku,
      size, color, image_url, quantity, unit_price, unit_cost, line_total, line_cost
    ) values (
      v_order.id, v_req.product_id, v_req.variant_id, v_req.product_code, v_req.product_name, v_req.variant_sku,
      v_req.size, v_req.color, coalesce(v_req.image_url, ''), v_req.quantity, v_req.unit_price, v_req.unit_cost, v_req.line_total, v_req.line_cost
    );

    update public.product_variants
    set stock = stock - v_req.quantity,
        updated_at = now()
    where id = v_req.variant_id;

    if v_req.remaining_stock <= coalesce(v_settings.low_stock_threshold, 5) then
      insert into public.notifications (type, title, message, ref_id)
      values (
        'low_stock',
        'تنبيه مخزون منخفض',
        format('المنتج "%s" (%s / %s) تبقى منه %s قطعة فقط.', v_req.product_name, v_req.size, v_req.color, v_req.remaining_stock),
        v_req.product_id::text
      );
    end if;
  end loop;

  -- New order notification
  insert into public.notifications (type, title, message, ref_id)
  values (
    'new_order',
    format('طلب جديد %s', v_order.order_number),
    format('العميل %s (%s) — الإجمالي %s ج.م — %s', v_order.customer_name, v_order.governorate_name, v_order.total, v_order.payment_method_name),
    v_order.id::text
  );

  return jsonb_build_object(
    'already_exists', false,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'customer_name', v_order.customer_name,
    'customer_phone', v_order.customer_phone,
    'governorate_name', v_order.governorate_name,
    'address', v_order.address,
    'notes', v_order.notes,
    'payment_method_code', v_order.payment_method_code,
    'payment_method_name', v_order.payment_method_name,
    'payment_instructions', v_order.payment_instructions_snapshot,
    'discount_code', v_order.discount_code,
    'discount_percent', v_order.discount_percent,
    'subtotal', v_order.subtotal,
    'discount_amount', v_order.discount_amount,
    'shipping_fee', v_order.shipping_fee,
    'total', v_order.total,
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'product_name', e->>'product_name',
        'product_code', e->>'product_code',
        'size', e->>'size',
        'color', e->>'color',
        'quantity', (e->>'quantity')::integer,
        'unit_price', (e->>'unit_price')::numeric(12,2),
        'line_total', (e->>'line_total')::numeric(12,2)
      )), '[]'::jsonb)
      from jsonb_array_elements(v_items_summary) as e
    ),
    'created_at', v_order.created_at
  );
end;
$$;

-- 7.8 Track order (requires BOTH order number AND matching Egyptian phone)
create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_num text := upper(btrim(coalesce(p_order_number, '')));
  v_phone text := public._normalize_egyptian_phone(p_phone);
  v_order public.orders;
  v_items jsonb;
begin
  if v_num = '' or v_phone is null then
    return jsonb_build_object('found', false, 'message', 'أدخل رقم الطلب ورقم موبايل مصري صحيح معاً.');
  end if;

  select * into v_order
  from public.orders o
  where upper(btrim(o.order_number)) = v_num
    and o.customer_phone = v_phone
  limit 1;

  if not found then
    return jsonb_build_object('found', false, 'message', 'لم يتم العثور على طلب مطابق لهذه البيانات.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_name', oi.product_name,
    'size', oi.size,
    'color', oi.color,
    'quantity', oi.quantity,
    'unit_price', oi.unit_price,
    'line_total', oi.line_total,
    'image_url', oi.image_url
  )), '[]'::jsonb) into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  return jsonb_build_object(
    'found', true,
    'order_number', v_order.order_number,
    'status', v_order.status,
    'customer_name', v_order.customer_name,
    'governorate_name', v_order.governorate_name,
    'address', v_order.address,
    'payment_method_name', v_order.payment_method_name,
    'subtotal', v_order.subtotal,
    'discount_amount', v_order.discount_amount,
    'shipping_fee', v_order.shipping_fee,
    'total', v_order.total,
    'items', v_items,
    'created_at', v_order.created_at,
    'updated_at', v_order.updated_at
  );
end;
$$;

-- 7.9 Submit real verified review (requires matching order containing product)
create or replace function public.submit_review(
  p_product_id uuid,
  p_order_number text,
  p_phone text,
  p_rating integer,
  p_comment text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_num text := upper(btrim(coalesce(p_order_number, '')));
  v_phone text := public._normalize_egyptian_phone(p_phone);
  v_order public.orders;
begin
  if p_product_id is null or v_num = '' or v_phone is null then
    raise exception 'يرجى إدخال رقم الطلب ورقم الموبايل المستخدم في الطلب.' using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'التقييم يجب أن يكون من 1 إلى 5 نجوم.' using errcode = '22023';
  end if;

  select * into v_order
  from public.orders o
  where upper(btrim(o.order_number)) = v_num
    and o.customer_phone = v_phone
    and o.status <> 'cancelled'
  limit 1;

  if not found then
    raise exception 'لم يتم العثور على طلب مؤكد مطابق لرقم الطلب والموبايل.' using errcode = '22023';
  end if;

  perform 1
  from public.order_items oi
  where oi.order_id = v_order.id
    and oi.product_id = p_product_id;
  if not found then
    raise exception 'هذا المنتج غير موجود ضمن الطلب المدخل.' using errcode = '22023';
  end if;

  perform 1
  from public.reviews r
  where r.product_id = p_product_id
    and r.order_id = v_order.id;
  if found then
    raise exception 'تم إرسال تقييمك لهذا المنتج من هذا الطلب مسبقاً.' using errcode = '23505';
  end if;

  insert into public.reviews (
    product_id, order_id, order_number, customer_name, customer_phone, rating, comment, is_approved
  ) values (
    p_product_id, v_order.id, v_order.order_number, v_order.customer_name, v_phone,
    p_rating::smallint, btrim(coalesce(p_comment, '')), false
  );

  insert into public.notifications (type, title, message, ref_id)
  values (
    'new_review',
    'تقييم جديد بانتظار المراجعة',
    format('أرسل العميل %s تقييماً (%s/5) على الطلب %s.', v_order.customer_name, p_rating, v_order.order_number),
    p_product_id::text
  );

  return jsonb_build_object(
    'ok', true,
    'message', 'شكراً لك! تم استلام تقييمك وسيظهر بعد مراجعة الإدارة.'
  );
end;
$$;

-- ============================================================================
-- 8. Authentication & Session RPC Functions
-- ============================================================================

create or replace function public.admin_login(
  p_password text,
  p_username text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_username text := nullif(lower(btrim(coalesce(p_username, ''))), '');
  v_cred public.admin_credentials;
  v_staff public.staff;
  v_token text;
  v_expires timestamptz := now() + interval '12 hours';
  v_all_perms jsonb := '{"products":true,"categories":true,"barcode":true,"promos":true,"discounts":true,"inventory":true,"orders":true,"notifications":true,"shipping":true,"staff":true,"reports":true,"reviews":true,"settings":true}'::jsonb;
  v_remaining_min integer;
begin
  perform public._cleanup_old_records();

  if p_password is null or btrim(p_password) = '' then
    raise exception 'يرجى إدخال كلمة السر.' using errcode = '22023';
  end if;

  -- Main Admin login
  if v_username is null or v_username = 'admin' then
    select * into v_cred from public.admin_credentials where id = 1 for update;
    if not found then
      raise exception 'إعدادات الدخول غير مكتملة.' using errcode = '50000';
    end if;

    if v_cred.locked_until is not null and v_cred.locked_until > now() then
      v_remaining_min := greatest(1, ceil(extract(epoch from (v_cred.locked_until - now())) / 60.0)::integer);
      raise exception 'تم قفل الدخول مؤقتاً بسبب محاولات خاطئة متكررة. حاول بعد % دقيقة.', v_remaining_min using errcode = '28000';
    end if;

    if crypt(p_password, v_cred.password_hash) <> v_cred.password_hash then
      update public.admin_credentials
      set failed_attempts = case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end,
          locked_until = case when (case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end) >= 5
                              then now() + interval '15 minutes'
                              else null end,
          updated_at = now()
      where id = 1
      returning * into v_cred;

      if v_cred.failed_attempts >= 5 then
        raise exception 'تم تجاوز 5 محاولات خاطئة. تم قفل الدخول لمدة 15 دقيقة.' using errcode = '28000';
      end if;
      raise exception 'كلمة السر غير صحيحة. المحاولات المتبقية: %', (5 - v_cred.failed_attempts) using errcode = '28000';
    end if;

    update public.admin_credentials
    set failed_attempts = 0, locked_until = null, updated_at = now()
    where id = 1;

    v_token := encode(gen_random_bytes(32), 'hex');
    insert into public.admin_sessions (token_hash, actor_type, staff_id, actor_name, permissions, expires_at)
    values (public._hash_token(v_token), 'admin', null, 'المدير الرئيسي', v_all_perms, v_expires);

    insert into public.activity_log (actor_type, actor_name, action, entity_type)
    values ('admin', 'المدير الرئيسي', 'auth.login', 'session');

    return jsonb_build_object(
      'ok', true,
      'token', v_token,
      'expires_at', v_expires,
      'actor_type', 'admin',
      'actor_name', 'المدير الرئيسي',
      'permissions', v_all_perms,
      'is_default_password', v_cred.is_default_password
    );
  end if;

  -- Staff login
  select * into v_staff
  from public.staff st
  where lower(st.username) = v_username
  for update;

  if not found or not v_staff.is_active then
    raise exception 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.' using errcode = '28000';
  end if;

  if v_staff.locked_until is not null and v_staff.locked_until > now() then
    v_remaining_min := greatest(1, ceil(extract(epoch from (v_staff.locked_until - now())) / 60.0)::integer);
    raise exception 'تم قفل حساب الموظف مؤقتاً. حاول بعد % دقيقة.', v_remaining_min using errcode = '28000';
  end if;

  if crypt(p_password, v_staff.password_hash) <> v_staff.password_hash then
    update public.staff
    set failed_attempts = case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end,
        locked_until = case when (case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end) >= 5
                            then now() + interval '15 minutes'
                            else null end,
        updated_at = now()
    where id = v_staff.id
    returning * into v_staff;

    if v_staff.failed_attempts >= 5 then
      raise exception 'تم تجاوز 5 محاولات خاطئة. تم قفل الحساب لمدة 15 دقيقة.' using errcode = '28000';
    end if;
    raise exception 'كلمة السر غير صحيحة. المحاولات المتبقية: %', (5 - v_staff.failed_attempts) using errcode = '28000';
  end if;

  update public.staff
  set failed_attempts = 0, locked_until = null, last_login_at = now(), updated_at = now()
  where id = v_staff.id;

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.admin_sessions (token_hash, actor_type, staff_id, actor_name, permissions, expires_at)
  values (public._hash_token(v_token), 'staff', v_staff.id, v_staff.full_name, v_staff.permissions, v_expires);

  insert into public.activity_log (actor_type, staff_id, actor_name, action, entity_type)
  values ('staff', v_staff.id, v_staff.full_name, 'auth.login', 'session');

  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'expires_at', v_expires,
    'actor_type', 'staff',
    'actor_name', v_staff.full_name,
    'permissions', v_staff.permissions,
    'is_default_password', false
  );
end;
$$;

create or replace function public.admin_verify_session(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_is_default boolean := false;
begin
  v_session := public._require_session(p_token, null);

  if v_session.actor_type = 'admin' then
    select is_default_password into v_is_default from public.admin_credentials where id = 1;
  end if;

  return jsonb_build_object(
    'valid', true,
    'actor_type', v_session.actor_type,
    'actor_name', v_session.actor_name,
    'permissions', v_session.permissions,
    'expires_at', v_session.expires_at,
    'is_default_password', coalesce(v_is_default, false)
  );
exception when others then
  return jsonb_build_object('valid', false);
end;
$$;

create or replace function public.admin_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is not null and length(btrim(p_token)) >= 20 then
    delete from public.admin_sessions where token_hash = public._hash_token(btrim(p_token));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_change_password(
  p_token text,
  p_old_password text,
  p_new_password text,
  p_confirm_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_cred public.admin_credentials;
begin
  v_session := public._require_session(p_token, 'admin_only');

  if p_new_password is null or length(p_new_password) < 4 then
    raise exception 'كلمة السر الجديدة يجب أن تكون 4 أحرف/أرقام على الأقل.' using errcode = '22023';
  end if;
  if p_new_password <> p_confirm_password then
    raise exception 'كلمة السر الجديدة وتأكيدها غير متطابقين.' using errcode = '22023';
  end if;

  select * into v_cred from public.admin_credentials where id = 1 for update;
  if crypt(coalesce(p_old_password, ''), v_cred.password_hash) <> v_cred.password_hash then
    raise exception 'كلمة السر الحالية غير صحيحة.' using errcode = '28000';
  end if;

  update public.admin_credentials
  set password_hash = crypt(p_new_password, gen_salt('bf', 10)),
      is_default_password = false,
      password_changed_at = now(),
      updated_at = now()
  where id = 1;

  perform public._log_activity(v_session, 'auth.change_password', 'admin_credentials', '1', '{}'::jsonb);

  return jsonb_build_object('ok', true, 'is_default_password', false);
end;
$$;

-- ============================================================================
-- 9. Admin Panel RPC Functions (All protected via _require_session)
-- ============================================================================

-- 9.1 Dashboard Summary
create or replace function public.admin_get_dashboard_summary(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_threshold integer;
  v_is_default boolean := false;
begin
  v_session := public._require_session(p_token, null);
  select low_stock_threshold into v_threshold from public.store_settings where id = 1;
  if v_session.actor_type = 'admin' then
    select is_default_password into v_is_default from public.admin_credentials where id = 1;
  end if;

  return jsonb_build_object(
    'total_products', (select count(*)::integer from public.products),
    'total_categories', (select count(*)::integer from public.categories),
    'new_orders', (select count(*)::integer from public.orders where status = 'new'),
    'total_orders', (select count(*)::integer from public.orders),
    'unread_notifications', (select count(*)::integer from public.notifications where is_read = false),
    'pending_reviews', (select count(*)::integer from public.reviews where is_approved = false),
    'low_stock_variants', (select count(*)::integer from public.product_variants where is_active = true and stock <= coalesce(v_threshold, 5)),
    'is_default_password', coalesce(v_is_default, false)
  );
end;
$$;

-- 9.2 Settings
create or replace function public.admin_get_settings(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_settings public.store_settings;
  v_is_default boolean := false;
begin
  v_session := public._require_session(p_token, 'settings');
  select * into v_settings from public.store_settings where id = 1;
  if v_session.actor_type = 'admin' then
    select is_default_password into v_is_default from public.admin_credentials where id = 1;
  end if;

  return to_jsonb(v_settings) || jsonb_build_object('is_default_password', coalesce(v_is_default, false));
end;
$$;

create or replace function public.admin_update_settings(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_wa text;
  v_social jsonb;
  v_updated public.store_settings;
begin
  v_session := public._require_session(p_token, 'settings');

  select * into v_updated from public.store_settings where id = 1 for update;

  v_wa := case
    when p_payload ? 'whatsapp_number' then public._normalize_whatsapp_number(p_payload->>'whatsapp_number')
    else v_updated.whatsapp_number
  end;

  v_social := case when p_payload ? 'social_links' and jsonb_typeof(p_payload->'social_links') = 'object'
    then p_payload->'social_links'
    else v_updated.social_links
  end;

  if v_social ? 'whatsapp' and btrim(coalesce(v_social->>'whatsapp', '')) <> '' then
    v_social := jsonb_set(v_social, '{whatsapp}', to_jsonb(public._normalize_whatsapp_number(v_social->>'whatsapp')));
  end if;

  update public.store_settings
  set
    store_name = coalesce(nullif(btrim(p_payload->>'store_name'), ''), store_name),
    store_tagline = case when p_payload ? 'store_tagline' then coalesce(p_payload->>'store_tagline', '') else store_tagline end,
    store_description = case when p_payload ? 'store_description' then coalesce(p_payload->>'store_description', '') else store_description end,
    logo_url = case when p_payload ? 'logo_url' then coalesce(p_payload->>'logo_url', '') else logo_url end,
    footer_text = case when p_payload ? 'footer_text' then coalesce(p_payload->>'footer_text', '') else footer_text end,
    banner_slides = case when p_payload ? 'banner_slides' and jsonb_typeof(p_payload->'banner_slides') = 'array' then p_payload->'banner_slides' else banner_slides end,
    theme_colors = case when p_payload ? 'theme_colors' and jsonb_typeof(p_payload->'theme_colors') = 'object' then p_payload->'theme_colors' else theme_colors end,
    whatsapp_number = v_wa,
    social_links = v_social,
    shipping_enabled = case when p_payload ? 'shipping_enabled' then coalesce((p_payload->>'shipping_enabled')::boolean, shipping_enabled) else shipping_enabled end,
    free_shipping_threshold = case
      when p_payload ? 'free_shipping_threshold' then
        case when nullif(btrim(coalesce(p_payload->>'free_shipping_threshold', '')), '') is null
             then null
             else greatest(0, (p_payload->>'free_shipping_threshold')::numeric(12,2))
        end
      else free_shipping_threshold
    end,
    low_stock_threshold = case when p_payload ? 'low_stock_threshold' then greatest(0, coalesce((p_payload->>'low_stock_threshold')::integer, low_stock_threshold)) else low_stock_threshold end,
    meta_pixel_id = case when p_payload ? 'meta_pixel_id' then btrim(coalesce(p_payload->>'meta_pixel_id', '')) else meta_pixel_id end,
    tiktok_pixel_id = case when p_payload ? 'tiktok_pixel_id' then btrim(coalesce(p_payload->>'tiktok_pixel_id', '')) else tiktok_pixel_id end,
    size_guide = case when p_payload ? 'size_guide' and jsonb_typeof(p_payload->'size_guide') = 'object' then p_payload->'size_guide' else size_guide end,
    return_policy = case when p_payload ? 'return_policy' then coalesce(p_payload->>'return_policy', '') else return_policy end,
    qr_url = case when p_payload ? 'qr_url' then btrim(coalesce(p_payload->>'qr_url', '')) else qr_url end,
    catalog_version = catalog_version + 1,
    updated_at = now()
  where id = 1
  returning * into v_updated;

  perform public._log_activity(v_session, 'settings.update', 'store_settings', '1', '{}'::jsonb);
  return to_jsonb(v_updated);
end;
$$;

-- 9.3 Categories
create or replace function public.admin_list_categories(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'categories');

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'slug', c.slug,
      'image_url', c.image_url, 'thumb_url', c.thumb_url,
      'sort_order', c.sort_order, 'is_active', c.is_active,
      'product_count', (select count(*)::integer from public.products p where p.category_id = c.id),
      'created_at', c.created_at, 'updated_at', c.updated_at
    ) order by c.sort_order, c.name)
    from public.categories c
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_category(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_slug text;
  v_cat public.categories;
begin
  v_session := public._require_session(p_token, 'categories');

  if v_name = '' then
    raise exception 'اسم القسم مطلوب.' using errcode = '22023';
  end if;

  v_slug := public._safe_slug(coalesce(nullif(btrim(p_payload->>'slug'), ''), v_name));

  if v_id is null then
    -- Ensure unique slug
    if exists (select 1 from public.categories where slug = v_slug) then
      v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 4);
    end if;

    insert into public.categories (name, slug, image_url, thumb_url, sort_order, is_active)
    values (
      v_name,
      v_slug,
      coalesce(p_payload->>'image_url', ''),
      coalesce(nullif(p_payload->>'thumb_url', ''), coalesce(p_payload->>'image_url', '')),
      coalesce((p_payload->>'sort_order')::integer, 0),
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    returning * into v_cat;

    perform public._log_activity(v_session, 'category.create', 'category', v_cat.id::text, jsonb_build_object('name', v_cat.name));
  else
    if exists (select 1 from public.categories where slug = v_slug and id <> v_id) then
      v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 4);
    end if;

    update public.categories
    set
      name = v_name,
      slug = case when p_payload ? 'slug' then v_slug else slug end,
      image_url = case when p_payload ? 'image_url' then coalesce(p_payload->>'image_url', '') else image_url end,
      thumb_url = case when p_payload ? 'thumb_url' then coalesce(nullif(p_payload->>'thumb_url', ''), coalesce(p_payload->>'image_url', image_url)) else thumb_url end,
      sort_order = case when p_payload ? 'sort_order' then coalesce((p_payload->>'sort_order')::integer, sort_order) else sort_order end,
      is_active = case when p_payload ? 'is_active' then coalesce((p_payload->>'is_active')::boolean, is_active) else is_active end
    where id = v_id
    returning * into v_cat;

    if not found then
      raise exception 'القسم غير موجود.' using errcode = '22023';
    end if;

    perform public._log_activity(v_session, 'category.update', 'category', v_cat.id::text, jsonb_build_object('name', v_cat.name));
  end if;

  return to_jsonb(v_cat);
end;
$$;

create or replace function public.admin_delete_category(p_token text, p_category_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_name text;
begin
  v_session := public._require_session(p_token, 'categories');

  select name into v_name from public.categories where id = p_category_id;
  if not found then
    raise exception 'القسم غير موجود.' using errcode = '22023';
  end if;

  -- Products have ON DELETE SET NULL so they are NEVER deleted by accident
  delete from public.categories where id = p_category_id;
  perform public._log_activity(v_session, 'category.delete', 'category', p_category_id::text, jsonb_build_object('name', v_name));

  return jsonb_build_object('ok', true);
end;
$$;

-- 9.4 Products
create or replace function public.admin_list_products(
  p_token text,
  p_search text default null,
  p_category_id uuid default null,
  p_low_stock_only boolean default false,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(50, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_threshold integer;
  v_total integer;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'products');
  select low_stock_threshold into v_threshold from public.store_settings where id = 1;

  select count(*)::integer into v_total
  from public.products p
  where (p_category_id is null or p.category_id = p_category_id)
    and (v_search is null or p.name ilike '%' || v_search || '%' or p.code ilike '%' || v_search || '%')
    and (not coalesce(p_low_stock_only, false) or p.total_stock <= coalesce(v_threshold, 5));

  select coalesce(jsonb_agg(row_json), '[]'::jsonb) into v_items
  from (
    select jsonb_build_object(
      'id', p.id,
      'code', p.code,
      'category_id', p.category_id,
      'category_name', c.name,
      'name', p.name,
      'price_before', p.price_before,
      'price_after', p.price_after,
      'cost_price', coalesce(pc.cost_price, 0),
      'primary_image_url', p.primary_image_url,
      'primary_thumb_url', coalesce(nullif(p.primary_thumb_url, ''), p.primary_image_url),
      'is_trending', p.is_trending,
      'is_new', p.is_new,
      'is_recommended', p.is_recommended,
      'is_visible', p.is_visible,
      'total_stock', p.total_stock,
      'avg_rating', p.avg_rating,
      'review_count', p.review_count,
      'variant_count', (select count(*)::integer from public.product_variants v where v.product_id = p.id),
      'created_at', p.created_at
    ) as row_json
    from public.products p
    left join public.categories c on c.id = p.category_id
    left join public.product_costs pc on pc.product_id = p.id
    where (p_category_id is null or p.category_id = p_category_id)
      and (v_search is null or p.name ilike '%' || v_search || '%' or p.code ilike '%' || v_search || '%')
      and (not coalesce(p_low_stock_only, false) or p.total_stock <= coalesce(v_threshold, 5))
    order by p.created_at desc
    limit v_limit offset v_offset
  ) s;

  return jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'page', v_page,
    'page_size', v_limit,
    'has_more', (v_offset + v_limit) < v_total
  );
end;
$$;

create or replace function public.admin_get_product_full(p_token text, p_product_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_product public.products;
  v_cost numeric(12,2);
  v_variants jsonb;
begin
  v_session := public._require_session(p_token, 'products');

  select * into v_product from public.products where id = p_product_id;
  if not found then
    return null;
  end if;

  select coalesce(cost_price, 0) into v_cost from public.product_costs where product_id = p_product_id;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'sku', v.sku, 'size', v.size, 'color', v.color,
    'color_hex', v.color_hex, 'stock', v.stock, 'is_active', v.is_active
  ) order by v.size, v.color), '[]'::jsonb)
  into v_variants
  from public.product_variants v
  where v.product_id = p_product_id;

  return to_jsonb(v_product) || jsonb_build_object(
    'cost_price', coalesce(v_cost, 0),
    'variants', v_variants
  );
end;
$$;

create or replace function public.admin_save_product(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_price_after numeric(12,2);
  v_price_before numeric(12,2);
  v_cost numeric(12,2);
  v_category_id uuid := nullif(btrim(coalesce(p_payload->>'category_id', '')), '')::uuid;
  v_images jsonb;
  v_thumbs jsonb;
  v_complete_look uuid[];
  v_product public.products;
  v_var jsonb;
  v_var_id uuid;
  v_keep_ids uuid[] := '{}'::uuid[];
  v_size text;
  v_color text;
begin
  v_session := public._require_session(p_token, 'products');

  if v_name = '' then
    raise exception 'اسم المنتج مطلوب.' using errcode = '22023';
  end if;

  v_price_after := coalesce((p_payload->>'price_after')::numeric(12,2), -1);
  if v_price_after < 0 then
    raise exception 'السعر بعد الخصم غير صالح.' using errcode = '22023';
  end if;

  if nullif(btrim(coalesce(p_payload->>'price_before', '')), '') is not null then
    v_price_before := (p_payload->>'price_before')::numeric(12,2);
  else
    v_price_before := null;
  end if;

  v_cost := greatest(0, coalesce(nullif(btrim(coalesce(p_payload->>'cost_price', '')), '')::numeric(12,2), 0));

  v_images := case when jsonb_typeof(p_payload->'images') = 'array' then p_payload->'images' else '[]'::jsonb end;
  v_thumbs := case when jsonb_typeof(p_payload->'image_thumbs') = 'array' then p_payload->'image_thumbs' else v_images end;

  if jsonb_typeof(p_payload->'complete_look_ids') = 'array' then
    select coalesce(array_agg(elem::text::uuid), '{}'::uuid[])
    into v_complete_look
    from jsonb_array_elements_text(p_payload->'complete_look_ids') as elem
    where btrim(elem) <> '';
  else
    v_complete_look := '{}'::uuid[];
  end if;

  if v_id is null then
    insert into public.products (
      code, category_id, name, description, price_before, price_after,
      images, image_thumbs, is_trending, is_new, is_recommended, is_visible,
      complete_look_ids, sort_order
    ) values (
      nullif(upper(btrim(coalesce(p_payload->>'code', ''))), ''),
      v_category_id, v_name, coalesce(p_payload->>'description', ''),
      v_price_before, v_price_after,
      v_images, v_thumbs,
      coalesce((p_payload->>'is_trending')::boolean, false),
      coalesce((p_payload->>'is_new')::boolean, false),
      coalesce((p_payload->>'is_recommended')::boolean, false),
      coalesce((p_payload->>'is_visible')::boolean, true),
      v_complete_look,
      coalesce((p_payload->>'sort_order')::integer, 0)
    )
    returning * into v_product;

    perform public._log_activity(v_session, 'product.create', 'product', v_product.id::text, jsonb_build_object('code', v_product.code, 'name', v_product.name));
  else
    update public.products
    set
      code = case when nullif(btrim(coalesce(p_payload->>'code', '')), '') is not null then upper(btrim(p_payload->>'code')) else code end,
      category_id = case when p_payload ? 'category_id' then v_category_id else category_id end,
      name = v_name,
      description = case when p_payload ? 'description' then coalesce(p_payload->>'description', '') else description end,
      price_before = case when p_payload ? 'price_before' then v_price_before else price_before end,
      price_after = v_price_after,
      images = case when p_payload ? 'images' then v_images else images end,
      image_thumbs = case when p_payload ? 'image_thumbs' then v_thumbs when p_payload ? 'images' then v_images else image_thumbs end,
      is_trending = case when p_payload ? 'is_trending' then coalesce((p_payload->>'is_trending')::boolean, is_trending) else is_trending end,
      is_new = case when p_payload ? 'is_new' then coalesce((p_payload->>'is_new')::boolean, is_new) else is_new end,
      is_recommended = case when p_payload ? 'is_recommended' then coalesce((p_payload->>'is_recommended')::boolean, is_recommended) else is_recommended end,
      is_visible = case when p_payload ? 'is_visible' then coalesce((p_payload->>'is_visible')::boolean, is_visible) else is_visible end,
      complete_look_ids = case when p_payload ? 'complete_look_ids' then v_complete_look else complete_look_ids end,
      sort_order = case when p_payload ? 'sort_order' then coalesce((p_payload->>'sort_order')::integer, sort_order) else sort_order end
    where id = v_id
    returning * into v_product;

    if not found then
      raise exception 'المنتج غير موجود.' using errcode = '22023';
    end if;

    perform public._log_activity(v_session, 'product.update', 'product', v_product.id::text, jsonb_build_object('code', v_product.code, 'name', v_product.name));
  end if;

  -- Upsert cost price
  if p_payload ? 'cost_price' then
    insert into public.product_costs (product_id, cost_price, updated_at)
    values (v_product.id, v_cost, now())
    on conflict (product_id) do update
      set cost_price = excluded.cost_price,
          updated_at = now();
  end if;

  -- Sync variants if provided
  if p_payload ? 'variants' and jsonb_typeof(p_payload->'variants') = 'array' then
    for v_var in select * from jsonb_array_elements(p_payload->'variants') loop
      v_size := btrim(coalesce(v_var->>'size', ''));
      v_color := btrim(coalesce(v_var->>'color', ''));
      if v_size = '' and v_color = '' then
        continue;
      end if;
      if v_size = '' then v_size := 'مقاس واحد'; end if;
      if v_color = '' then v_color := 'افتراضي'; end if;

      v_var_id := nullif(btrim(coalesce(v_var->>'id', '')), '')::uuid;
      if v_var_id is null then
        select id into v_var_id
        from public.product_variants
        where product_id = v_product.id
          and lower(btrim(size)) = lower(v_size)
          and lower(btrim(color)) = lower(v_color)
        limit 1;
      end if;

      if v_var_id is null then
        insert into public.product_variants (product_id, sku, size, color, color_hex, stock, is_active)
        values (
          v_product.id,
          nullif(upper(btrim(coalesce(v_var->>'sku', ''))), ''),
          v_size, v_color,
          coalesce(v_var->>'color_hex', ''),
          greatest(0, coalesce((v_var->>'stock')::integer, 0)),
          coalesce((v_var->>'is_active')::boolean, true)
        )
        returning id into v_var_id;
      else
        update public.product_variants
        set
          sku = case when nullif(btrim(coalesce(v_var->>'sku', '')), '') is not null then upper(btrim(v_var->>'sku')) else sku end,
          size = v_size,
          color = v_color,
          color_hex = coalesce(v_var->>'color_hex', color_hex),
          stock = greatest(0, coalesce((v_var->>'stock')::integer, stock)),
          is_active = coalesce((v_var->>'is_active')::boolean, is_active)
        where id = v_var_id and product_id = v_product.id;
      end if;

      v_keep_ids := array_append(v_keep_ids, v_var_id);
    end loop;

    delete from public.product_variants
    where product_id = v_product.id
      and not (id = any(v_keep_ids));
  end if;

  perform public._sync_product_aggregates(v_product.id);
  return public.admin_get_product_full(p_token, v_product.id);
end;
$$;

create or replace function public.admin_delete_product(p_token text, p_product_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_code text;
  v_name text;
begin
  v_session := public._require_session(p_token, 'products');

  select code, name into v_code, v_name from public.products where id = p_product_id;
  if not found then
    raise exception 'المنتج غير موجود.' using errcode = '22023';
  end if;

  delete from public.products where id = p_product_id;
  perform public._log_activity(v_session, 'product.delete', 'product', p_product_id::text, jsonb_build_object('code', v_code, 'name', v_name));

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_bulk_delete_all_products(p_token text, p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_deleted integer;
begin
  v_session := public._require_session(p_token, 'products');

  if btrim(coalesce(p_confirmation, '')) <> 'حذف' then
    raise exception 'لتأكيد حذف جميع المنتجات يجب كتابة كلمة: حذف' using errcode = '22023';
  end if;

  select count(*)::integer into v_deleted from public.products;
  -- Old orders keep snapshot product names/prices/codes (ON DELETE SET NULL)
  delete from public.products;

  perform public._log_activity(v_session, 'product.delete_all', 'products', 'all', jsonb_build_object('deleted_count', v_deleted));
  return jsonb_build_object('ok', true, 'deleted_count', v_deleted);
end;
$$;

-- 9.5 Excel Backup Export & Atomic Import
create or replace function public.admin_export_catalog_rows(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'products');

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'code', p.code,
      'name', p.name,
      'category', coalesce(c.name, ''),
      'description', p.description,
      'price_before', p.price_before,
      'price_after', p.price_after,
      'cost_price', coalesce(pc.cost_price, 0),
      'size', coalesce(v.size, ''),
      'color', coalesce(v.color, ''),
      'stock', coalesce(v.stock, 0),
      'image_1', coalesce(p.images->>0, ''),
      'image_2', coalesce(p.images->>1, ''),
      'image_3', coalesce(p.images->>2, ''),
      'image_4', coalesce(p.images->>3, ''),
      'thumb_1', coalesce(p.image_thumbs->>0, ''),
      'thumb_2', coalesce(p.image_thumbs->>1, ''),
      'thumb_3', coalesce(p.image_thumbs->>2, ''),
      'thumb_4', coalesce(p.image_thumbs->>3, ''),
      'is_trending', p.is_trending,
      'is_new', p.is_new,
      'is_visible', p.is_visible
    ) order by p.code, v.size, v.color)
    from public.products p
    left join public.categories c on c.id = p.category_id
    left join public.product_costs pc on pc.product_id = p.id
    left join public.product_variants v on v.product_id = p.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_import_catalog_rows(p_token text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_row jsonb;
  v_idx integer := 0;
  v_errors jsonb := '[]'::jsonb;
  v_code text;
  v_name text;
  v_cat_name text;
  v_cat_id uuid;
  v_prod_id uuid;
  v_price_after numeric(12,2);
  v_price_before numeric(12,2);
  v_cost numeric(12,2);
  v_size text;
  v_color text;
  v_stock integer;
  v_images jsonb;
  v_thumbs jsonb;
  v_img text;
  v_thm text;
  v_i integer;
  v_created_products integer := 0;
  v_updated_products integer := 0;
  v_created_categories integer := 0;
  v_touched_products uuid[] := '{}'::uuid[];
  v_seen_products uuid[] := '{}'::uuid[];
  v_pid uuid;
  v_is_trending boolean;
  v_is_new boolean;
  v_is_visible boolean;
begin
  v_session := public._require_session(p_token, 'products');

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'ملف الاستيراد لا يحتوي على أي صفوف صالحة.' using errcode = '22023';
  end if;

  -- Pass 1: Strict validation of every row BEFORE modifying database
  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_idx := v_idx + 1;
    v_name := btrim(coalesce(v_row->>'name', ''));
    if v_name = '' then
      v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'اسم المنتج مطلوب');
    end if;

    begin
      v_price_after := (v_row->>'price_after')::numeric(12,2);
      if v_price_after is null or v_price_after < 0 then
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'السعر بعد الخصم غير صالح');
      end if;
    exception when others then
      v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'السعر بعد الخصم يجب أن يكون رقماً');
    end;

    if nullif(btrim(coalesce(v_row->>'price_before', '')), '') is not null then
      begin
        v_price_before := (v_row->>'price_before')::numeric(12,2);
        if v_price_before < 0 then
          v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'السعر قبل الخصم لا يمكن أن يكون سالباً');
        end if;
      exception when others then
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'السعر قبل الخصم يجب أن يكون رقماً');
      end;
    end if;

    if nullif(btrim(coalesce(v_row->>'stock', '')), '') is not null then
      begin
        v_stock := floor((v_row->>'stock')::numeric)::integer;
        if v_stock < 0 then
          v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'الكمية لا يمكن أن تكون سالبة');
        end if;
      exception when others then
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'الكمية يجب أن تكون رقماً صحيحاً');
      end;
    end if;

    if nullif(btrim(coalesce(v_row->>'cost_price', '')), '') is not null then
      begin
        v_cost := (v_row->>'cost_price')::numeric(12,2);
        if v_cost < 0 then
          v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'التكلفة لا يمكن أن تكون سالبة');
        end if;
      exception when others then
        v_errors := v_errors || jsonb_build_object('row', v_idx, 'error', 'التكلفة يجب أن تكون رقماً');
      end;
    end if;
  end loop;

  if jsonb_array_length(v_errors) > 0 then
    return jsonb_build_object('ok', false, 'errors', v_errors);
  end if;

  -- Pass 2: Apply all rows atomically inside this single transaction
  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_code := nullif(upper(btrim(coalesce(v_row->>'code', ''))), '');
    v_name := btrim(coalesce(v_row->>'name', ''));
    v_cat_name := btrim(coalesce(v_row->>'category', ''));
    v_price_after := (v_row->>'price_after')::numeric(12,2);
    v_price_before := nullif(btrim(coalesce(v_row->>'price_before', '')), '')::numeric(12,2);
    v_cost := greatest(0, coalesce(nullif(btrim(coalesce(v_row->>'cost_price', '')), '')::numeric(12,2), 0));
    v_size := coalesce(nullif(btrim(coalesce(v_row->>'size', '')), ''), 'مقاس واحد');
    v_color := coalesce(nullif(btrim(coalesce(v_row->>'color', '')), ''), 'افتراضي');
    v_stock := greatest(0, coalesce(floor(nullif(btrim(coalesce(v_row->>'stock', '')), '')::numeric)::integer, 0));

    v_is_trending := coalesce((v_row->>'is_trending')::boolean, false);
    v_is_new := coalesce((v_row->>'is_new')::boolean, false);
    v_is_visible := coalesce((v_row->>'is_visible')::boolean, true);

    -- Build up to 4 images
    v_images := '[]'::jsonb;
    v_thumbs := '[]'::jsonb;
    for v_i in 1..4 loop
      v_img := btrim(coalesce(v_row->>('image_' || v_i::text), ''));
      v_thm := btrim(coalesce(v_row->>('thumb_' || v_i::text), ''));
      if v_img <> '' then
        v_images := v_images || to_jsonb(v_img);
        v_thumbs := v_thumbs || to_jsonb(coalesce(nullif(v_thm, ''), v_img));
      end if;
    end loop;

    -- Auto-create category if missing
    v_cat_id := null;
    if v_cat_name <> '' then
      select id into v_cat_id from public.categories where lower(btrim(name)) = lower(v_cat_name) limit 1;
      if v_cat_id is null then
        insert into public.categories (name, slug, sort_order, is_active)
        values (v_cat_name, public._safe_slug(v_cat_name) || '-' || substr(gen_random_uuid()::text, 1, 4), 100, true)
        returning id into v_cat_id;
        v_created_categories := v_created_categories + 1;
      end if;
    end if;

    -- Match product by code first, then by (name + category)
    v_prod_id := null;
    if v_code is not null then
      select id into v_prod_id from public.products where upper(code) = v_code limit 1;
    end if;
    if v_prod_id is null then
      select id into v_prod_id from public.products
      where lower(btrim(name)) = lower(v_name)
        and (category_id is not distinct from v_cat_id)
      limit 1;
    end if;

    if v_prod_id is null then
      insert into public.products (
        code, category_id, name, description, price_before, price_after,
        images, image_thumbs, is_trending, is_new, is_visible
      ) values (
        v_code, v_cat_id, v_name, coalesce(v_row->>'description', ''),
        v_price_before, v_price_after,
        v_images, v_thumbs, v_is_trending, v_is_new, v_is_visible
      )
      returning id into v_prod_id;

      v_created_products := v_created_products + 1;
      v_seen_products := array_append(v_seen_products, v_prod_id);
    else
      if not (v_prod_id = any(v_seen_products)) then
        update public.products
        set
          category_id = coalesce(v_cat_id, category_id),
          name = v_name,
          description = case when btrim(coalesce(v_row->>'description', '')) <> '' then v_row->>'description' else description end,
          price_before = v_price_before,
          price_after = v_price_after,
          images = case when jsonb_array_length(v_images) > 0 then v_images else images end,
          image_thumbs = case when jsonb_array_length(v_thumbs) > 0 then v_thumbs else image_thumbs end,
          is_trending = v_is_trending,
          is_new = v_is_new,
          is_visible = v_is_visible
        where id = v_prod_id;

        v_updated_products := v_updated_products + 1;
        v_seen_products := array_append(v_seen_products, v_prod_id);
      end if;
    end if;

    -- Cost upsert
    insert into public.product_costs (product_id, cost_price, updated_at)
    values (v_prod_id, v_cost, now())
    on conflict (product_id) do update
      set cost_price = excluded.cost_price, updated_at = now();

    -- Upsert variant without duplicating on re-import
    if exists (
      select 1 from public.product_variants
      where product_id = v_prod_id
        and lower(btrim(size)) = lower(v_size)
        and lower(btrim(color)) = lower(v_color)
    ) then
      update public.product_variants
      set stock = v_stock, is_active = true
      where product_id = v_prod_id
        and lower(btrim(size)) = lower(v_size)
        and lower(btrim(color)) = lower(v_color);
    else
      insert into public.product_variants (product_id, size, color, stock, is_active)
      values (v_prod_id, v_size, v_color, v_stock, true);
    end if;

    if not (v_prod_id = any(v_touched_products)) then
      v_touched_products := array_append(v_touched_products, v_prod_id);
    end if;
  end loop;

  foreach v_pid in array v_touched_products loop
    perform public._sync_product_aggregates(v_pid);
  end loop;

  perform public._log_activity(v_session, 'product.excel_import', 'products', 'bulk',
    jsonb_build_object(
      'rows', jsonb_array_length(p_rows),
      'created_products', v_created_products,
      'updated_products', v_updated_products,
      'created_categories', v_created_categories
    )
  );

  return jsonb_build_object(
    'ok', true,
    'rows_processed', jsonb_array_length(p_rows),
    'created_products', v_created_products,
    'updated_products', v_updated_products,
    'created_categories', v_created_categories
  );
end;
$$;

-- 9.6 Inventory & Barcode
create or replace function public.admin_update_variant_stock(p_token text, p_variant_id uuid, p_stock integer)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_var public.product_variants;
begin
  v_session := public._require_session(p_token, 'inventory');

  update public.product_variants
  set stock = greatest(0, coalesce(p_stock, 0))
  where id = p_variant_id
  returning * into v_var;

  if not found then
    raise exception 'المقاس/اللون غير موجود.' using errcode = '22023';
  end if;

  perform public._log_activity(v_session, 'inventory.update_stock', 'variant', v_var.id::text, jsonb_build_object('sku', v_var.sku, 'stock', v_var.stock));
  return to_jsonb(v_var);
end;
$$;

create or replace function public.admin_list_low_stock_variants(p_token text, p_threshold integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_th integer;
begin
  v_session := public._require_session(p_token, 'inventory');
  select coalesce(p_threshold, low_stock_threshold, 5) into v_th from public.store_settings where id = 1;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'variant_id', v.id, 'sku', v.sku, 'product_id', p.id, 'product_code', p.code,
      'product_name', p.name, 'category_name', c.name, 'size', v.size, 'color', v.color,
      'stock', v.stock, 'primary_thumb_url', coalesce(nullif(p.primary_thumb_url, ''), p.primary_image_url)
    ) order by v.stock asc, p.name)
    from public.product_variants v
    join public.products p on p.id = v.product_id
    left join public.categories c on c.id = p.category_id
    where v.is_active = true and v.stock <= v_th
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_list_barcode_items(p_token text, p_product_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'barcode');

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'variant_id', v.id, 'sku', v.sku, 'product_id', p.id,
      'product_code', p.code, 'product_name', p.name,
      'price_after', p.price_after, 'size', v.size, 'color', v.color, 'stock', v.stock
    ) order by p.code, v.sku)
    from public.product_variants v
    join public.products p on p.id = v.product_id
    where (p_product_id is null or p.id = p_product_id)
      and v.is_active = true
  ), '[]'::jsonb);
end;
$$;

-- 9.7 Orders
create or replace function public.admin_list_orders(
  p_token text,
  p_status text default null,
  p_search text default null,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(50, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_status text := nullif(btrim(coalesce(p_status, '')), '');
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_total integer;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'orders');

  select count(*)::integer into v_total
  from public.orders o
  where (v_status is null or o.status = v_status)
    and (v_search is null or o.order_number ilike '%' || v_search || '%' or o.customer_name ilike '%' || v_search || '%' or o.customer_phone ilike '%' || v_search || '%');

  select coalesce(jsonb_agg(row_json), '[]'::jsonb) into v_items
  from (
    select jsonb_build_object(
      'id', o.id, 'order_number', o.order_number,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
      'governorate_name', o.governorate_name, 'payment_method_name', o.payment_method_name,
      'subtotal', o.subtotal, 'discount_amount', o.discount_amount,
      'shipping_fee', o.shipping_fee, 'total', o.total,
      'status', o.status, 'stock_restored', o.stock_restored,
      'items_count', (select coalesce(sum(oi.quantity), 0)::integer from public.order_items oi where oi.order_id = o.id),
      'created_at', o.created_at
    ) as row_json
    from public.orders o
    where (v_status is null or o.status = v_status)
      and (v_search is null or o.order_number ilike '%' || v_search || '%' or o.customer_name ilike '%' || v_search || '%' or o.customer_phone ilike '%' || v_search || '%')
    order by o.created_at desc
    limit v_limit offset v_offset
  ) s;

  return jsonb_build_object(
    'items', v_items, 'total', v_total, 'page', v_page, 'page_size', v_limit,
    'has_more', (v_offset + v_limit) < v_total
  );
end;
$$;

create or replace function public.admin_get_order_detail(p_token text, p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_order public.orders;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'orders');

  select * into v_order from public.orders where id = p_order_id;
  if not found then return null; end if;

  select coalesce(jsonb_agg(to_jsonb(oi) order by oi.created_at), '[]'::jsonb) into v_items
  from public.order_items oi where oi.order_id = p_order_id;

  return to_jsonb(v_order) || jsonb_build_object('items', v_items);
end;
$$;

create or replace function public.admin_update_order_status(p_token text, p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_order public.orders;
  v_new text := btrim(coalesce(p_status, ''));
  v_item record;
  v_var record;
begin
  v_session := public._require_session(p_token, 'orders');

  if v_new not in ('new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled') then
    raise exception 'حالة الطلب غير صالحة.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'الطلب غير موجود.' using errcode = '22023';
  end if;

  if v_order.status = v_new then
    return to_jsonb(v_order);
  end if;

  -- Cancel before delivery => restore stock ONCE
  if v_new = 'cancelled' and v_order.status <> 'delivered' and not v_order.stock_restored then
    perform public._restore_order_stock(v_order.id);
    insert into public.notifications (type, title, message, ref_id)
    values ('order_cancelled', format('إلغاء الطلب %s', v_order.order_number), 'تم إلغاء الطلب وإرجاع المخزون تلقائياً.', v_order.id::text);
  -- Re-activate a cancelled order whose stock was restored => re-deduct safely
  elsif v_order.status = 'cancelled' and v_new <> 'cancelled' and v_order.stock_restored then
    for v_item in
      select oi.variant_id, oi.quantity, oi.product_name, oi.size, oi.color
      from public.order_items oi
      where oi.order_id = v_order.id and oi.variant_id is not null
      order by oi.variant_id
    loop
      select * into v_var from public.product_variants where id = v_item.variant_id for update;
      if found then
        if v_var.stock < v_item.quantity then
          raise exception 'لا يوجد مخزون كافٍ لإعادة تفعيل الطلب للمنتج "%" (% / %).', v_item.product_name, v_item.size, v_item.color using errcode = 'P0001';
        end if;
        update public.product_variants set stock = stock - v_item.quantity where id = v_var.id;
      end if;
    end loop;

    if v_order.discount_code is not null and btrim(v_order.discount_code) <> '' then
      update public.discount_codes dc
      set used_count = dc.used_count + 1, updated_at = now()
      where upper(dc.code) = upper(btrim(v_order.discount_code));
    end if;

    update public.orders set stock_restored = false where id = v_order.id;
  end if;

  update public.orders
  set status = v_new, updated_at = now()
  where id = v_order.id
  returning * into v_order;

  perform public._log_activity(v_session, 'order.status_change', 'order', v_order.id::text,
    jsonb_build_object('order_number', v_order.order_number, 'status', v_new));

  return to_jsonb(v_order);
end;
$$;

create or replace function public.admin_delete_order(p_token text, p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_order public.orders;
begin
  v_session := public._require_session(p_token, 'orders');

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'الطلب غير موجود.' using errcode = '22023';
  end if;

  if v_order.status not in ('delivered', 'cancelled') and not v_order.stock_restored then
    perform public._restore_order_stock(v_order.id);
  end if;

  delete from public.orders where id = p_order_id;
  perform public._log_activity(v_session, 'order.delete', 'order', p_order_id::text, jsonb_build_object('order_number', v_order.order_number));

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_delete_all_orders(p_token text, p_confirmation text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_ord record;
  v_count integer := 0;
begin
  v_session := public._require_session(p_token, 'orders');
  if btrim(coalesce(p_confirmation, '')) <> 'حذف' then
    raise exception 'لتأكيد حذف جميع الطلبات يجب كتابة كلمة: حذف' using errcode = '22023';
  end if;

  for v_ord in select id from public.orders where status not in ('delivered', 'cancelled') and not stock_restored loop
    perform public._restore_order_stock(v_ord.id);
  end loop;

  select count(*)::integer into v_count from public.orders;
  delete from public.orders;

  perform public._log_activity(v_session, 'order.delete_all', 'orders', 'all', jsonb_build_object('deleted_count', v_count));
  return jsonb_build_object('ok', true, 'deleted_count', v_count);
end;
$$;

-- 9.8 Governorates / Shipping
create or replace function public.admin_list_governorates(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'shipping');
  return coalesce((select jsonb_agg(to_jsonb(g) order by g.sort_order, g.name) from public.governorates g), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_governorate(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_fee numeric(12,2) := greatest(0, coalesce((p_payload->>'shipping_fee')::numeric(12,2), 0));
  v_gov public.governorates;
begin
  v_session := public._require_session(p_token, 'shipping');
  if v_name = '' then
    raise exception 'اسم المحافظة/المنطقة مطلوب.' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.governorates (name, shipping_fee, is_active, sort_order)
    values (v_name, v_fee, coalesce((p_payload->>'is_active')::boolean, true), coalesce((p_payload->>'sort_order')::integer, 50))
    returning * into v_gov;
    perform public._log_activity(v_session, 'shipping.create', 'governorate', v_gov.id::text, jsonb_build_object('name', v_gov.name, 'fee', v_gov.shipping_fee));
  else
    update public.governorates
    set name = v_name,
        shipping_fee = v_fee,
        is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
        sort_order = coalesce((p_payload->>'sort_order')::integer, sort_order)
    where id = v_id
    returning * into v_gov;
    perform public._log_activity(v_session, 'shipping.update', 'governorate', v_gov.id::text, jsonb_build_object('name', v_gov.name, 'fee', v_gov.shipping_fee));
  end if;

  return to_jsonb(v_gov);
end;
$$;

create or replace function public.admin_delete_governorate(p_token text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'shipping');
  delete from public.governorates where id = p_id;
  perform public._log_activity(v_session, 'shipping.delete', 'governorate', p_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- 9.9 Payment Methods
create or replace function public.admin_list_payment_methods(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'settings');
  return coalesce((select jsonb_agg(to_jsonb(pm) order by pm.sort_order) from public.payment_methods pm), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_payment_method(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_pm public.payment_methods;
begin
  v_session := public._require_session(p_token, 'settings');

  if v_id is null then
    insert into public.payment_methods (code, name, account_number, instructions, is_active, sort_order)
    values (
      public._safe_slug(coalesce(p_payload->>'code', p_payload->>'name')),
      btrim(coalesce(p_payload->>'name', '')),
      btrim(coalesce(p_payload->>'account_number', '')),
      coalesce(p_payload->>'instructions', ''),
      coalesce((p_payload->>'is_active')::boolean, true),
      coalesce((p_payload->>'sort_order')::integer, 10)
    )
    returning * into v_pm;
  else
    update public.payment_methods
    set
      name = coalesce(nullif(btrim(p_payload->>'name'), ''), name),
      account_number = case when p_payload ? 'account_number' then btrim(coalesce(p_payload->>'account_number', '')) else account_number end,
      instructions = case when p_payload ? 'instructions' then coalesce(p_payload->>'instructions', '') else instructions end,
      is_active = case when p_payload ? 'is_active' then coalesce((p_payload->>'is_active')::boolean, is_active) else is_active end,
      sort_order = case when p_payload ? 'sort_order' then coalesce((p_payload->>'sort_order')::integer, sort_order) else sort_order end
    where id = v_id
    returning * into v_pm;
  end if;

  perform public._log_activity(v_session, 'payment_method.save', 'payment_method', v_pm.id::text, jsonb_build_object('code', v_pm.code));
  return to_jsonb(v_pm);
end;
$$;

-- 9.10 Discount Codes
create or replace function public.admin_list_discount_codes(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'discounts');
  return coalesce((select jsonb_agg(to_jsonb(dc) order by dc.created_at desc) from public.discount_codes dc), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_discount_code(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_code text := upper(btrim(coalesce(p_payload->>'code', '')));
  v_percent numeric(5,2) := coalesce((p_payload->>'discount_percent')::numeric(5,2), 0);
  v_dc public.discount_codes;
begin
  v_session := public._require_session(p_token, 'discounts');

  if v_code = '' then
    raise exception 'كود الخصم مطلوب.' using errcode = '22023';
  end if;
  if v_percent <= 0 or v_percent > 100 then
    raise exception 'نسبة الخصم يجب أن تكون بين 1 و 100.' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.discount_codes (code, discount_percent, description, is_active, is_visible, min_order_amount, max_uses, expires_at)
    values (
      v_code, v_percent, coalesce(p_payload->>'description', ''),
      coalesce((p_payload->>'is_active')::boolean, true),
      coalesce((p_payload->>'is_visible')::boolean, false),
      greatest(0, coalesce(nullif(btrim(coalesce(p_payload->>'min_order_amount', '')), '')::numeric(12,2), 0)),
      nullif(btrim(coalesce(p_payload->>'max_uses', '')), '')::integer,
      nullif(btrim(coalesce(p_payload->>'expires_at', '')), '')::timestamptz
    )
    returning * into v_dc;
    perform public._log_activity(v_session, 'discount.create', 'discount_code', v_dc.id::text, jsonb_build_object('code', v_dc.code));
  else
    update public.discount_codes
    set
      code = v_code,
      discount_percent = v_percent,
      description = coalesce(p_payload->>'description', description),
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
      is_visible = coalesce((p_payload->>'is_visible')::boolean, is_visible),
      min_order_amount = greatest(0, coalesce(nullif(btrim(coalesce(p_payload->>'min_order_amount', '')), '')::numeric(12,2), 0)),
      max_uses = nullif(btrim(coalesce(p_payload->>'max_uses', '')), '')::integer,
      expires_at = nullif(btrim(coalesce(p_payload->>'expires_at', '')), '')::timestamptz
    where id = v_id
    returning * into v_dc;
    perform public._log_activity(v_session, 'discount.update', 'discount_code', v_dc.id::text, jsonb_build_object('code', v_dc.code));
  end if;

  return to_jsonb(v_dc);
end;
$$;

create or replace function public.admin_delete_discount_code(p_token text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'discounts');
  delete from public.discount_codes where id = p_id;
  perform public._log_activity(v_session, 'discount.delete', 'discount_code', p_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- 9.11 Promo Cards
create or replace function public.admin_list_promo_cards(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'promos');
  return coalesce((select jsonb_agg(to_jsonb(pc) order by pc.sort_order, pc.created_at desc) from public.promo_cards pc), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_promo_card(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_title text := btrim(coalesce(p_payload->>'title', ''));
  v_target_ids uuid[] := '{}'::uuid[];
  v_pc public.promo_cards;
begin
  v_session := public._require_session(p_token, 'promos');
  if v_title = '' then
    raise exception 'عنوان كارت العرض مطلوب.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload->'target_ids') = 'array' then
    select coalesce(array_agg(elem::text::uuid), '{}'::uuid[]) into v_target_ids
    from jsonb_array_elements_text(p_payload->'target_ids') as elem
    where btrim(elem) <> '';
  end if;

  if v_id is null then
    insert into public.promo_cards (
      title, subtitle, badge_text, image_url, thumb_url, target_type,
      target_id, target_ids, cta_text, bg_color, is_active, sort_order
    ) values (
      v_title, coalesce(p_payload->>'subtitle', ''), coalesce(p_payload->>'badge_text', ''),
      coalesce(p_payload->>'image_url', ''),
      coalesce(nullif(p_payload->>'thumb_url', ''), coalesce(p_payload->>'image_url', '')),
      coalesce(nullif(p_payload->>'target_type', ''), 'category'),
      nullif(btrim(coalesce(p_payload->>'target_id', '')), '')::uuid,
      v_target_ids,
      coalesce(nullif(btrim(p_payload->>'cta_text'), ''), 'تسوق الآن'),
      coalesce(nullif(btrim(p_payload->>'bg_color'), ''), '#14162B'),
      coalesce((p_payload->>'is_active')::boolean, true),
      coalesce((p_payload->>'sort_order')::integer, 0)
    )
    returning * into v_pc;
    perform public._log_activity(v_session, 'promo.create', 'promo_card', v_pc.id::text, jsonb_build_object('title', v_pc.title));
  else
    update public.promo_cards
    set
      title = v_title,
      subtitle = coalesce(p_payload->>'subtitle', subtitle),
      badge_text = coalesce(p_payload->>'badge_text', badge_text),
      image_url = case when p_payload ? 'image_url' then coalesce(p_payload->>'image_url', '') else image_url end,
      thumb_url = case when p_payload ? 'thumb_url' then coalesce(nullif(p_payload->>'thumb_url', ''), coalesce(p_payload->>'image_url', image_url)) else thumb_url end,
      target_type = coalesce(nullif(p_payload->>'target_type', ''), target_type),
      target_id = case when p_payload ? 'target_id' then nullif(btrim(coalesce(p_payload->>'target_id', '')), '')::uuid else target_id end,
      target_ids = case when p_payload ? 'target_ids' then v_target_ids else target_ids end,
      cta_text = coalesce(nullif(btrim(p_payload->>'cta_text'), ''), cta_text),
      bg_color = coalesce(nullif(btrim(p_payload->>'bg_color'), ''), bg_color),
      is_active = coalesce((p_payload->>'is_active')::boolean, is_active),
      sort_order = coalesce((p_payload->>'sort_order')::integer, sort_order)
    where id = v_id
    returning * into v_pc;
    perform public._log_activity(v_session, 'promo.update', 'promo_card', v_pc.id::text, jsonb_build_object('title', v_pc.title));
  end if;

  return to_jsonb(v_pc);
end;
$$;

create or replace function public.admin_delete_promo_card(p_token text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'promos');
  delete from public.promo_cards where id = p_id;
  perform public._log_activity(v_session, 'promo.delete', 'promo_card', p_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- 9.12 Notifications
create or replace function public.admin_list_notifications(
  p_token text,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(50, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_total integer;
  v_unread integer;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'notifications');
  select count(*)::integer into v_total from public.notifications;
  select count(*)::integer into v_unread from public.notifications where is_read = false;

  select coalesce(jsonb_agg(to_jsonb(n)), '[]'::jsonb) into v_items
  from (
    select * from public.notifications order by created_at desc limit v_limit offset v_offset
  ) n;

  return jsonb_build_object('items', v_items, 'total', v_total, 'unread_count', v_unread, 'has_more', (v_offset + v_limit) < v_total);
end;
$$;

create or replace function public.admin_mark_notifications_read(p_token text, p_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'notifications');
  if p_id is null then
    update public.notifications set is_read = true where is_read = false;
  else
    update public.notifications set is_read = true where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_delete_notification(p_token text, p_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'notifications');
  if p_id is null then
    delete from public.notifications;
  else
    delete from public.notifications where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 9.13 Staff & Activity Log
create or replace function public.admin_list_staff(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'staff');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', st.id, 'username', st.username, 'full_name', st.full_name,
      'phone', st.phone, 'permissions', st.permissions, 'is_active', st.is_active,
      'last_login_at', st.last_login_at, 'created_at', st.created_at,
      'actions_count', (select count(*)::integer from public.activity_log al where al.staff_id = st.id)
    ) order by st.created_at desc)
    from public.staff st
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_save_staff(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_id uuid := nullif(btrim(coalesce(p_payload->>'id', '')), '')::uuid;
  v_username text := lower(btrim(coalesce(p_payload->>'username', '')));
  v_full_name text := btrim(coalesce(p_payload->>'full_name', ''));
  v_pass text := coalesce(p_payload->>'password', '');
  v_st public.staff;
begin
  v_session := public._require_session(p_token, 'staff');

  if v_username = '' or v_full_name = '' then
    raise exception 'اسم المستخدم والاسم الكامل مطلوبان.' using errcode = '22023';
  end if;
  if v_username = 'admin' then
    raise exception 'اسم المستخدم admin محجوز للمدير الرئيسي.' using errcode = '22023';
  end if;

  if v_id is null then
    if length(v_pass) < 4 then
      raise exception 'كلمة سر الموظف يجب أن تكون 4 أحرف/أرقام على الأقل.' using errcode = '22023';
    end if;

    insert into public.staff (username, full_name, phone, password_hash, permissions, is_active)
    values (
      v_username, v_full_name, btrim(coalesce(p_payload->>'phone', '')),
      crypt(v_pass, gen_salt('bf', 10)),
      coalesce(p_payload->'permissions', '{}'::jsonb),
      coalesce((p_payload->>'is_active')::boolean, true)
    )
    returning * into v_st;

    perform public._log_activity(v_session, 'staff.create', 'staff', v_st.id::text, jsonb_build_object('username', v_st.username));
  else
    update public.staff
    set
      username = v_username,
      full_name = v_full_name,
      phone = btrim(coalesce(p_payload->>'phone', phone)),
      password_hash = case when length(v_pass) >= 4 then crypt(v_pass, gen_salt('bf', 10)) else password_hash end,
      permissions = case when p_payload ? 'permissions' then coalesce(p_payload->'permissions', permissions) else permissions end,
      is_active = case when p_payload ? 'is_active' then coalesce((p_payload->>'is_active')::boolean, is_active) else is_active end
    where id = v_id
    returning * into v_st;

    -- Keep active session permissions in sync
    update public.admin_sessions
    set permissions = v_st.permissions, actor_name = v_st.full_name
    where staff_id = v_st.id;

    perform public._log_activity(v_session, 'staff.update', 'staff', v_st.id::text, jsonb_build_object('username', v_st.username));
  end if;

  return jsonb_build_object(
    'id', v_st.id, 'username', v_st.username, 'full_name', v_st.full_name,
    'phone', v_st.phone, 'permissions', v_st.permissions, 'is_active', v_st.is_active,
    'last_login_at', v_st.last_login_at, 'created_at', v_st.created_at
  );
end;
$$;

create or replace function public.admin_delete_staff(p_token text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'staff');
  delete from public.staff where id = p_id;
  perform public._log_activity(v_session, 'staff.delete', 'staff', p_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_get_activity_log(
  p_token text,
  p_staff_id uuid default null,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(50, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_total integer;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'staff');

  select count(*)::integer into v_total
  from public.activity_log al
  where (p_staff_id is null or al.staff_id = p_staff_id);

  select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into v_items
  from (
    select id, actor_type, staff_id, actor_name, action, entity_type, entity_id, details, created_at
    from public.activity_log al
    where (p_staff_id is null or al.staff_id = p_staff_id)
    order by al.created_at desc
    limit v_limit offset v_offset
  ) r;

  return jsonb_build_object('items', v_items, 'total', v_total, 'has_more', (v_offset + v_limit) < v_total);
end;
$$;

-- 9.14 Profit & Sales Reports (uses order-time price & cost snapshots)
create or replace function public.admin_get_profit_report(
  p_token text,
  p_date_from timestamptz default null,
  p_date_to timestamptz default null,
  p_include_cancelled boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_totals jsonb;
  v_by_status jsonb;
  v_top_products jsonb;
  v_daily jsonb;
begin
  v_session := public._require_session(p_token, 'reports');

  select jsonb_build_object(
    'orders_count', count(*)::integer,
    'subtotal', coalesce(sum(o.subtotal), 0),
    'discount_total', coalesce(sum(o.discount_amount), 0),
    'shipping_total', coalesce(sum(o.shipping_fee), 0),
    'gross_sales', coalesce(sum(o.total), 0),
    'net_sales', coalesce(sum(o.subtotal - o.discount_amount), 0),
    'total_cost', coalesce(sum(o.total_cost), 0),
    'net_profit', coalesce(sum((o.subtotal - o.discount_amount) - o.total_cost), 0),
    'items_sold', coalesce((select sum(oi.quantity)::integer from public.order_items oi join public.orders oo on oo.id = oi.order_id
                            where (p_date_from is null or oo.created_at >= p_date_from)
                              and (p_date_to is null or oo.created_at <= p_date_to)
                              and (p_include_cancelled or oo.status <> 'cancelled')), 0)
  ) into v_totals
  from public.orders o
  where (p_date_from is null or o.created_at >= p_date_from)
    and (p_date_to is null or o.created_at <= p_date_to)
    and (p_include_cancelled or o.status <> 'cancelled');

  select coalesce(jsonb_agg(jsonb_build_object(
    'status', s.status, 'orders_count', s.cnt, 'total', s.tot
  )), '[]'::jsonb) into v_by_status
  from (
    select o.status, count(*)::integer as cnt, coalesce(sum(o.total), 0) as tot
    from public.orders o
    where (p_date_from is null or o.created_at >= p_date_from)
      and (p_date_to is null or o.created_at <= p_date_to)
    group by o.status
  ) s;

  select coalesce(jsonb_agg(jsonb_build_object(
    'product_name', t.product_name, 'product_code', t.product_code,
    'quantity', t.qty, 'revenue', t.rev, 'cost', t.cst, 'profit', t.rev - t.cst
  )), '[]'::jsonb) into v_top_products
  from (
    select oi.product_name, oi.product_code,
           sum(oi.quantity)::integer as qty,
           sum(oi.line_total) as rev,
           sum(oi.line_cost) as cst
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where (p_date_from is null or o.created_at >= p_date_from)
      and (p_date_to is null or o.created_at <= p_date_to)
      and (p_include_cancelled or o.status <> 'cancelled')
    group by oi.product_name, oi.product_code
    order by rev desc
    limit 10
  ) t;

  select coalesce(jsonb_agg(jsonb_build_object(
    'day', d.day, 'orders_count', d.cnt, 'net_sales', d.sales, 'cost', d.cost, 'profit', d.sales - d.cost
  ) order by d.day), '[]'::jsonb) into v_daily
  from (
    select date_trunc('day', o.created_at)::date as day,
           count(*)::integer as cnt,
           coalesce(sum(o.subtotal - o.discount_amount), 0) as sales,
           coalesce(sum(o.total_cost), 0) as cost
    from public.orders o
    where (p_date_from is null or o.created_at >= p_date_from)
      and (p_date_to is null or o.created_at <= p_date_to)
      and (p_include_cancelled or o.status <> 'cancelled')
    group by date_trunc('day', o.created_at)::date
  ) d;

  return jsonb_build_object(
    'summary', v_totals,
    'by_status', v_by_status,
    'top_products', v_top_products,
    'daily', v_daily
  );
end;
$$;

-- 9.15 Reviews Moderation
create or replace function public.admin_list_reviews(
  p_token text,
  p_approved boolean default null,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_limit integer := least(50, greatest(1, coalesce(p_page_size, 20)));
  v_offset integer := (v_page - 1) * v_limit;
  v_total integer;
  v_items jsonb;
begin
  v_session := public._require_session(p_token, 'reviews');

  select count(*)::integer into v_total
  from public.reviews r
  where (p_approved is null or r.is_approved = p_approved);

  select coalesce(jsonb_agg(row_json), '[]'::jsonb) into v_items
  from (
    select jsonb_build_object(
      'id', r.id, 'product_id', r.product_id, 'product_name', p.name, 'product_code', p.code,
      'order_number', r.order_number, 'customer_name', r.customer_name,
      'customer_phone', r.customer_phone, 'rating', r.rating, 'comment', r.comment,
      'is_approved', r.is_approved, 'created_at', r.created_at
    ) as row_json
    from public.reviews r
    left join public.products p on p.id = r.product_id
    where (p_approved is null or r.is_approved = p_approved)
    order by r.created_at desc
    limit v_limit offset v_offset
  ) s;

  return jsonb_build_object('items', v_items, 'total', v_total, 'has_more', (v_offset + v_limit) < v_total);
end;
$$;

create or replace function public.admin_moderate_review(p_token text, p_review_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_rev public.reviews;
begin
  v_session := public._require_session(p_token, 'reviews');
  update public.reviews set is_approved = coalesce(p_approve, false)
  where id = p_review_id
  returning * into v_rev;

  if not found then
    raise exception 'التقييم غير موجود.' using errcode = '22023';
  end if;

  perform public._log_activity(v_session, 'review.moderate', 'review', v_rev.id::text, jsonb_build_object('approved', v_rev.is_approved));
  return to_jsonb(v_rev);
end;
$$;

create or replace function public.admin_delete_review(p_token text, p_review_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
begin
  v_session := public._require_session(p_token, 'reviews');
  delete from public.reviews where id = p_review_id;
  perform public._log_activity(v_session, 'review.delete', 'review', p_review_id::text, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end;
$$;

-- 9.16 Apply Demo Images (called by Stage 3 button after uploading to ImgBB)
create or replace function public.admin_apply_demo_images(
  p_token text,
  p_category_images jsonb default '[]'::jsonb,
  p_product_images jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_session public.admin_sessions;
  v_item jsonb;
  v_cats_updated integer := 0;
  v_prods_updated integer := 0;
begin
  v_session := public._require_session(p_token, 'products');

  if jsonb_typeof(p_category_images) = 'array' then
    for v_item in select * from jsonb_array_elements(p_category_images) loop
      update public.categories
      set image_url = coalesce(v_item->>'image_url', image_url),
          thumb_url = coalesce(nullif(v_item->>'thumb_url', ''), v_item->>'image_url', thumb_url)
      where slug = v_item->>'slug' or id::text = v_item->>'id';
      if found then v_cats_updated := v_cats_updated + 1; end if;
    end loop;
  end if;

  if jsonb_typeof(p_product_images) = 'array' then
    for v_item in select * from jsonb_array_elements(p_product_images) loop
      update public.products
      set images = coalesce(v_item->'images', images),
          image_thumbs = coalesce(v_item->'image_thumbs', v_item->'images', image_thumbs)
      where upper(code) = upper(coalesce(v_item->>'code', '')) or id::text = v_item->>'id';
      if found then v_prods_updated := v_prods_updated + 1; end if;
    end loop;
  end if;

  perform public._log_activity(v_session, 'demo_images.apply', 'catalog', 'bulk',
    jsonb_build_object('categories', v_cats_updated, 'products', v_prods_updated));

  return jsonb_build_object('ok', true, 'categories_updated', v_cats_updated, 'products_updated', v_prods_updated);
end;
$$;

-- ============================================================================
-- 10. Row Level Security (RLS) & Explicit GRANT / REVOKE
-- ============================================================================

alter table public.store_settings enable row level security;
alter table public.admin_credentials enable row level security;
alter table public.staff enable row level security;
alter table public.admin_sessions enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_costs enable row level security;
alter table public.governorates enable row level security;
alter table public.payment_methods enable row level security;
alter table public.discount_codes enable row level security;
alter table public.promo_cards enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_log enable row level security;

-- Lock everything down first
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- Public read-only access ONLY to safe storefront tables
grant select on public.store_settings to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_variants to anon, authenticated;
grant select on public.governorates to anon, authenticated;
grant select on public.payment_methods to anon, authenticated;
grant select on public.promo_cards to anon, authenticated;

-- RLS Policies (public SELECT only; zero direct browser INSERT/UPDATE/DELETE)
drop policy if exists p_public_read_settings on public.store_settings;
create policy p_public_read_settings on public.store_settings for select to anon, authenticated using (true);

drop policy if exists p_public_read_categories on public.categories;
create policy p_public_read_categories on public.categories for select to anon, authenticated using (is_active = true);

drop policy if exists p_public_read_products on public.products;
create policy p_public_read_products on public.products for select to anon, authenticated using (is_visible = true);

drop policy if exists p_public_read_variants on public.product_variants;
create policy p_public_read_variants on public.product_variants for select to anon, authenticated
  using (is_active = true and exists (select 1 from public.products p where p.id = product_variants.product_id and p.is_visible = true));

drop policy if exists p_public_read_governorates on public.governorates;
create policy p_public_read_governorates on public.governorates for select to anon, authenticated using (is_active = true);

drop policy if exists p_public_read_payment_methods on public.payment_methods;
create policy p_public_read_payment_methods on public.payment_methods for select to anon, authenticated using (is_active = true);

drop policy if exists p_public_read_promo_cards on public.promo_cards;
create policy p_public_read_promo_cards on public.promo_cards for select to anon, authenticated using (is_active = true);

-- Grant EXECUTE explicitly on allowed RPCs only (internal _* helpers remain REVOKED)
grant execute on function public.get_catalog_version() to anon, authenticated;
grant execute on function public.get_store_bootstrap() to anon, authenticated;
grant execute on function public.list_products(uuid, text, text, text, numeric, numeric, boolean, boolean, boolean, text, integer, integer) to anon, authenticated;
grant execute on function public.get_product_detail(uuid) to anon, authenticated;
grant execute on function public.get_product_reviews(uuid, integer, integer) to anon, authenticated;
grant execute on function public.validate_discount_code(text, numeric) to anon, authenticated;
grant execute on function public.create_order(text, text, text, uuid, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.track_order(text, text) to anon, authenticated;
grant execute on function public.submit_review(uuid, text, text, integer, text) to anon, authenticated;

grant execute on function public.admin_login(text, text) to anon, authenticated;
grant execute on function public.admin_verify_session(text) to anon, authenticated;
grant execute on function public.admin_logout(text) to anon, authenticated;
grant execute on function public.admin_change_password(text, text, text, text) to anon, authenticated;

grant execute on function public.admin_get_dashboard_summary(text) to anon, authenticated;
grant execute on function public.admin_get_settings(text) to anon, authenticated;
grant execute on function public.admin_update_settings(text, jsonb) to anon, authenticated;
grant execute on function public.admin_list_categories(text) to anon, authenticated;
grant execute on function public.admin_save_category(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_category(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_products(text, text, uuid, boolean, integer, integer) to anon, authenticated;
grant execute on function public.admin_get_product_full(text, uuid) to anon, authenticated;
grant execute on function public.admin_save_product(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_product(text, uuid) to anon, authenticated;
grant execute on function public.admin_bulk_delete_all_products(text, text) to anon, authenticated;
grant execute on function public.admin_export_catalog_rows(text) to anon, authenticated;
grant execute on function public.admin_import_catalog_rows(text, jsonb) to anon, authenticated;
grant execute on function public.admin_update_variant_stock(text, uuid, integer) to anon, authenticated;
grant execute on function public.admin_list_low_stock_variants(text, integer) to anon, authenticated;
grant execute on function public.admin_list_barcode_items(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_orders(text, text, text, integer, integer) to anon, authenticated;
grant execute on function public.admin_get_order_detail(text, uuid) to anon, authenticated;
grant execute on function public.admin_update_order_status(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_delete_order(text, uuid) to anon, authenticated;
grant execute on function public.admin_delete_all_orders(text, text) to anon, authenticated;
grant execute on function public.admin_list_governorates(text) to anon, authenticated;
grant execute on function public.admin_save_governorate(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_governorate(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_payment_methods(text) to anon, authenticated;
grant execute on function public.admin_save_payment_method(text, jsonb) to anon, authenticated;
grant execute on function public.admin_list_discount_codes(text) to anon, authenticated;
grant execute on function public.admin_save_discount_code(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_discount_code(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_promo_cards(text) to anon, authenticated;
grant execute on function public.admin_save_promo_card(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_promo_card(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_notifications(text, integer, integer) to anon, authenticated;
grant execute on function public.admin_mark_notifications_read(text, uuid) to anon, authenticated;
grant execute on function public.admin_delete_notification(text, uuid) to anon, authenticated;
grant execute on function public.admin_list_staff(text) to anon, authenticated;
grant execute on function public.admin_save_staff(text, jsonb) to anon, authenticated;
grant execute on function public.admin_delete_staff(text, uuid) to anon, authenticated;
grant execute on function public.admin_get_activity_log(text, uuid, integer, integer) to anon, authenticated;
grant execute on function public.admin_get_profit_report(text, timestamptz, timestamptz, boolean) to anon, authenticated;
grant execute on function public.admin_list_reviews(text, boolean, integer, integer) to anon, authenticated;
grant execute on function public.admin_moderate_review(text, uuid, boolean) to anon, authenticated;
grant execute on function public.admin_delete_review(text, uuid) to anon, authenticated;
grant execute on function public.admin_apply_demo_images(text, jsonb, jsonb) to anon, authenticated;

-- ============================================================================
-- 11. Idempotent Seed Data (Never overwrites existing edits!)
-- ============================================================================

-- 11.1 Store settings
insert into public.store_settings (
  id, store_name, store_tagline, store_description, logo_url, footer_text,
  banner_slides, theme_colors, whatsapp_number, social_links,
  shipping_enabled, free_shipping_threshold, low_stock_threshold, size_guide, return_policy
) values (
  1,
  'ميدو للملابس - Mido Wear',
  'أناقتك الشبابية بتبدأ من هنا',
  'متجر ميدو للملابس — تشكيلة شبابية عصرية من التيشيرتات، السويت شيرتات، البنطلونات، القمصان، الجاكيتات، الأحذية، والإكسسوارات بجودة ممتازة وشحن لجميع محافظات مصر.',
  '/assets/aistudio/________________78d26e13.jpeg',
  'جميع الحقوق محفوظة © متجر ميدو للملابس - Mido Wear',
  '[
    {"id":"slide-1","title":"تشكيلة الموسم الجديدة","subtitle":"قصات شبابية ترند بخامات قطنية فاخرة","cta_text":"تسوق الآن","cta_link":"#products","image_url":"","mobile_image_url":"","bg_color":"#14162B","is_active":true,"sort_order":1},
    {"id":"slide-2","title":"خصومات تصل إلى 30%","subtitle":"اختيارات مميزة لفترة محدودة على كل الأقسام","cta_text":"اكتشف العروض","cta_link":"#trending","image_url":"","mobile_image_url":"","bg_color":"#232645","is_active":true,"sort_order":2},
    {"id":"slide-3","title":"شحن لجميع محافظات مصر","subtitle":"الدفع عند الاستلام أو فودافون كاش أو إنستا باي","cta_text":"اطلب دلوقتي","cta_link":"#categories","image_url":"","mobile_image_url":"","bg_color":"#1B1D36","is_active":true,"sort_order":3}
  ]'::jsonb,
  '{"primary":"#14162B","accent":"#FF5A4E","offer":"#FFC83D","background":"#F7F5F2","surface":"#FFFFFF","text":"#14162B"}'::jsonb,
  '201283460724',
  '{"facebook":"","instagram":"","tiktok":"","whatsapp":"201283460724"}'::jsonb,
  true,
  1500,
  5,
  '{
    "note": "إذا كنت بين مقاسين، نوصي باختيار المقاس الأكبر لراحة أفضل خاصة في القصات الأوفر سايز.",
    "rows": [
      {"size":"S","height_cm":"160 - 168","weight_kg":"50 - 62","chest_cm":"94 - 98"},
      {"size":"M","height_cm":"168 - 175","weight_kg":"62 - 72","chest_cm":"98 - 103"},
      {"size":"L","height_cm":"175 - 182","weight_kg":"72 - 84","chest_cm":"103 - 108"},
      {"size":"XL","height_cm":"180 - 188","weight_kg":"84 - 96","chest_cm":"108 - 114"},
      {"size":"XXL","height_cm":"185 - 195","weight_kg":"96 - 110","chest_cm":"114 - 122"}
    ]
  }'::jsonb,
  E'سياسة الاستبدال والاسترجاع في متجر ميدو للملابس:\n\n1. يحق للعميل معاينة الأوردر عند الاستلام والتأكد من المقاس والخامة.\n2. يمكن الاستبدال أو الاسترجاع خلال 14 يوماً من تاريخ الاستلام بشرط أن يكون المنتج بحالته الأصلية وبالتيكيت الأصلي ولم يُستخدم أو يُغسل.\n3. في حالة وجود عيب صناعة أو خطأ في الأوردر، يتحمل المتجر مصاريف الشحن كاملة.\n4. في حالة الاستبدال بسبب رغبة العميل أو تغيير المقاس، يتحمل العميل مصاريف الشحن فقط.\n5. للتواصل السريع بخصوص الاستبدال أو الاسترجاع يرجى مراسلتنا عبر واتساب المتجر مع ذكر رقم الطلب.'
) on conflict (id) do nothing;

-- 11.2 Default admin credentials (password: 5555 — hashed with bcrypt)
insert into public.admin_credentials (id, password_hash, is_default_password)
values (1, crypt('5555', gen_salt('bf', 10)), true)
on conflict (id) do nothing;

-- 11.3 Payment Methods
insert into public.payment_methods (code, name, account_number, instructions, is_active, sort_order)
values
  ('cod', 'الدفع عند الاستلام', '', 'ادفع نقداً عند استلام طلبك ومعاينته.', true, 1),
  ('vodafone_cash', 'فودافون كاش', '01283460724', 'حوّل إجمالي الطلب على رقم المحفظة ثم أرسل صورة التحويل على واتساب المتجر مع رقم الطلب.', true, 2),
  ('instapay', 'إنستا باي', '01283460724', 'حوّل إجمالي الطلب عبر إنستا باي ثم أرسل إشعار التحويل على واتساب المتجر مع رقم الطلب.', true, 3)
on conflict (code) do nothing;

-- 11.4 All 27 Egyptian Governorates
insert into public.governorates (name, shipping_fee, is_active, sort_order)
values
  ('القاهرة', 55, true, 1),
  ('الجيزة', 55, true, 2),
  ('الإسكندرية', 65, true, 3),
  ('القليوبية', 60, true, 4),
  ('الشرقية', 65, true, 5),
  ('الدقهلية', 65, true, 6),
  ('الغربية', 65, true, 7),
  ('المنوفية', 65, true, 8),
  ('البحيرة', 70, true, 9),
  ('كفر الشيخ', 70, true, 10),
  ('دمياط', 70, true, 11),
  ('بورسعيد', 70, true, 12),
  ('الإسماعيلية', 70, true, 13),
  ('السويس', 70, true, 14),
  ('الفيوم', 75, true, 15),
  ('بني سويف', 75, true, 16),
  ('المنيا', 80, true, 17),
  ('أسيوط', 85, true, 18),
  ('سوهاج', 85, true, 19),
  ('قنا', 90, true, 20),
  ('الأقصر', 90, true, 21),
  ('أسوان', 95, true, 22),
  ('البحر الأحمر', 100, true, 23),
  ('الوادي الجديد', 110, true, 24),
  ('مطروح', 95, true, 25),
  ('شمال سيناء', 110, true, 26),
  ('جنوب سيناء', 105, true, 27)
on conflict (name) do nothing;

-- 11.5 Categories (7 core categories)
insert into public.categories (name, slug, sort_order, is_active)
values
  ('تيشيرتات', 'tshirts', 1, true),
  ('سويت شيرتات', 'sweatshirts', 2, true),
  ('بنطلونات', 'pants', 3, true),
  ('قمصان', 'shirts', 4, true),
  ('جاكيتات', 'jackets', 5, true),
  ('أحذية', 'shoes', 6, true),
  ('إكسسوارات', 'accessories', 7, true)
on conflict (slug) do nothing;

-- 11.6 Demo Products (2 per category = 14 products) + Costs + Variants
-- NOTE: Image URLs start empty and are populated safely via Stage 3's ImgBB demo loader (no invented URLs).
do $$
declare
  v_seed record;
  v_cat_id uuid;
  v_prod_id uuid;
  v_size text;
  v_color text;
  v_hex text;
  v_stock integer;
begin
  for v_seed in
    select * from (values
      ('MW-P0001', 'tshirts', 'تيشيرت أوفر سايز قطن ثقيل', E'خامة قطن مصري 100% عالي الكثافة\nقصة أوفر سايز عصرية مريحة\nطباعة ثابتة لا تتأثر بالغسيل\nمناسب للخروج اليومي والصيف', 490, 349, 195, true, true, true, array['M','L','XL'], array['أسود:#18181B','أبيض:#F8FAFC','بيج:#D6C7B2']),
      ('MW-P0002', 'tshirts', 'تيشيرت بيسك سليم فيت', E'قطن ناعم مسامي مريح طوال اليوم\nرقبة دائرية متماسكة لا ترخي\nسهل التنسيق مع أي بنطلون أو جاكيت', 350, 249, 140, false, true, false, array['S','M','L','XL'], array['كحلي:#1E293B','رمادي:#64748B','زيتي:#4B5542']),
      ('MW-P0003', 'sweatshirts', 'هودي أوفر سايز مبطن ميلتون', E'ميلتون قطن مبطن دافئ وفاخر\nكابيشو مزدوج مع رباط متين\nجيب أمامي واسع وتقفيل عالي الجودة', 790, 599, 340, true, false, true, array['M','L','XL','XXL'], array['رمادي:#94A3B8','أسود:#111827','عنابي:#6B1D2A']),
      ('MW-P0004', 'sweatshirts', 'سويت شيرت كرو نيك كلاسيك', E'قصة شبابية أنيقة مناسبة للجامعة والخروج\nخامة ثابتة لا توبر بعد الغسيل\nأساور وكمر ليكرا عالي المرونة', 650, 479, 270, false, true, false, array['M','L','XL'], array['أخضر غامق:#1F3A30','بيج:#D6C7B2']),
      ('MW-P0005', 'pants', 'بنطلون كارجو شبابي بجيوب جانبية', E'قماش جابردين متين ومريح في الحركة\nجيوب جانبية عملية بغطاء\nكمر مريح ومقاس عصري مضبوط', 750, 549, 310, true, true, true, array['30','32','34','36'], array['زيتي:#4B5542','أسود:#18181B','كاكي:#A69276']),
      ('MW-P0006', 'pants', 'جينز باجي ويد ليج عصري', E'جينز دنيم ثقيل عالي الجودة\nغسلة مودرن جذابة وقصة واسعة ترند\nخياطة مزدوجة تتحمل الاستخدام اليومي', 820, 629, 360, true, false, true, array['30','32','34','36'], array['أزرق فاتح:#6B9AC4','أزرق غامق:#1E3A5F']),
      ('MW-P0007', 'shirts', 'قميص أوكسفورد كاجوال شبابي', E'قماش أوكسفورد فاخر سهل الكي\nمناسب للإطلالات الكاجوال وشبه الرسمية\nأزرار متينة وقصة عصرية متوازنة', 690, 499, 285, false, true, false, array['M','L','XL'], array['أبيض:#F8FAFC','سماوي:#93C5FD','أسود:#18181B']),
      ('MW-P0008', 'shirts', 'قميص كاروه فانيلا شتوي', E'خامة فانيلا ناعمة ودافئة\nيمكن ارتداؤه مفتوحاً فوق تيشيرت بيسك\nألوان ثابتة وعملية جداً', 620, 449, 250, true, false, false, array['M','L','XL','XXL'], array['أحمر وأسود:#991B1B','كحلي ورمادي:#1E293B']),
      ('MW-P0009', 'jackets', 'جاكيت بامبر وتربروف مبطن', E'خامة خارجية مقاومة للرياح والمطر الخفيف\nبطانة داخلية دافئة لشتاء مريح\nسوستة معدنية قوية وجيوب جانبية بسوستة', 1350, 999, 590, true, true, true, array['M','L','XL'], array['أسود:#111827','زيتي:#3F4A3C','كحلي:#14162B']),
      ('MW-P0010', 'jackets', 'جاكيت دينيم كلاسيك أوفر سايز', E'جينز ثقيل بقصة عصرية تليق بكل المواسم\nجيوب أمامية وجانبية عملية\nينسّق بسهولة فوق هودي أو تيشيرت', 1150, 849, 495, false, true, true, array['M','L','XL'], array['أزرق وسط:#3B6E9C','أسود مغسول:#27272A']),
      ('MW-P0011', 'shoes', 'سنيكرز رياضي خفيف مريح', E'نعل طبي مرن يمتص الصدمات\nجزء علوي مهوى مريح للمشي الطويل\nتصميم ستريت وير عصري وجذاب', 1100, 799, 460, true, true, true, array['41','42','43','44','45'], array['أبيض:#F8FAFC','أسود:#18181B']),
      ('MW-P0012', 'shoes', 'كوتشي كاجوال جلد فاخر', E'خامة متينة سهلة التنظيف\nبطانة داخلية مريحة للارتداء اليومي\nيتناسب مع الجينز والبنطلون القماش', 980, 699, 410, false, false, true, array['41','42','43','44'], array['أبيض وكحلي:#E2E8F0','رمادي:#64748B']),
      ('MW-P0013', 'accessories', 'كاب بيسبول قطن مطرز', E'قطن مصري 100% بتطريز متقن\nإمكانية تعديل المقاس من الخلف\nمناسب للخروج والشمس وإطلالات الستريت وير', 250, 169, 85, true, true, false, array['مقاس واحد'], array['أسود:#18181B','بيج:#D6C7B2','كحلي:#14162B']),
      ('MW-P0014', 'accessories', 'شنطة كروس شبابية عملية', E'خامة مقاومة للماء مع سوست متينة\nتقسيم داخلي عملي للموبايل والمحفظة والمفاتيح\nحزام قابل للتعديل لراحة كاملة', 390, 279, 150, false, true, true, array['مقاس واحد'], array['أسود:#18181B','رمادي غامق:#334155'])
    ) as t(code, cat_slug, name, descr, price_before, price_after, cost_price, is_trending, is_new, is_recommended, sizes, colors)
  loop
    select id into v_cat_id from public.categories where slug = v_seed.cat_slug limit 1;
    select id into v_prod_id from public.products where code = v_seed.code limit 1;

    if v_prod_id is null then
      insert into public.products (
        code, category_id, name, description, price_before, price_after,
        is_trending, is_new, is_recommended, is_visible
      ) values (
        v_seed.code, v_cat_id, v_seed.name, v_seed.descr, v_seed.price_before, v_seed.price_after,
        v_seed.is_trending, v_seed.is_new, v_seed.is_recommended, true
      ) returning id into v_prod_id;

      insert into public.product_costs (product_id, cost_price)
      values (v_prod_id, v_seed.cost_price)
      on conflict (product_id) do nothing;

      foreach v_size in array v_seed.sizes loop
        foreach v_color in array v_seed.colors loop
          v_hex := split_part(v_color, ':', 2);
          v_stock := 10;
          if not exists (
            select 1 from public.product_variants
            where product_id = v_prod_id
              and lower(btrim(size)) = lower(btrim(v_size))
              and lower(btrim(color)) = lower(btrim(split_part(v_color, ':', 1)))
          ) then
            insert into public.product_variants (product_id, size, color, color_hex, stock, is_active)
            values (v_prod_id, v_size, split_part(v_color, ':', 1), v_hex, v_stock, true);
          end if;
        end loop;
      end loop;

      perform public._sync_product_aggregates(v_prod_id);
    end if;
  end loop;
end;
$$;

-- Advance product sequence safely past seeded MW-P0014 (never rewinds on re-runs)
do $$
declare
  v_max_num bigint;
  v_cur bigint;
begin
  select coalesce(max(substring(code from 'MW-P([0-9]+)')::bigint), 0)
  into v_max_num
  from public.products
  where code ~ '^MW-P[0-9]+$';

  select last_value into v_cur from public.seq_product_code;
  if v_max_num >= v_cur then
    perform setval('public.seq_product_code', v_max_num, true);
  end if;
end;
$$;

-- Seed 2 clean default promo cards (linked to trending/categories; no fake image URLs)
do $$
declare
  v_tshirt_cat uuid;
  v_jacket_cat uuid;
begin
  select id into v_tshirt_cat from public.categories where slug = 'tshirts' limit 1;
  select id into v_jacket_cat from public.categories where slug = 'jackets' limit 1;

  if not exists (select 1 from public.promo_cards) then
    insert into public.promo_cards (title, subtitle, badge_text, target_type, target_id, cta_text, bg_color, is_active, sort_order)
    values
      ('أقوى تيشيرتات الموسم', 'قصات أوفر سايز وخامات قطن 100%', 'خصم مميز', 'category', v_tshirt_cat, 'تسوق التيشيرتات', '#14162B', true, 1),
      ('جاكيتات ستريت وير', 'تشكيلة شتوية عصرية بأسعار تنافسية', 'وصل حديثاً', 'category', v_jacket_cat, 'تسوق الجاكيتات', '#FF5A4E', true, 2);
  end if;
end;
$$;
