"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured, translateWorkFromRussian } from "@/lib/translations/cloudflare-translator";

const schema = z.object({
  name: z.string().trim().min(1, "Введите название категории.").max(160),
  description: z.string().trim().max(1000),
});

function categorySlug(name: string) {
  const slug = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `category-${slug || "new"}-${randomUUID().slice(0, 8)}`;
}

async function localizedRows(name: string, description: string) {
  const rows: { locale: string; name: string; description: string }[] = [{ locale: "ru", name, description }];
  if (isCloudflareTranslatorConfigured()) {
    try {
      const translated = await translateWorkFromRussian(name, description);
      if (translated) rows.push(
        { locale: "ro", name: translated.ro.title, description: translated.ro.description },
        { locale: "en", name: translated.en.title, description: translated.en.description },
      );
    } catch (error) {
      console.error("Atelier category translation failed", error instanceof Error ? error.message : "unknown");
    }
  }
  return rows;
}

export async function createCategory(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = schema.safeParse({ name: formData.get("name"), description: formData.get("description") ?? "" });
  if (!parsed.success) redirect("/admin/categories?notice=invalid");
  const supabase = await createClient();
  const { data: category, error } = await supabase.from("categories")
    .insert({ slug: categorySlug(parsed.data.name), sort_order: 100 })
    .select("id").single();
  if (error || !category) {
    console.error("Atelier category create failed", { code: error?.code });
    redirect("/admin/categories?notice=save-error");
  }
  const { error: translationsError } = await supabase.from("category_translations")
    .insert((await localizedRows(parsed.data.name, parsed.data.description)).map((row) => ({ ...row, category_id: category.id })));
  if (translationsError) {
    await supabase.from("categories").update({ is_active: false }).eq("id", category.id);
    console.error("Atelier category translations failed", { code: translationsError.code });
    redirect("/admin/categories?notice=save-error");
  }
  redirect("/admin/categories?notice=created");
}

export async function saveCategory(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), ...schema.shape }).safeParse({
    id: formData.get("id"), name: formData.get("name"), description: formData.get("description") ?? "",
  });
  if (!parsed.success) redirect("/admin/categories?notice=invalid");
  const supabase = await createClient();
  const rows = await localizedRows(parsed.data.name, parsed.data.description);
  if (rows.length === 1) {
    const { error: staleError } = await supabase.from("category_translations").delete().eq("category_id", parsed.data.id).in("locale", ["ro", "en"]);
    if (staleError) redirect("/admin/categories?notice=save-error");
  }
  const { error } = await supabase.from("category_translations").upsert(
    rows.map((row) => ({ ...row, category_id: parsed.data.id })),
    { onConflict: "category_id,locale" },
  );
  if (error) {
    console.error("Atelier category update failed", { code: error.code });
    redirect("/admin/categories?notice=save-error");
  }
  redirect("/admin/categories?notice=saved");
}

export async function toggleCategory(formData: FormData): Promise<never> {
  await requireAdminProfile();
  const parsed = z.object({ id: z.string().uuid(), active: z.enum(["true", "false"]) }).safeParse({
    id: formData.get("id"), active: formData.get("active"),
  });
  if (!parsed.success) redirect("/admin/categories?notice=invalid");
  const supabase = await createClient();
  const { error } = await supabase.from("categories").update({ is_active: parsed.data.active !== "true" }).eq("id", parsed.data.id);
  if (error) {
    console.error("Atelier category status update failed", { code: error.code });
    redirect("/admin/categories?notice=save-error");
  }
  redirect("/admin/categories?notice=saved");
}
