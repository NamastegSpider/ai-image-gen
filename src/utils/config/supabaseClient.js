import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
// ⚠️ IMPORTANT: Use SERVICE_ROLE_KEY in backend only. Never expose to frontend.

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error("Missing Supabase environment variables");
}

export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false, // we'll handle refresh manually
    persistSession: false, // sessions are stored in DB or frontend localStorage
    detectSessionInUrl: false,
  },
});
