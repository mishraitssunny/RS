-- Add 'visible' column to categories table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'categories' AND column_name = 'visible') THEN
        ALTER TABLE categories ADD COLUMN visible BOOLEAN DEFAULT TRUE;
    END IF;
END $$;
