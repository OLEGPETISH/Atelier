"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";

const phone = z.string().trim().max(32).regex(/^[+\d\s().-]*$/, "Укажите телефон цифрами.");
const schema = z.object({
  phone,
  whatsapp: z.string().trim().max(32).regex(/^\d*$/, "Для WhatsApp укажите цифры с кодом страны без плюса."),
  telegram: z.string().trim().max(100).regex(/^(?:@?[a-zA-Z0-9_]{5,32}|https:\/\/t\.me\/(?:[a-zA-Z0-9_]{5,32}|\+\d{5,20}))?$/, "Введите имя Telegram или ссылку t.me."),
  address: z.string().trim().max(300),
  hours: z.string().trim().max(300),
});

export async function saveSiteContacts(formData: FormData): Promise<never> {
  const admin = await requireAdminProfile();
  const parsed = schema.safeParse({
    phone: formData.get("phone") ?? "", whatsapp: formData.get("whatsapp") ?? "",
    telegram: formData.get("telegram") ?? "", address: formData.get("address") ?? "",
    hours: formData.get("hours") ?? "",
  });
  if (!parsed.success) redirect("/admin/settings?notice=invalid");
  const supabase = await createClient();
  const { error } = await supabase.from("site_settings").upsert({
    setting_key: "contacts", setting_value: parsed.data, is_public: true, updated_by: admin.id,
  }, { onConflict: "setting_key" });
  if (error) {
    console.error("Atelier contact settings update failed", { code: error.code });
    redirect("/admin/settings?notice=save-error");
  }
  redirect("/admin/settings?notice=saved");
}
