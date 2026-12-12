// Supabase & Shop Configuration
// Replace SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY with values from:
// Supabase Dashboard -> Project Settings -> API Keys (use the Publishable key, never the Secret key!)

export const SUPABASE_CONFIG = {
  // Example: "https://nrucaxtbmpjpvpkzxdpb.supabase.co"
  url: "https://drupvcuunolgwdirgkeq.supabase.co",
  // Example: "sb_publishable_..." (or legacy anon public key)
  publishableKey: "sb_publishable_dKAIQjud8Q8zLXwNF-aqyg_t-H7m2A6",
};

// Default shop contact details used before Supabase shop_settings is configured
export const DEFAULT_SHOP_SETTINGS = {
  shop_name: "Jersey Wallah",
  owner_name: "Samrat Sasamal",
  tagline: "Football Jerseys, Cricket Kits & Match Jackets — Direct Owner Delivery",
  currency_symbol: "₹",
  whatsapp_number: "918777877929",
  phone_display: "+91 8777877929",
  delivery_note: "Hand-delivered directly by Samrat Sasamal. Cash on Delivery & UPI accepted.",
};
