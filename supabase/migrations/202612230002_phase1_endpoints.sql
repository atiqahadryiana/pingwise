alter table endpoints
  alter column name set not null,
  alter column url set not null,
  alter column headers set default '{}'::jsonb,
  alter column headers set not null;

alter table endpoints
  add constraint endpoints_headers_object
  check (jsonb_typeof(headers) = 'object');

alter table endpoints
  add constraint endpoints_body_json
  check (body is null or jsonb_typeof(body) in ('object', 'array'));

alter table endpoints
  add constraint endpoints_name_not_blank
  check (btrim(name) <> '');

alter table endpoints
  add constraint endpoints_url_not_blank
  check (btrim(url) <> '');

insert into pingwise_migrations (version)
values ('202612230002_phase1_endpoints')
on conflict (version) do nothing;
