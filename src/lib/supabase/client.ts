"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

type BrowserClientOptions = {
  auth?: { detectSessionInUrl?: boolean };
};

export function createClient(options?: BrowserClientOptions) {
  const { url, publishableKey } = getSupabasePublicEnv();
  return createBrowserClient(url, publishableKey, options);
}
