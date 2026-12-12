import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AdminProfile = {
  id: string;
  full_name: string;
  role: "admin" | "editor";
  is_active: boolean;
};

export async function requireActiveProfile(): Promise<AdminProfile> {
  if (!isSupabaseConfigured()) redirect("/admin/login?setup=1");

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (typeof userId !== "string") redirect("/admin/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (
    error ||
    !profile ||
    !profile.is_active ||
    (profile.role !== "admin" && profile.role !== "editor")
  ) {
    redirect("/admin/login?access=denied");
  }

  return profile as AdminProfile;
}

export async function requireAdminProfile() {
  const profile = await requireActiveProfile();
  if (profile.role !== "admin") redirect("/admin/dashboard");
  return profile;
}
