alter table runs
  alter column response_body type text
  using case when response_body is null then null else encode(response_body, 'escape') end;

alter table runs
  add constraint runs_status_code_range
  check (status_code is null or status_code between 100 and 599);

alter table runs
  alter column trigger_type set default 'manual';

create index if not exists idx_runs_created_at
  on runs(created_at desc);
create index if not exists idx_runs_passed_created_at
  on runs(passed, created_at desc);
create index if not exists idx_runs_status_created_at
  on runs(status_code, created_at desc);

insert into pingwise_migrations (version)
values ('202612230005_phase4_history')
on conflict (version) do nothing;
