// Supabase Configuration
const SUPABASE_URL = 'https://pfgqvjcbeiymryinkveg.supabase.co';
// Paste your actual Supabase anon key here (from Supabase Dashboard > Settings > API)
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBmZ3F2amNiZWl5bXJ5aW5rdmVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDQ0NzgsImV4cCI6MjA4NDkyMDQ3OH0.AX0h9LCFnZr7JZXCQEfTDjSaNt6Ba6GnyiuntVYPGfs'; // TODO: Replace with your real anon key
const IMGBB_API_KEY = 'YOUR_IMGBB_API_KEY';

// Initialize Supabase client
var supabase = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Helper to check if Supabase is correctly set up
function isSupabaseConfigured() {
    return SUPABASE_URL && SUPABASE_URL.includes('supabase.co') &&
        SUPABASE_KEY && SUPABASE_KEY.length > 20;
}

// Helper to check if ImgBB is set
function isImgBBConfigured() {
    return IMGBB_API_KEY && IMGBB_API_KEY !== 'YOUR_IMGBB_API_KEY';
}

// Legacy helper for the dashboard check
function isConfigured() {
    return isSupabaseConfigured();
}
