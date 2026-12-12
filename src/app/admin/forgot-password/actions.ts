"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ResetRequestState = { sent?: boolean; email?: string; error?: string };

const emailSchema = z.string().trim().email().max(254);

export async function requestPasswordReset(
  _previousState: ResetRequestState,
  formData: FormData,
): Promise<ResetRequestState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Введите корректный адрес электронной почты." };

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const redirectTo = new URL("/admin/set-password", siteUrl).toString();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo });
  if (error) {
    // Keep credentials and the submitted address out of server logs.
    console.error("Password recovery email request failed", {
      name: error.name,
      status: error.status,
      code: "code" in error ? error.code : undefined,
      message: error.message
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
        .replace(/(password|authorization|secret|token)\s*[:=]\s*\S+/gi, "$1=[redacted]"),
    });
    return { error: "Не удалось отправить письмо. Подождите немного и попробуйте снова." };
  }

  // Keep the response the same for existing and unknown emails.
  return { sent: true, email: parsed.data };
}
