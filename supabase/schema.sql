-- Run in the Supabase SQL editor. Existing scenarios survive repeated setup.
begin;

create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_hash text not null check (owner_hash ~ '^[0-9a-f]{64}$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  workload jsonb not null check (
    jsonb_typeof(workload) = 'object'
    and workload ? 'traffic'
    and jsonb_typeof(workload -> 'traffic') = 'array'
    and jsonb_array_length(workload -> 'traffic') = 24
  ),
  created_at timestamptz not null default now()
);

create index if not exists scenarios_library_recent
  on public.scenarios (owner_hash, created_at desc);

-- The Next.js routes are the only application access path. No browser policies.
alter table public.scenarios enable row level security;
revoke all on table public.scenarios from public, anon, authenticated, service_role;
grant select, insert on table public.scenarios to service_role;

commit;
