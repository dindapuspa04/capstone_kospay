import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "./server";

export function supabaseAdmin() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && serviceKey.trim() !== "") {
    return createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceKey.trim()
    );
  }
  return supabaseServer();
}

