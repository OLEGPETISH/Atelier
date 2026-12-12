import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { saveSiteContacts } from "./actions";

type ContactSettings = { phone?: string; whatsapp?: string; telegram?: string; address?: string; hours?: string };
const notices: Record<string, string> = { saved: "Контакты сохранены и опубликованы на странице ателье.", invalid: "Проверьте телефон, WhatsApp и Telegram.", "save-error": "Не удалось сохранить контакты." };

async function SettingsContent({ searchParams }: PageProps<"/admin/settings">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_settings").select("setting_value").eq("setting_key", "contacts").maybeSingle();
  const contacts = (data?.setting_value ?? {}) as ContactSettings;
  return <div className="admin-page">
    <header className="admin-page-header"><div><p className="admin-eyebrow">УПРАВЛЕНИЕ САЙТОМ</p><h1>Контакты</h1><p>Эти данные появятся на публичной странице контактов и будут доступны посетителям.</p></div></header>
    {typeof notice === "string" && notices[notice] && <p aria-live="polite" className="admin-inline-notice">{notices[notice]}</p>}{error && <p className="form-error">Не удалось загрузить настройки.</p>}
    <form action={saveSiteContacts} className="admin-panel admin-settings-form">
      <div className="admin-field"><label htmlFor="phone">Телефон для звонков</label><input autoComplete="tel" defaultValue={contacts.phone ?? ""} id="phone" maxLength={32} name="phone" placeholder="+373…" /></div>
      <div className="admin-field"><label htmlFor="whatsapp">WhatsApp — номер с кодом страны, без плюса</label><input defaultValue={contacts.whatsapp ?? ""} id="whatsapp" inputMode="numeric" maxLength={32} name="whatsapp" placeholder="373…" /></div>
      <div className="admin-field"><label htmlFor="telegram">Telegram — имя пользователя или ссылка t.me</label><input defaultValue={contacts.telegram ?? ""} id="telegram" maxLength={100} name="telegram" placeholder="@atelier" /></div>
      <div className="admin-field"><label htmlFor="address">Адрес</label><input defaultValue={contacts.address ?? ""} id="address" maxLength={300} name="address" placeholder="Добавьте адрес, когда он будет известен" /></div>
      <div className="admin-field"><label htmlFor="hours">График работы</label><textarea defaultValue={contacts.hours ?? ""} id="hours" maxLength={300} name="hours" placeholder="Например: Пн–Пт, 09:00–18:00" rows={3} /></div>
      <button className="admin-primary-button" type="submit">Сохранить контакты</button>
    </form>
  </div>;
}

export default function SettingsPage(props: PageProps<"/admin/settings">) {
  return <Suspense fallback={<div className="admin-loading">Загружаем настройки…</div>}><SettingsContent {...props} /></Suspense>;
}
