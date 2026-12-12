import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import { Check, Clock3, X } from "lucide-react";
import { reviewWork } from "./actions";
import { createClient } from "@/lib/supabase/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";

type Translation = { locale: string; title?: string; description?: string; name?: string };
type PendingVersion = { id: string; work_id: string; created_by: string; version_number: number; submitted_at: string | null; category_id: string; team_member_id: string | null };
type ImageRow = { id: string; draft_path: string; is_cover: boolean; sort_order: number };

const notices: Record<string, string> = {
  approved: "Работа опубликована, фотографии перенесены в публичное хранилище.",
  rejected: "Работа возвращена сотруднику с комментарием.",
  "comment-required": "Для отклонения укажите причину, чтобы сотрудник знал, что исправить.",
  "missing-images": "Перед публикацией у работы должно быть фото и одна обложка.",
  "image-copy-error": "Не удалось перенести одно из фото. Работа осталась на проверке.",
  "invalid-image": "В работе найден файл неподдерживаемого типа или размера.",
  "not-pending": "Эта версия уже не находится на проверке.",
  forbidden: "У вашей учётной записи нет прав на это действие.",
  invalid: "Проверьте данные решения и попробуйте снова.",
  "review-error": "Не удалось сохранить решение. Работа осталась на проверке.",
};

function russianName(translations: Translation[] | null | undefined, fallback: string) {
  return translations?.find((item) => item.locale === "ru")?.name
    ?? translations?.[0]?.name
    ?? fallback;
}

async function ModerationContent({ searchParams }: PageProps<"/admin/moderation">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  const noticeCode = Array.isArray(notice) ? notice[0] : notice;
  const supabase = await createClient();
  const { data: pendingRows, error } = await supabase
    .from("work_versions")
    .select("id, work_id, created_by, version_number, submitted_at, category_id, team_member_id")
    .eq("status", "pending")
    .order("submitted_at", { ascending: true })
    .limit(50);

  const versions = (pendingRows ?? []) as unknown as PendingVersion[];
  const versionIds = versions.map((version) => version.id);
  const categoryIds = [...new Set(versions.map((version) => version.category_id))];
  const teamIds = [...new Set(versions.flatMap((version) => version.team_member_id ? [version.team_member_id] : []))];
  const editorIds = [...new Set(versions.map((version) => version.created_by))];
  const [translationResult, imageResult, categoryResult, teamResult, editorResult] = versionIds.length ? await Promise.all([
    supabase.from("work_translations").select("version_id, locale, title, description").in("version_id", versionIds),
    supabase.from("work_images").select("id, version_id, draft_path, is_cover, sort_order").in("version_id", versionIds).order("sort_order"),
    categoryIds.length ? supabase.from("categories").select("id, slug, category_translations(locale, name)").in("id", categoryIds) : Promise.resolve({ data: [], error: null }),
    teamIds.length ? supabase.from("team_members").select("id, team_member_translations(locale, name)").in("id", teamIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("profiles").select("id, full_name").in("id", editorIds),
  ]) : [
    { data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null }, { data: [], error: null },
  ];

  const translations = (translationResult.data ?? []) as unknown as (Translation & { version_id: string })[];
  const images = (imageResult.data ?? []) as unknown as (ImageRow & { version_id: string })[];
  const categories = (categoryResult.data ?? []) as unknown as { id: string; slug: string; category_translations: Translation[] }[];
  const team = (teamResult.data ?? []) as unknown as { id: string; team_member_translations: Translation[] }[];
  const editors = (editorResult.data ?? []) as unknown as { id: string; full_name: string }[];
  const drafts = await Promise.all(versions.map(async (version) => {
    const workImages = images.filter((image) => image.version_id === version.id);
    const { data: signedImages } = workImages.length
      ? await supabase.storage.from("atelier-drafts").createSignedUrls(workImages.map((image) => image.draft_path), 3600)
      : { data: [] };
    const title = translations.find((item) => item.version_id === version.id && item.locale === "ru")?.title ?? "Без названия";
    const description = translations.find((item) => item.version_id === version.id && item.locale === "ru")?.description ?? "";
    const category = categories.find((item) => item.id === version.category_id);
    const member = team.find((item) => item.id === version.team_member_id);
    const editor = editors.find((item) => item.id === version.created_by);
    return {
      ...version,
      title,
      description,
      category: russianName(category?.category_translations, category?.slug ?? "—"),
      member: russianName(member?.team_member_translations, "Не указан"),
      editor: editor?.full_name || "Сотрудник Atelier Bloom&Co",
      images: workImages.map((image) => ({
        id: image.id,
        isCover: image.is_cover,
        url: signedImages?.find((signed) => signed.path === image.draft_path)?.signedUrl ?? null,
      })),
    };
  }));

  return (
    <div className="admin-page">
      <header className="admin-page-header"><div><p className="admin-eyebrow">ПРОВЕРКА ПУБЛИКАЦИЙ</p><h1>Модерация</h1><p>Проверьте русский текст, категорию и фотографии перед тем, как работа станет видна клиентам.</p></div><span className="moderation-count"><Clock3 size={16} />{versions.length} на проверке</span></header>
      {noticeCode && notices[noticeCode] && <p aria-live="polite" className="admin-inline-notice">{notices[noticeCode]}</p>}
      {error && <p className="admin-inline-notice">Не удалось загрузить очередь модерации из Supabase.</p>}
      {!drafts.length && !error && <section className="admin-panel admin-coming-soon"><Check size={28} /><h2>Очередь пуста</h2><p>Здесь появятся отправленные сотрудниками работы.</p></section>}
      <div className="moderation-list">{drafts.map((work) => (
        <article className="admin-panel moderation-card" key={work.id}>
          <header className="moderation-card-header"><div><p className="admin-eyebrow">РАБОТА #{work.work_id.slice(0, 8)} · ВЕРСИЯ {work.version_number}</p><h2>{work.title}</h2></div><span>Автор: {work.editor}</span></header>
          <div className="moderation-meta"><span>{work.category}</span><span>Мастер: {work.member}</span><span>{work.submitted_at ? new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short" }).format(new Date(work.submitted_at)) : "Дата не указана"}</span></div>
          {work.description && <p className="moderation-description">{work.description}</p>}
          <div className="moderation-images">{work.images.map((image, index) => <div className="moderation-image" key={image.id}>{image.url && <Image alt={`Фото ${index + 1}: ${work.title}`} fill sizes="(max-width: 700px) 45vw, 270px" src={image.url} />}<span>{image.isCover ? "Обложка" : `Фото ${index + 1}`}</span></div>)}{!work.images.length && <p className="admin-inline-notice">Нет добавленных фотографий.</p>}</div>
          <div className="moderation-actions">
            <form action={reviewWork} className="moderation-decision-form"><input name="versionId" type="hidden" value={work.id} /><input name="decision" type="hidden" value="rejected" /><label className="admin-field"><span>Причина возврата (обязательно)</span><textarea maxLength={3000} name="comment" placeholder="Опишите, что нужно исправить" required rows={3} /></label><button className="moderation-reject-button" type="submit"><X size={15} />Вернуть на доработку</button></form>
            <form action={reviewWork} className="moderation-approve-form"><input name="versionId" type="hidden" value={work.id} /><input name="decision" type="hidden" value="approved" /><label className="admin-field"><span>Комментарий (необязательно)</span><textarea maxLength={3000} name="comment" placeholder="Комментарий к решению" rows={3} /></label><button className="admin-primary-button" disabled={!work.images.length || work.images.filter((image) => image.isCover).length !== 1} type="submit"><Check size={15} />Одобрить и опубликовать</button></form>
          </div>
        </article>
      ))}</div>
    </div>
  );
}

export default function ModerationPage(props: PageProps<"/admin/moderation">) {
  return <Suspense fallback={<div aria-label="Загрузка очереди" className="admin-loading">Загружаем очередь…</div>}><ModerationContent {...props} /></Suspense>;
}
