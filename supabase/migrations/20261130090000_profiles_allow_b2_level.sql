-- Wortly: allow the B2 learning level in profiles.level.
-- The base profiles migration (20261021153000) is already applied and stays immutable; its inline
-- CHECK (level in ('A1', 'A2', 'B1')) is auto-named profiles_level_check. The app's Level type now
-- includes 'B2', so a B2 profile upsert would otherwise be rejected. The new set is a strict superset
-- of the old one, so every existing row stays valid.

alter table public.profiles
  drop constraint if exists profiles_level_check;

alter table public.profiles
  add constraint profiles_level_check
  check (level in ('A1', 'A2', 'B1', 'B2'));
