create extension if not exists "pgcrypto";

create table if not exists pingwise_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

insert into pingwise_migrations (version)
values ('202612230001_phase0_schema')
on conflict (version) do nothing;

create table if not exists endpoints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  method text not null check (method in ('GET', 'POST', 'PUT', 'DELETE')),
  url text not null,
  headers jsonb not null default '{}'::jsonb,
  body jsonb,
  timeout_ms integer not null default 10000 check (timeout_ms > 0),
  response_size_limit_bytes integer not null default 1048576 check (response_size_limit_bytes > 0),
  webhook_url_ciphertext text,
  webhook_url_nonce text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists environments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists environment_variables (
  id uuid primary key default gen_random_uuid(),
  environment_id uuid not null references environments(id) on delete cascade,
  key text not null,
  value_ciphertext text,
  is_secret boolean not null default false,
  nonce text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (environment_id, key)
);

create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references endpoints(id) on delete cascade,
  environment_id uuid references environments(id) on delete set null,
  status_code integer,
  response_time_ms integer,
  response_body bytea,
  passed boolean,
  trigger_type text not null check (trigger_type in ('manual', 'bulk', 'schedule', 'chain')),
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists assertions (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references endpoints(id) on delete cascade,
  expected_status integer,
  response_field_jsonpath text,
  response_field_expected jsonb,
  response_time_budget_ms integer check (response_time_budget_ms > 0),
  json_schema jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists chain_links (
  id uuid primary key default gen_random_uuid(),
  source_endpoint_id uuid not null references endpoints(id) on delete cascade,
  target_endpoint_id uuid not null references endpoints(id) on delete cascade,
  json_path text not null,
  position integer not null check (position between 1 and 5),
  created_at timestamptz not null default now(),
  unique (source_endpoint_id, target_endpoint_id),
  check (source_endpoint_id <> target_endpoint_id)
);

create table if not exists schedules (
  id uuid primary key default gen_random_uuid(),
  endpoint_id uuid not null references endpoints(id) on delete cascade,
  environment_id uuid references environments(id) on delete set null,
  cron_expression text not null,
  enabled boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_runs_endpoint_created_at
  on runs(endpoint_id, created_at desc);
create index if not exists idx_environment_variables_environment
  on environment_variables(environment_id);
create index if not exists idx_chain_links_source_position
  on chain_links(source_endpoint_id, position);
create index if not exists idx_schedules_enabled
  on schedules(enabled) where enabled;

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger endpoints_set_updated_at before update on endpoints
for each row execute function set_updated_at();
create trigger environments_set_updated_at before update on environments
for each row execute function set_updated_at();
create trigger environment_variables_set_updated_at before update on environment_variables
for each row execute function set_updated_at();
create trigger assertions_set_updated_at before update on assertions
for each row execute function set_updated_at();
create trigger schedules_set_updated_at before update on schedules
for each row execute function set_updated_at();
