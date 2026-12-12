import { getSupabaseClient, isSupabaseConfigured } from "./supabase-client.js";

/**
 * Verifies the current browser session against Supabase Auth (getUser)
 * and checks whether the signed-in user is registered in public.shop_admins.
 */
export async function verifyOwnerSession() {
  if (!isSupabaseConfigured()) {
    return { status: "unconfigured", supabase: null, user: null };
  }

  const supabase = getSupabaseClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData?.user) {
    return { status: "unauthenticated", supabase, user: null };
  }

  const { data: adminRow, error: adminError } = await supabase
    .from("shop_admins")
    .select("user_id, email")
    .eq("user_id", userData.user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    return {
      status: "forbidden",
      supabase,
      user: userData.user,
      errorMessage: adminError?.message || "Account is not listed in shop_admins.",
    };
  }

  return { status: "authorized", supabase, user: userData.user, admin: adminRow };
}

/**
 * Enforces protected route access on /admin.
 * Redirects unauthenticated visitors to /login.html.
 */
export async function requireOwnerAuth({ onSignOut } = {}) {
  const result = await verifyOwnerSession();

  if (result.status === "unauthenticated") {
    const target = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.replace(`/login.html?redirect=${target}`);
    return result;
  }

  if (result.supabase) {
    result.supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        if (typeof onSignOut === "function") onSignOut();
        window.location.replace("/login.html");
      }
    });
  }

  return result;
}

export async function signInWithEmailPassword(email, password) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { error: new Error("Supabase is not configured in js/config.js yet.") };
  }
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOutOwner() {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
