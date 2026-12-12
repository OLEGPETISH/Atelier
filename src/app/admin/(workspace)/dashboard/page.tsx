import { Suspense } from "react";
import { ArrowRight, Clock3, Images, ShieldCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { requireActiveProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";

const statusLabels: Record<string, string> = {
  draft: "Черновик",
  pending: "На проверке",
  published: "Опубликована",
  rejected: "Нужны правки",
  archived: "В архиве",
};

async function AdminDashboardContent() {
  await connection();
  await requireActiveProfile();
  const supabase = await createClient();
  const [pending, published, drafts, recent, teamCount] = await Promise.all([
    supabase.from("work_versions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("work_versions").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("work_versions").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("work_versions").select("id, work_id, version_number, status, created_at, work_translations(locale, title)").order("created_at", { ascending: false }).limit(6),
    supabase.from("team_members").select("id", { count: "exact", head: true }).eq("is_active", true),
  ]);
  const hasDatabaseError = Boolean(pending.error || published.error || drafts.error || recent.error || teamCount.error);

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div><p className="admin-eyebrow">ATELIER BLOOM&CO · ПАНЕЛЬ УПРАВЛЕНИЯ</p><h1>Добрый день.</h1><p>Здесь — последние обновления и состояние портфолио.</p></div>
        <Link className="admin-primary-button" href="/admin/works"><Images size={16} />Открыть работы</Link>
      </header>

      {hasDatabaseError && <div className="admin-inline-notice">Supabase ещё не подключён или миграция базы не применена. Настройте облачный проект, чтобы увидеть данные.</div>}

      <section aria-label="Статистика сайта" className="admin-stat-grid">
        <article className="admin-stat-card"><div><span>На проверке</span><Clock3 size={17} /></div><strong>{pending.count ?? "—"}</strong><small>Работы ждут решения</small></article>
        <article className="admin-stat-card"><div><span>Опубликовано</span><ShieldCheck size={17} /></div><strong>{published.count ?? "—"}</strong><small>Одобренные версии работ</small></article>
        <article className="admin-stat-card"><div><span>Черновики</span><Images size={17} /></div><strong>{drafts.count ?? "—"}</strong><small>Работы в процессе подготовки</small></article>
        <article className="admin-stat-card admin-stat-accent"><div><span>Команда</span><UsersRound size={17} /></div><strong>{teamCount.count ?? "—"}</strong><small>Активные мастера</small></article>
      </section>

      <section className="admin-panel">
        <div className="admin-panel-heading"><div><p className="admin-eyebrow">ПОСЛЕДНИЕ ИЗМЕНЕНИЯ</p><h2>Недавние работы</h2></div><Link href="/admin/works">Все работы<ArrowRight size={15} /></Link></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Работа</th><th>Версия</th><th>Статус</th><th>Создана</th></tr></thead>
            <tbody>
              {(recent.data ?? []).map((work) => {
                const translations = work.work_translations as { locale: string; title: string }[] | null;
                const title = translations?.find((item) => item.locale === "ru")?.title ?? translations?.[0]?.title ?? "Без названия";
                return <tr key={work.id}><td><b>{title}</b><small>{work.work_id.slice(0, 8)}</small></td><td>#{work.version_number}</td><td><span className={`status-pill status-${work.status}`}>{statusLabels[work.status] ?? work.status}</span></td><td>{new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" }).format(new Date(work.created_at))}</td></tr>;
              })}
              {!recent.data?.length && <tr><td className="admin-empty-row" colSpan={4}>{hasDatabaseError ? "Сначала подключите базу данных." : "Пока нет работ. Добавьте первую работу, чтобы начать."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div aria-label="Загрузка обзора" className="admin-loading">Загружаем обзор Atelier Bloom&Co…</div>}>
      <AdminDashboardContent />
    </Suspense>
  );
}
