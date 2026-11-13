-- The admin works on the 20 LPTRP routes only (decision 0015): it neither
-- adds nor deletes routes, so nothing needs to tell an added route apart.
alter table routes drop column if exists added_in_admin;
