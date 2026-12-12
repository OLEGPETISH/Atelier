"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string };

const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

export async function signIn(
  _previousState: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) return { error: "Проверьте адрес электронной почты и пароль." };

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
  if (signInError) return { error: "Не удалось войти. Проверьте данные и попробуйте ещё раз." };

  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (typeof userId !== "string") {
    await supabase.auth.signOut();
    return { error: "Не удалось проверить учётную запись." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("is_active, role")
    .eq("id", userId)
    .maybeSingle();

  if (
    profileError ||
    !profile?.is_active ||
    (profile.role !== "admin" && profile.role !== "editor")
  ) {
    await supabase.auth.signOut();
    return { error: "Доступ не активирован. Обратитесь к администратору Atelier Bloom&Co." };
  }

  redirect("/admin/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
