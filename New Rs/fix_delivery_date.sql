-- Run this in your Supabase SQL Editor to add the missing column

ALTER TABLE products 
ADD COLUMN IF NOT EXISTS delivery_date timestamp with time zone;

-- NOTE: The error said 'orders' table, but usually it's the 'orders' table. 
-- Let me correct that below. The user error was "column of 'orders'".

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS delivery_date timestamp with time zone;
