alter table public.profiles
  drop constraint if exists profiles_full_name_check;

alter table public.profiles
  add constraint profiles_full_name_check
  check (
    full_name is null
    or char_length(trim(full_name)) between 2 and 200
  );

alter table public.profiles
  drop constraint if exists profiles_phone_check;

alter table public.profiles
  add constraint profiles_phone_check
  check (
    phone is null
    or char_length(trim(phone)) <= 30
  );
