"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured, translateWorkFromRussian } from "@/lib/translations/cloudflare-translator";

const schema = z.object({ title: z.string().trim().min(1).max(180), description: z.string().trim().max(3000) });

async function translations(title: string, description: string) {
  const rows: { locale: string; title: string; description: string }[] = [{ locale: "ru", title, description }];
  if (isCloudflareTranslatorConfigured()) {
    try {
      const result = await translateWorkFromRussian(title, description);
      if (result) rows.push({ locale: "ro", ...result.ro }, { locale: "en", ...result.en });
    } catch (error) {
      console.error("Atelier service translation failed", error instanceof Error ? error.message : "unknown");
    }
  }
  return rows;
}

function slug(title: string) {
  const base = title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "service";
  return `service-${base}-${randomUUID().slice(0, 8)}`;
}

export async function createService(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = schema.safeParse({ title: formData.get("title"), description: formData.get("description") ?? "" });
  if (!parsed.success) redirect("/admin/services?notice=invalid");
  const supabase = await createClient();
  const { data: service, error } = await supabase.from("services").insert({ slug: slug(parsed.data.title), sort_order: 100 }).select("id").single();
  if (error || !service) redirect("/admin/services?notice=save-error");
  const { error: translationError } = await supabase.from("service_translations").insert((await translations(parsed.data.title, parsed.data.description)).map((row) => ({ ...row, service_id: service.id })));
  if (translationError) {
    await supabase.from("services").update({ is_active: false }).eq("id", service.id);
    console.error("Atelier service translation write failed", { code: translationError.code });
    redirect("/admin/services?notice=save-error");
  }
  redirect("/admin/services?notice=created");
}

export async function saveService(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), ...schema.shape }).safeParse({ id: formData.get("id"), title: formData.get("title"), description: formData.get("description") ?? "" });
  if (!parsed.success) redirect("/admin/services?notice=invalid");
  const supabase = await createClient();
  const rows = await translations(parsed.data.title, parsed.data.description);
  if (rows.length === 1) {
    const { error: staleError } = await supabase.from("service_translations").delete().eq("service_id", parsed.data.id).in("locale", ["ro", "en"]);
    if (staleError) redirect("/admin/services?notice=save-error");
  }
  const { error } = await supabase.from("service_translations").upsert(rows.map((row) => ({ ...row, service_id: parsed.data.id })), { onConflict: "service_id,locale" });
  if (error) {
    console.error("Atelier service update failed", { code: error.code });
    redirect("/admin/services?notice=save-error");
  }
  redirect("/admin/services?notice=saved");
}

export async function toggleService(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), active: z.enum(["true", "false"]) }).safeParse({ id: formData.get("id"), active: formData.get("active") });
  if (!parsed.success) redirect("/admin/services?notice=invalid");
  const supabase = await createClient();
  const { error } = await supabase.from("services").update({ is_active: parsed.data.active !== "true" }).eq("id", parsed.data.id);
  if (error) {
    console.error("Atelier service status update failed", { code: error.code });
    redirect("/admin/services?notice=save-error");
  }
  redirect("/admin/services?notice=saved");
}
