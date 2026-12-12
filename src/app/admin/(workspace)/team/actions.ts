"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured, translateWorkFromRussian } from "@/lib/translations/cloudflare-translator";

const schema = z.object({ name: z.string().trim().min(1).max(160), specialization: z.string().trim().max(240), description: z.string().trim().max(2000) });
async function localized(name: string, specialization: string, description: string) {
  const rows: { locale: string; name: string; specialization: string; description: string }[] = [{ locale: "ru", name, specialization, description }];
  if (isCloudflareTranslatorConfigured()) try {
    const result = await translateWorkFromRussian(`${name}\n${specialization}`, description);
    if (result) rows.push(
      { locale: "ro", name: result.ro.title.split("\n")[0] ?? result.ro.title, specialization: result.ro.title.split("\n").slice(1).join("\n"), description: result.ro.description },
      { locale: "en", name: result.en.title.split("\n")[0] ?? result.en.title, specialization: result.en.title.split("\n").slice(1).join("\n"), description: result.en.description },
    );
  } catch (error) { console.error("Atelier team translation failed", error instanceof Error ? error.message : "unknown"); }
  return rows;
}

export async function createTeamMember(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = schema.safeParse({ name: formData.get("name"), specialization: formData.get("specialization") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) redirect("/admin/team?notice=invalid");
  const supabase = await createClient();
  const { data: member, error } = await supabase.from("team_members").insert({ sort_order: 100 }).select("id").single();
  if (error || !member) redirect("/admin/team?notice=save-error");
  const { error: translationError } = await supabase.from("team_member_translations").insert((await localized(parsed.data.name, parsed.data.specialization, parsed.data.description)).map((row) => ({ ...row, team_member_id: member.id })));
  if (translationError) {
    await supabase.from("team_members").update({ is_active: false }).eq("id", member.id);
    console.error("Atelier team member create failed", { code: translationError.code });
    redirect("/admin/team?notice=save-error");
  }
  redirect(`/admin/team?member=${member.id}&notice=created`);
}

export async function saveTeamMember(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), ...schema.shape }).safeParse({ id: formData.get("id"), name: formData.get("name"), specialization: formData.get("specialization") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) redirect("/admin/team?notice=invalid");
  const supabase = await createClient();
  const rows = await localized(parsed.data.name, parsed.data.specialization, parsed.data.description);
  if (rows.length === 1) {
    const { error: staleError } = await supabase.from("team_member_translations").delete().eq("team_member_id", parsed.data.id).in("locale", ["ro", "en"]);
    if (staleError) redirect("/admin/team?notice=save-error");
  }
  const { error } = await supabase.from("team_member_translations").upsert(rows.map((row) => ({ ...row, team_member_id: parsed.data.id })), { onConflict: "team_member_id,locale" });
  if (error) {
    console.error("Atelier team member update failed", { code: error.code });
    redirect("/admin/team?notice=save-error");
  }
  redirect("/admin/team?notice=saved");
}

export async function saveTeamPhoto(formData: FormData): Promise<never> {
  const admin = await requireAdminProfile();
  const parsed = z.object({ memberId: z.string().uuid(), path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/i) }).safeParse({ memberId: formData.get("memberId"), path: formData.get("path") });
  if (!parsed.success || parsed.data.path.split("/")[0] !== parsed.data.memberId) redirect("/admin/team?notice=invalid");
  const supabase = await createClient();
  const { data: member } = await supabase.from("team_members").select("photo_path").eq("id", parsed.data.memberId).maybeSingle();
  if (!member) redirect("/admin/team?notice=save-error");
  const { error } = await supabase.from("team_members").update({ photo_path: parsed.data.path, updated_at: new Date().toISOString() }).eq("id", parsed.data.memberId);
  if (error) {
    console.error("Atelier team photo metadata update failed", { adminId: admin.id, code: error.code });
    redirect("/admin/team?notice=save-error");
  }
  if (member.photo_path && member.photo_path !== parsed.data.path) await supabase.storage.from("atelier-team").remove([member.photo_path]);
  redirect(`/admin/team?member=${parsed.data.memberId}&notice=photo`);
}

export async function toggleTeamMember(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), active: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), active: formData.get("active") });
  if (!parsed.success) redirect("/admin/team?notice=invalid");
  const supabase = await createClient();
  const { error } = await supabase.from("team_members").update({ is_active: parsed.data.active !== "true" }).eq("id", parsed.data.id);
  if (error) {
    console.error("Atelier team member status update failed", { code: error.code });
    redirect("/admin/team?notice=save-error");
  }
  redirect("/admin/team?notice=saved");
}

