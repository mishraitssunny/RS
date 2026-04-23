-- Create a function to count total users
-- Run this in your Supabase SQL Editor

create or replace function get_total_users()
returns integer
language plpgsql
security definer
as $$
begin
  return (select count(*) from auth.users);
end;
$$;
