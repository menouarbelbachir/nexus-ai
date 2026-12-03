
-- NEXUS AI V2 schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 cost_dzd numeric(14,2) not null default 0 check(cost_dzd>=0),
 sell_price_dzd numeric(14,2) not null default 0 check(sell_price_dzd>=0),
 shipping_dzd numeric(14,2) not null default 0,
 ad_cost_dzd numeric(14,2) not null default 0,
 returns_allowance_dzd numeric(14,2) not null default 0,
 estimated_margin_dzd numeric(14,2) not null default 0,
 notes text,
 created_at timestamptz not null default now()
);

create table if not exists public.agent_runs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 agent_type text not null check(agent_type in ('market','product','creative','finance','ceo')),
 prompt text not null,
 language text not null default 'ar' check(language in ('ar','fr','en')),
 status text not null default 'completed' check(status in ('queued','running','completed','failed','needs_review')),
 output jsonb,
 error text,
 created_at timestamptz not null default now()
);

create index if not exists products_user_created_idx
on public.products(user_id,created_at desc);

create index if not exists agent_runs_user_created_idx
on public.agent_runs(user_id,created_at desc);

alter table public.products enable row level security;
alter table public.agent_runs enable row level security;

drop policy if exists "Users manage own products" on public.products;

create policy "Users manage own products"
on public.products for all to authenticated
using (auth.uid()=user_id)
with check (auth.uid()=user_id);

drop policy if exists "Users read own agent runs" on public.agent_runs;

create policy "Users read own agent runs"
on public.agent_runs for select to authenticated
using (auth.uid()=user_id);

-- Agent rows are inserted by the Edge Function using the service role;
-- do not grant direct browser inserts.
