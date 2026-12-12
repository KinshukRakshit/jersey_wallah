import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_CONFIG } from "./config.js";

const isValidUrl = (value) =>
  typeof value === "string" &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(value.trim());

export const isSupabaseConfigured = () =>
  isValidUrl(SUPABASE_CONFIG.url) &&
  typeof SUPABASE_CONFIG.publishableKey === "string" &&
  SUPABASE_CONFIG.publishableKey.trim().length > 20;

let clientInstance = null;

/**
 * Returns a singleton Supabase browser client, or null if not yet configured.
 */
export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!clientInstance) {
    clientInstance = createClient(
      SUPABASE_CONFIG.url.trim(),
      SUPABASE_CONFIG.publishableKey.trim(),
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return clientInstance;
}
