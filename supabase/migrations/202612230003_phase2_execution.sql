insert into pingwise_migrations (version)
values ('202612230003_phase2_execution')
on conflict (version) do nothing;
