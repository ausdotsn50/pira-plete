-- Places join the change log: an admin adds a matrix landmark that isn't a
-- place yet (UC18), and every change to the data must be traceable (UC24).
alter table change_log drop constraint change_log_entity_check;
alter table change_log add constraint change_log_entity_check
  check (entity in ('route', 'fare_guide', 'place'));
