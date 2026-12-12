"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireActiveProfile, requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured, translateWorkFromRussian } from "@/lib/translations/cloudflare-translator";

export type CreateWorkState = { error?: string };

const draftSchema = z.object({
  categoryId: z.string().uuid("Выберите категорию."),
  masterName: z.string().trim().max(120, "Имя мастера должно быть короче 120 символов."),
  titleRu: z.string().trim().min(1, "Добавьте русское название.").max(180),
  descriptionRu: z.string().trim().max(10000),
});

const transliteration: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ы: "y", э: "e", ю: "yu", я: "ya",
};

function createSlug(title: string) {
  const transliterated = [...title.toLocaleLowerCase("ru")]
    .map((character) => transliteration[character] ?? character)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${transliterated || "work"}-${randomUUID().slice(0, 8)}`;
}

export async function createWorkDraft(
  _previousState: CreateWorkState,
  formData: FormData,
): Promise<CreateWorkState> {
  const parsed = draftSchema.safeParse({
    categoryId: formData.get("categoryId"),
    masterName: formData.get("masterName") ?? "",
    titleRu: formData.get("titleRu"),
    descriptionRu: formData.get("descriptionRu"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте заполненные поля." };
  }

  const profile = await requireActiveProfile();
  const supabase = await createClient();
  const workId = z.string().uuid().safeParse(formData.get("workId"));
  const versionId = z.string().uuid().safeParse(formData.get("versionId"));
  if (workId.success !== versionId.success) return { error: "Не удалось проверить редактируемую работу. Обновите страницу." };

  const stableSlug = createSlug(parsed.data.titleRu);
  const translations = [{
    locale: "ru",
    title: parsed.data.titleRu,
    description: parsed.data.descriptionRu,
    slug: stableSlug,
  }];

  let translationReady = false;
  if (isCloudflareTranslatorConfigured()) {
    try {
      const translated = await translateWorkFromRussian(parsed.data.titleRu, parsed.data.descriptionRu);
      if (translated) {
        translations.push(
          { locale: "ro", ...translated.ro, slug: stableSlug },
          { locale: "en", ...translated.en, slug: stableSlug },
        );
        translationReady = true;
      }
    } catch (translationError) {
      console.error("Atelier work translation failed", {
        profileId: profile.id,
        reason: translationError instanceof Error ? translationError.message : "unknown",
      });
    }
  }

  if (workId.success && versionId.success) {
    const { data: version } = await supabase.from("work_versions")
      .select("id, work_id, status")
      .eq("id", versionId.data)
      .eq("work_id", workId.data)
      .maybeSingle();
    if (!version || (version.status !== "draft" && version.status !== "rejected")) {
      return { error: "Эту работу уже нельзя редактировать. Обновите список работ." };
    }

    const { error: versionError } = await supabase.from("work_versions")
      .update({ category_id: parsed.data.categoryId, team_member_id: null, master_name: parsed.data.masterName || null })
      .eq("id", version.id)
      .in("status", ["draft", "rejected"]);
    if (versionError) {
      console.error("Atelier work edit failed", { code: versionError.code });
      return { error: "Не удалось сохранить категорию или мастера." };
    }

    // Remove previous machine translations before refreshing them so a failed
    // provider request always falls back to the current Russian source text.
    const { error: deleteError } = await supabase.from("work_translations")
      .delete().eq("version_id", version.id).in("locale", ["ro", "en"]);
    if (deleteError) return { error: "Не удалось обновить переводы. Попробуйте ещё раз." };
    const { error: translationError } = await supabase.from("work_translations").upsert(
      translations.map((translation) => ({ ...translation, version_id: version.id })),
      { onConflict: "version_id,locale" },
    );
    if (translationError) {
      console.error("Atelier work text edit failed", { code: translationError.code });
      return { error: "Не удалось сохранить текст. Проверьте его и попробуйте ещё раз." };
    }
    redirect(`/admin/works/new?work=${version.work_id}&version=${version.id}&translation=${translationReady ? "ready" : "pending"}`);
  }

  const { data, error } = await supabase.rpc("create_work_draft", {
    p_category_id: parsed.data.categoryId,
    p_team_member_id: null,
    p_translations: translations,
    p_master_name: parsed.data.masterName || null,
  });

  if (error) {
    console.error("Atelier work draft creation failed", {
      profileId: profile.id,
      code: error.code,
    });
    if (error.code === "23503") return { error: "Выбранная категория или мастер уже недоступны. Обновите страницу и попробуйте снова." };
    return { error: "Не удалось сохранить черновик. Проверьте данные и попробуйте ещё раз." };
  }

  const created = data?.[0];
  if (!created?.work_id || !created?.version_id) return { error: "Черновик создан, но не удалось открыть добавление фотографий. Перейдите в список работ и откройте черновик." };
  redirect(`/admin/works/new?work=${created.work_id}&version=${created.version_id}&translation=${translationReady ? "ready" : "pending"}`);
}

export async function submitWorkForReview(formData: FormData): Promise<never> {
  const parsedId = z.string().uuid().safeParse(formData.get("versionId"));
  if (!parsedId.success) redirect("/admin/works?notice=submit-error");

  await requireActiveProfile();
  const supabase = await createClient();
  const { data: version } = await supabase
    .from("work_versions")
    .select("id, status")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (!version || (version.status !== "draft" && version.status !== "rejected")) {
    redirect("/admin/works?notice=submit-error");
  }

  const [{ data: translations }, { data: images }] = await Promise.all([
    supabase.from("work_translations").select("locale, title").eq("version_id", version.id),
    supabase.from("work_images").select("id, is_cover").eq("version_id", version.id),
  ]);
  const hasRussianTitle = translations?.some((translation) => translation.locale === "ru" && translation.title.trim());
  const coverCount = images?.filter((image) => image.is_cover).length ?? 0;
  if (!hasRussianTitle || !images?.length || coverCount !== 1) {
    redirect("/admin/works?notice=submit-needs-content");
  }

  const { data: updated, error } = await supabase
    .from("work_versions")
    .update({ status: "pending" })
    .eq("id", version.id)
    .in("status", ["draft", "rejected"])
    .select("id")
    .maybeSingle();
  if (error || !updated) {
    console.error("Atelier work submission failed", { code: error?.code });
    redirect("/admin/works?notice=submit-error");
  }

  redirect("/admin/works?notice=submitted");
}

export async function setWorkCover(formData: FormData): Promise<never> {
  const parsed = z.object({ versionId: z.string().uuid(), imageId: z.string().uuid(), workId: z.string().uuid() })
    .safeParse({ versionId: formData.get("versionId"), imageId: formData.get("imageId"), workId: formData.get("workId") });
  if (!parsed.success) redirect("/admin/works?notice=cover-error");
  await requireActiveProfile();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_work_cover", {
    p_version_id: parsed.data.versionId,
    p_image_id: parsed.data.imageId,
  });
  if (error) {
    console.error("Atelier work cover update failed", { code: error.code });
    redirect("/admin/works?notice=cover-error");
  }
  redirect(`/admin/works/new?work=${parsed.data.workId}&version=${parsed.data.versionId}&notice=cover`);
}

export async function archivePublishedWork(formData: FormData): Promise<never> {
  const versionId = z.string().uuid().safeParse(formData.get("versionId"));
  if (!versionId.success) redirect("/admin/works?notice=archive-error");

  await requireAdminProfile();
  const supabase = await createClient();
  const { data: version, error: lookupError } = await supabase
    .from("work_versions")
    .select("id, work_id, status")
    .eq("id", versionId.data)
    .maybeSingle();
  if (lookupError || !version || version.status !== "published") {
    redirect("/admin/works?notice=archive-error");
  }

  const { error: archiveError } = await supabase
    .from("work_versions")
    .update({ status: "archived" })
    .eq("id", version.id)
    .eq("status", "published");
  if (archiveError) {
    console.error("Atelier work archive failed", { code: archiveError.code });
    redirect("/admin/works?notice=archive-error");
  }

  const { error: unpublishError } = await supabase
    .from("works")
    .update({ published_version_id: null })
    .eq("id", version.work_id)
    .eq("published_version_id", version.id);
  if (unpublishError) {
    console.error("Atelier work unpublish failed", { code: unpublishError.code });
    redirect("/admin/works?notice=archive-error");
  }

  redirect("/admin/works?notice=archived");
}

export async function deleteWork(formData: FormData): Promise<never> {
  const workId = z.string().uuid().safeParse(formData.get("workId"));
  if (!workId.success) redirect("/admin/works?notice=delete-error");

  await requireAdminProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_delete_work", { p_work_id: workId.data });
  if (error || !data || typeof data !== "object") {
    console.error("Atelier work deletion failed", { code: error?.code });
    redirect("/admin/works?notice=delete-error");
  }

  const paths = data as { draft_paths?: unknown; published_paths?: unknown };
  const draftPaths = Array.isArray(paths.draft_paths) ? paths.draft_paths.filter((path): path is string => typeof path === "string") : [];
  const publishedPaths = Array.isArray(paths.published_paths) ? paths.published_paths.filter((path): path is string => typeof path === "string") : [];
  const [{ error: draftError }, { error: publishedError }] = await Promise.all([
    draftPaths.length ? supabase.storage.from("atelier-drafts").remove(draftPaths) : Promise.resolve({ error: null }),
    publishedPaths.length ? supabase.storage.from("atelier-published").remove(publishedPaths) : Promise.resolve({ error: null }),
  ]);
  if (draftError || publishedError) {
    console.error("Atelier work file cleanup failed", { workId: workId.data, draftCode: draftError?.name, publishedCode: publishedError?.name });
    redirect("/admin/works?notice=deleted-files-error");
  }

  redirect("/admin/works?notice=deleted");
}
