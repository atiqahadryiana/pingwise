alter table assertions
  add constraint assertions_expected_status_range
  check (expected_status is null or expected_status between 100 and 599);

alter table assertions
  add constraint assertions_budget_positive
  check (response_time_budget_ms is null or response_time_budget_ms > 0);

create unique index if not exists idx_assertions_endpoint_unique
  on assertions(endpoint_id);

insert into pingwise_migrations (version)
values ('202612230004_phase3_assertions')
on conflict (version) do nothing;
