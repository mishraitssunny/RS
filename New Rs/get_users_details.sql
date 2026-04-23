-- Create a function to fetch user details securely
-- Run this in your Supabase SQL Editor

create or replace function get_users_details()
returns table (
  id uuid,
  email varchar,
  raw_user_meta_data jsonb,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
security definer
as $$
begin
  return query
  select 
    au.id,
    au.email::varchar,
    au.raw_user_meta_data,
    au.created_at,
    au.last_sign_in_at
  from auth.users au
  order by au.created_at desc;
end;
$$;
