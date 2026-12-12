import { Suspense } from "react";
import { Images } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { requireActiveProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { archivePublishedWork } from "./actions";
import { DeleteWorkForm } from "@/components/admin/delete-work-form";

const labels: Record<string, string> = {
  draft: "Черновик",
  pending: "На проверке",
  published: "Опубликована",
  rejected: "Нужны правки",
  archived: "В архиве",
};

async function AdminWorksContent({ searchParams }: PageProps<"/admin/works">) {
  await connection();
  const profile = await requireActiveProfile();
  const { created, notice } = await searchParams;
  const supabase = await createClient();
  const { data: works, error } = await supabase
    .from("work_versions")
    .select("id, work_id, version_number, status, created_at, work_translations(locale, title)")
    .order("created_at", { ascending: false })
    .limit(50);
  const versionIds = (works ?? []).map((work) => work.id);
  const { data: reviewRows } = versionIds.length
    ? await supabase.from("work_reviews").select("version_id, decision, comment, created_at").in("version_id", versionIds).order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-eyebrow">ПОРТФОЛИО ATELIER BLOOM&CO</p><h1>Работы</h1><p>Черновики, отправленные версии и опубликованные проекты.</p></div>
        <Link className="admin-primary-button" href="/admin/works/new"><span>+</span>Новая работа</Link>
      </header>
      {created === "1" && <p aria-live="polite" className="admin-inline-notice">Черновик сохранён. Он виден команде и пока не опубликован.</p>}
      {notice === "submitted" && <p aria-live="polite" className="admin-inline-notice">Работа отправлена администратору на проверку.</p>}
      {notice === "submit-needs-content" && <p aria-live="polite" className="admin-inline-notice">Для отправки добавьте фото, выберите обложку и укажите русское название.</p>}
      {notice === "archived" && <p aria-live="polite" className="admin-inline-notice">Работа убрана из каталога и помещена в архив.</p>}
      {notice === "archive-error" && <p aria-live="polite" className="form-error">Не удалось убрать работу из каталога. Обновите страницу и попробуйте ещё раз.</p>}
      {notice === "deleted" && <p aria-live="polite" className="admin-inline-notice">Работа и её фотографии удалены.</p>}
      {notice === "delete-error" && <p aria-live="polite" className="form-error">Не удалось удалить работу. Проверьте доступ администратора и применена ли последняя миграция.</p>}
      {notice === "deleted-files-error" && <p aria-live="polite" className="form-error">Запись удалена, но часть файлов не удалось очистить из хранилища. Проверьте Storage в Supabase.</p>}
      {(notice === "submit-error" || notice === "cover-error") && <p aria-live="polite" className="form-error">Не удалось выполнить действие. Обновите страницу и проверьте права доступа.</p>}
      {error && <div className="admin-inline-notice">Не удалось загрузить работы. Проверьте подключение Supabase и примените миграцию базы.</div>}
      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">ВСЕ ЗАПИСИ</p><h2>{works?.length ?? 0} версий</h2></div></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Название</th><th>Версия</th><th>Статус</th><th>Комментарий проверки</th><th>Дата</th><th>Действие</th>{profile.role === "admin" && <th>Удаление</th>}</tr></thead>
            <tbody>
              {(works ?? []).map((work) => {
                const translations = work.work_translations as { locale: string; title: string }[] | null;
                const title = translations?.find((item) => item.locale === "ru")?.title ?? translations?.[0]?.title ?? "Без названия";
                const latestReview = (reviewRows ?? []).find((review) => review.version_id === work.id);
                const canEdit = work.status === "draft" || work.status === "rejected";
                return <tr key={work.id}><td><b>{title}</b><small>{work.work_id.slice(0, 8)}</small></td><td>#{work.version_number}</td><td><span className={`status-pill status-${work.status}`}>{labels[work.status] ?? work.status}</span></td><td className="work-review-comment">{latestReview?.decision === "rejected" ? latestReview.comment : "—"}</td><td>{new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" }).format(new Date(work.created_at))}</td><td>{canEdit ? <Link className="work-edit-link" href={`/admin/works/new?edit=${work.id}`}>Исправить</Link> : work.status === "published" ? <form action={archivePublishedWork}><input name="versionId" type="hidden" value={work.id} /><button className="work-archive-button" type="submit">В архив</button></form> : "—"}</td>{profile.role === "admin" && <td><DeleteWorkForm title={title} workId={work.work_id} /></td>}</tr>;
              })}
              {!works?.length && !error && <tr><td className="admin-empty-row" colSpan={profile.role === "admin" ? 7 : 6}><Images size={24} /><b>Портфолио пока пустое</b><span>Добавьте работу, чтобы начать собирать каталог.</span><Link href="/admin/works/new">Добавить первую работу</Link></td></tr>}
              {error && <tr><td className="admin-empty-row" colSpan={profile.role === "admin" ? 7 : 6}>Не удалось загрузить список работ из Supabase.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function AdminWorksPage(props: PageProps<"/admin/works">) {
  return (
    <Suspense fallback={<div aria-label="Загрузка работ" className="admin-loading">Загружаем портфолио…</div>}>
      <AdminWorksContent {...props} />
    </Suspense>
  );
}
