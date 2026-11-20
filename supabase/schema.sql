-- AI Storefront Generator — database schema
-- Run once: Supabase dashboard → SQL Editor → New query → paste → Run.

-- One row per generated storefront (draft or published).
create table if not exists stores (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,              -- public URL: /s/<slug>
  edit_token  text not null,                     -- secret in the creator's edit link (no login needed)
  source      text not null check (source in ('instagram', 'description')),
  ig_handle   text,
  input       jsonb not null default '{}'::jsonb, -- raw creator input + scraped IG signals
  content     jsonb not null,                    -- bio, products (format, price INR, rationale, description), theme
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Page analytics: views of the public page and clicks on product buttons.
create table if not exists events (
  id          bigint generated always as identity primary key,
  store_id    uuid not null references stores(id) on delete cascade,
  type        text not null check (type in ('view', 'click')),
  product_id  text,
  created_at  timestamptz not null default now()
);

create index if not exists events_store_idx on events (store_id, type);

-- Lock both tables down: only the server (secret key) reads and writes.
-- The browser never talks to the database directly.
alter table stores enable row level security;
alter table events enable row level security;

-- This project doesn't auto-expose new tables to the API, so grant the
-- server role (secret key) access explicitly, then refresh the API cache.
grant usage on schema public to service_role;
grant all on table public.stores, public.events to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
