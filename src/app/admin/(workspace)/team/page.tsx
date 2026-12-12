import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured } from "@/lib/translations/cloudflare-translator";
import { TeamPhotoUploader } from "@/components/admin/team-photo-uploader";
import { createTeamMember, saveTeamMember, toggleTeamMember } from "./actions";

const notices: Record<string, string> = { created: "Сотрудник добавлен.", saved: "Изменения сохранены.", photo: "Фотография команды сохранена.", invalid: "Проверьте поля и повторите попытку.", "save-error": "Не удалось сохранить данные сотрудника." };

async function TeamContent({ searchParams }: PageProps<"/admin/team">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("team_members").select("id, is_active, photo_path, sort_order, team_member_translations(locale, name, specialization, description)").order("sort_order").order("created_at");
  const members = (data ?? []) as unknown as { id: string; is_active: boolean; photo_path: string | null; team_member_translations: { locale: string; name: string; specialization: string; description: string }[] }[];
  return <div className="admin-page">
    <header className="admin-page-header"><div><p className="admin-eyebrow">ПРЕДСТАВЛЕНИЕ МАСТЕРОВ</p><h1>Команда</h1><p>{isCloudflareTranslatorConfigured() ? "Введите сведения по-русски — переводы создаются автоматически при сохранении." : "Введите сведения по-русски. Пока переводчик не настроен, они останутся на русском."}</p></div></header>
    {typeof notice === "string" && notices[notice] && <p className="admin-inline-notice">{notices[notice]}</p>}{error && <p className="form-error">Не удалось загрузить сотрудников.</p>}
    <section className="admin-panel category-create-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">НОВЫЙ СОТРУДНИК</p><h2>Добавить мастера</h2></div></div><form action={createTeamMember} className="admin-category-form team-create-form"><label>Имя<input maxLength={160} name="name" required /></label><label>Специализация<input maxLength={240} name="specialization" /></label><label>Краткое описание<textarea maxLength={2000} name="description" rows={3} /></label><button className="admin-primary-button" type="submit">Добавить</button></form></section>
    <div className="category-admin-list">{members.map((member) => {
      const russian = member.team_member_translations.find((row) => row.locale === "ru");
      const photoUrl = member.photo_path?.startsWith("https://") ? member.photo_path : member.photo_path ? supabase.storage.from("atelier-team").getPublicUrl(member.photo_path).data.publicUrl : null;
      return <article className="admin-panel category-admin-card team-admin-card" key={member.id}>
        <form action={saveTeamMember} className="admin-category-form team-edit-form"><input name="id" type="hidden" value={member.id} /><label>Имя<input defaultValue={russian?.name ?? ""} maxLength={160} name="name" required /></label><label>Специализация<input defaultValue={russian?.specialization ?? ""} maxLength={240} name="specialization" /></label><label>Описание<textarea defaultValue={russian?.description ?? ""} maxLength={2000} name="description" rows={3} /></label><p className="category-admin-meta">{member.is_active ? "Показывается на сайте" : "Скрыт с сайта"} · переводов: {member.team_member_translations.length}/3</p><div className="category-admin-actions"><button className="admin-primary-button" type="submit">Сохранить</button></div></form>
        <TeamPhotoUploader currentUrl={photoUrl} memberId={member.id} />
        <form action={toggleTeamMember} className="team-toggle-form"><input name="id" type="hidden" value={member.id} /><input name="active" type="hidden" value={String(member.is_active)} /><button className="work-edit-link" type="submit">{member.is_active ? "Скрыть профиль" : "Показывать на сайте"}</button></form>
      </article>;
    })}</div>
    {!members.length && !error && <section className="admin-panel admin-coming-soon"><h2>Добавьте первого мастера</h2><p>Профили команды автоматически появятся в публичном разделе сайта.</p></section>}
  </div>;
}

export default function TeamPage(props: PageProps<"/admin/team">) {
  return <Suspense fallback={<div className="admin-loading">Загружаем команду…</div>}><TeamContent {...props} /></Suspense>;
}
