"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function inviteEditor(formData: FormData): Promise<never> {
  const admin = await requireAdminProfile();
  const email = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!email.success) redirect("/admin/users?notice=invalid");
  try {
    const auth = createAdminClient();
    const { error } = await auth.auth.admin.inviteUserByEmail(email.data, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/admin/set-password`,
      data: { full_name: "" },
    });
    if (error) {
      console.error("Atelier editor invite failed", { adminId: admin.id, message: error.message });
      redirect(error.message.toLowerCase().includes("already") ? "/admin/users?notice=already-registered" : "/admin/users?notice=invite-error");
    }
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    console.error("Atelier editor invite is not configured", { adminId: admin.id });
    redirect("/admin/users?notice=server-key-required");
  }
  redirect("/admin/users?notice=invited");
}

export async function updateEditorAccess(formData: FormData): Promise<never> {
  const admin = await requireAdminProfile();
  const parsed = z.object({ userId: z.string().uuid(), role: z.enum(["admin", "editor"]), active: z.enum(["true", "false"]) }).safeParse({
    userId: formData.get("userId"), role: formData.get("role"), active: formData.get("active"),
  });
  if (!parsed.success) redirect("/admin/users?notice=invalid");
  if (parsed.data.userId === admin.id && (parsed.data.role !== "admin" || parsed.data.active !== "true")) redirect("/admin/users?notice=self-lockout");
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ role: parsed.data.role, is_active: parsed.data.active === "true" }).eq("id", parsed.data.userId);
  if (error) {
    console.error("Atelier user access update failed", { adminId: admin.id, code: error.code });
    redirect("/admin/users?notice=save-error");
  }
  redirect("/admin/users?notice=saved");
}
