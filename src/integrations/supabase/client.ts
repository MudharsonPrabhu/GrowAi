import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// Read from environment variables (set in .env file with VITE_ prefix)
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://slbqnybgobzejsdkollv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsYnFueWJnb2J6ZWpzZGtvbGx2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MDI5NTAsImV4cCI6MjA4MzE3ODk1MH0.hGWpfqjqlEXV0uSKuR7j3o9sCEJiEvNrDKS6R6JM3mE";

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  }
});