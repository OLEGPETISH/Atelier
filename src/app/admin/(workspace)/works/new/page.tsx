import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireActiveProfile } from "@/lib/auth/require-profile";
import { WorkDraftForm } from "@/components/admin/work-draft-form";
import { WorkImageUploader } from "@/components/admin/work-image-uploader";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured } from "@/lib/translations/cloudflare-translator";

type Translation = { locale: string; name: string };
type LocalizedItem = { id: string; category_translations?: Translation[]; team_member_translations?: Translation[] };

function chooseName(translations: Translation[] | null | undefined) {
  return translations?.find((translation) => translation.locale === "ru")?.name
    ?? translations?.[0]?.name
    ?? "Без названия";
}

async function NewWorkContent({ searchParams }: { searchParams: Promise<{ work?: string; version?: string; edit?: string; translation?: string; notice?: string }> }) {
  await connection();
  await requireActiveProfile();
  const supabase = await createClient();
  const params = await searchParams;
  if (params.work && params.version && !params.edit) {
    const { data: version } = await supabase.from("work_versions").select("id, work_id, status").eq("id", params.version).maybeSingle();
    if (!version || version.work_id !== params.work || (version.status !== "draft" && version.status !== "rejected")) redirect("/admin/works");
    const { data: images } = await supabase.from("work_images").select("id, draft_path, is_cover, sort_order").eq("version_id", version.id).order("sort_order");
    const paths = (images ?? []).map((image) => image.draft_path);
    const { data: signedImages } = paths.length ? await supabase.storage.from("atelier-drafts").createSignedUrls(paths, 3600) : { data: [] };
    const imageCards = (images ?? []).map((image) => ({
      id: image.id,
      isCover: image.is_cover,
      url: signedImages?.find((item) => item.path === image.draft_path)?.signedUrl ?? null,
    }));
    return <main className="admin-page"><Link className="admin-back-link" href="/admin/works"><ArrowLeft size={15} />К списку работ</Link><header className="admin-page-header"><div><p className="admin-eyebrow">ПОРТФОЛИО ATELIER BLOOM&CO</p><h1>Фотографии работы</h1><p>Добавьте снимки, которые увидят клиенты после проверки и публикации работы.</p></div></header>{params.translation === "ready" ? <p className="admin-inline-notice">Русский текст переведён на румынский и английский.</p> : params.translation === "pending" ? <p className="admin-inline-notice">Черновик сохранён. Автоперевод включится после добавления ключа Cloudflare Workers AI.</p> : null}{params.notice === "cover" && <p className="admin-inline-notice">Обложка работы обновлена.</p>}<WorkImageUploader workId={params.work} versionId={params.version} initialImages={imageCards} /></main>;
  }
  const { data: categories, error: categoriesError } = await supabase
    .from("categories").select("id, category_translations(locale, name)").eq("is_active", true).order("sort_order");

  const categoryOptions = ((categories ?? []) as LocalizedItem[]).map((category) => ({ id: category.id, name: chooseName(category.category_translations) }));
  let initialValues: { workId: string; versionId: string; categoryId: string; masterName: string; title: string; description: string } | undefined;
  if (params.edit) {
    const { data: version } = await supabase.from("work_versions")
      .select("id, work_id, status, category_id, team_member_id, master_name, team_members(team_member_translations(locale, name)), work_translations(locale, title, description)")
      .eq("id", params.edit).maybeSingle();
    if (!version || (version.status !== "draft" && version.status !== "rejected")) redirect("/admin/works");
    const translations = version.work_translations as { locale: string; title: string; description: string }[];
    const russian = translations.find((translation) => translation.locale === "ru");
    const teamTranslations = (version.team_members as unknown as LocalizedItem | null)?.team_member_translations;
    initialValues = {
      workId: version.work_id,
      versionId: version.id,
      categoryId: version.category_id,
      masterName: version.master_name ?? teamTranslations?.find((translation) => translation.locale === "ru")?.name ?? teamTranslations?.[0]?.name ?? "",
      title: russian?.title ?? "",
      description: russian?.description ?? "",
    };
  }

  return (
    <main className="admin-page">
      <Link className="admin-back-link" href="/admin/works"><ArrowLeft size={15} />К списку работ</Link>
      <header className="admin-page-header"><div><p className="admin-eyebrow">ПОРТФОЛИО ATELIER BLOOM&CO</p><h1>{initialValues ? "Исправить работу" : "Новая работа"}</h1><p>{isCloudflareTranslatorConfigured() ? "Введите описание на русском. После сохранения перевод на румынский и английский создастся автоматически." : "Введите описание на русском. Пока переводчик не настроен, в публичной версии будет показан русский текст."}</p></div></header>
      {categoriesError && <p className="admin-inline-notice">Не удалось загрузить категории. Обновите страницу или проверьте подключение Supabase.</p>}
      <WorkDraftForm categories={categoryOptions} initialValues={initialValues} translatorConfigured={isCloudflareTranslatorConfigured()} />
    </main>
  );
}

export default async function NewWorkPage({ searchParams }: { searchParams: Promise<{ work?: string; version?: string; edit?: string; translation?: string; notice?: string }> }) {
  return (
    <Suspense fallback={<div aria-label="Загрузка формы работы" className="admin-loading">Загружаем категории…</div>}>
      <NewWorkContent searchParams={searchParams} />
    </Suspense>
  );
}
