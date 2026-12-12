import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { inviteEditor, updateEditorAccess } from "./actions";

const notices: Record<string, string> = {
  invited: "Приглашение отправлено. Новый сотрудник получит доступ после активации профиля администратором.",
  saved: "Доступ пользователя обновлён.",
  invalid: "Проверьте адрес электронной почты и параметры доступа.",
  "already-registered": "Этот адрес уже зарегистрирован. Найдите аккаунт в списке пользователей.",
  "invite-error": "Не удалось отправить приглашение. Проверьте Auth и почтовый SMTP в Supabase.",
  "server-key-required": "Для приглашения добавьте серверную переменную SUPABASE_SECRET_KEY в Vercel и перезапустите приложение.",
  "self-lockout": "Нельзя отключить собственную учётную запись или лишить себя роли администратора.",
  "save-error": "Не удалось изменить доступ пользователя.",
};

async function UsersContent({ searchParams }: PageProps<"/admin/users">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  let authUsers: { id: string; email: string | undefined }[] = [];
  let secretMissing = false;
  try {
    const auth = createAdminClient();
    const { data, error } = await auth.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) throw error;
    authUsers = data.users.map((user) => ({ id: user.id, email: user.email }));
  } catch {
    secretMissing = true;
  }
  const supabase = await createClient();
  const { data: profiles, error } = await supabase.from("profiles").select("id, full_name, role, is_active, created_at").order("created_at");
  const emails = new Map(authUsers.map((user) => [user.id, user.email]));
  return <div className="admin-page">
    <header className="admin-page-header"><div><p className="admin-eyebrow">УПРАВЛЕНИЕ ДОСТУПОМ</p><h1>Пользователи</h1><p>Новые приглашённые сотрудники получают роль редактора и остаются отключёнными до ручной активации.</p></div></header>
    {typeof notice === "string" && notices[notice] && <p aria-live="polite" className="admin-inline-notice">{notices[notice]}</p>}
    {secretMissing && <p className="admin-inline-notice">SUPABASE_SECRET_KEY не настроен: приглашение и email-список недоступны. Изменение роли/активности профилей остаётся защищено RLS.</p>}
    {error && <p className="form-error">Не удалось загрузить профили из Supabase.</p>}
    <section className="admin-panel category-create-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">ПРИГЛАШЕНИЕ ПО EMAIL</p><h2>Новый редактор</h2></div></div><form action={inviteEditor} className="admin-invite-form"><label>Email сотрудника<input autoComplete="email" maxLength={254} name="email" placeholder="name@example.com" required type="email" /></label><button className="admin-primary-button" disabled={secretMissing} type="submit">Отправить приглашение</button></form></section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">УЧЁТНЫЕ ЗАПИСИ</p><h2>{profiles?.length ?? 0} профилей</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Доступ</th><th>Управление</th></tr></thead><tbody>
      {(profiles ?? []).map((profile) => <tr key={profile.id}><td><b>{profile.full_name || "Новый сотрудник"}</b><small>{emails.get(profile.id) ?? profile.id}</small></td><td>{profile.role === "admin" ? "Администратор" : "Редактор"}</td><td><span className={`status-pill ${profile.is_active ? "status-published" : "status-archived"}`}>{profile.is_active ? "Активен" : "Отключён"}</span></td><td><form action={updateEditorAccess} className="user-access-form"><input name="userId" type="hidden" value={profile.id} /><select defaultValue={profile.role} name="role"><option value="editor">Редактор</option><option value="admin">Администратор</option></select><select defaultValue={String(profile.is_active)} name="active"><option value="true">Активен</option><option value="false">Отключён</option></select><button className="work-edit-link" type="submit">Сохранить</button></form></td></tr>)}
      {!profiles?.length && !error && <tr><td className="admin-empty-row" colSpan={4}>Пока нет профилей сотрудников.</td></tr>}
    </tbody></table></div></section>
  </div>;
}

export default function UsersPage(props: PageProps<"/admin/users">) {
  return <Suspense fallback={<div className="admin-loading">Загружаем пользователей…</div>}><UsersContent {...props} /></Suspense>;
}
