import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured } from "@/lib/translations/cloudflare-translator";
import { createService, saveService, toggleService } from "./actions";

const notices: Record<string, string> = { created: "Услуга добавлена.", saved: "Изменения сохранены.", invalid: "Проверьте название и описание.", "save-error": "Не удалось сохранить услугу." };

async function ServicesContent({ searchParams }: PageProps<"/admin/services">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("services").select("id, slug, is_active, sort_order, service_translations(locale, title, description)").order("sort_order").order("created_at");
  const services = (data ?? []) as unknown as { id: string; slug: string; is_active: boolean; service_translations: { locale: string; title: string; description: string }[] }[];
  return <div className="admin-page">
    <header className="admin-page-header"><div><p className="admin-eyebrow">УПРАВЛЕНИЕ ATELIER BLOOM&CO</p><h1>Услуги</h1><p>{isCloudflareTranslatorConfigured() ? "Редактируйте описания на русском — переводы создаются автоматически при сохранении." : "Редактируйте описания на русском. Пока переводчик не настроен, текст останется на русском."}</p><p>Услуги отображаются на сайте. Чтобы выбирать такую услугу при добавлении работы, создайте одноимённую категорию в разделе «Категории».</p></div></header>
    {typeof notice === "string" && notices[notice] && <p className="admin-inline-notice">{notices[notice]}</p>}{error && <p className="form-error">Не удалось загрузить услуги.</p>}
    <section className="admin-panel category-create-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">НОВАЯ ЗАПИСЬ</p><h2>Добавить услугу</h2></div></div><form action={createService} className="admin-category-form"><label>Название<input maxLength={180} name="title" required /></label><label>Описание<textarea maxLength={3000} name="description" rows={3} /></label><button className="admin-primary-button" type="submit">Добавить</button></form></section>
    <div className="category-admin-list">{services.map((service) => { const russian = service.service_translations.find((row) => row.locale === "ru"); return <article className="admin-panel category-admin-card" key={service.id}><form action={saveService} className="admin-category-form"><input name="id" type="hidden" value={service.id} /><label>Название<input defaultValue={russian?.title ?? ""} maxLength={180} name="title" required /></label><label>Описание<textarea defaultValue={russian?.description ?? ""} maxLength={3000} name="description" rows={3} /></label><p className="category-admin-meta">/{service.slug} · {service.is_active ? "Активна" : "Скрыта"} · переводов: {service.service_translations.length}/3</p><div className="category-admin-actions"><button className="admin-primary-button" type="submit">Сохранить</button></div></form><form action={toggleService}><input name="id" type="hidden" value={service.id} /><input name="active" type="hidden" value={String(service.is_active)} /><button className="work-edit-link" type="submit">{service.is_active ? "Скрыть услугу" : "Включить услугу"}</button></form></article>; })}</div>
    {!services.length && !error && <section className="admin-panel admin-coming-soon"><h2>Добавьте первую услугу</h2></section>}
  </div>;
}

export default function ServicesPage(props: PageProps<"/admin/services">) {
  return <Suspense fallback={<div className="admin-loading">Загружаем услуги…</div>}><ServicesContent {...props} /></Suspense>;
}
