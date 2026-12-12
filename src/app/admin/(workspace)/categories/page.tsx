import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminProfile } from "@/lib/auth/require-profile";
import { createClient } from "@/lib/supabase/server";
import { isCloudflareTranslatorConfigured } from "@/lib/translations/cloudflare-translator";
import { createCategory, saveCategory, toggleCategory } from "./actions";

const notices: Record<string, string> = {
  created: "Категория добавлена.", saved: "Изменения сохранены.", invalid: "Проверьте название и описание.",
  "save-error": "Не удалось сохранить категорию. Проверьте соединение и повторите попытку.",
};

async function CategoriesContent({ searchParams }: PageProps<"/admin/categories">) {
  await connection();
  await requireAdminProfile();
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories")
    .select("id, slug, is_active, sort_order, category_translations(locale, name, description)")
    .order("sort_order").order("created_at");
  const categories = (data ?? []) as unknown as {
    id: string; slug: string; is_active: boolean;
    category_translations: { locale: string; name: string; description: string }[];
  }[];

  return <div className="admin-page">
    <header className="admin-page-header"><div><p className="admin-eyebrow">УПРАВЛЕНИЕ КАТАЛОГОМ</p><h1>Категории</h1><p>{isCloudflareTranslatorConfigured() ? "Заполняйте названия и описания по-русски — переводы создаются автоматически при сохранении." : "Заполняйте названия и описания по-русски. Пока переводчик не настроен, текст останется на русском."}</p></div></header>
    {typeof notice === "string" && notices[notice] && <p aria-live="polite" className="admin-inline-notice">{notices[notice]}</p>}
    {error && <p className="form-error">Не удалось загрузить категории из Supabase.</p>}
    <section className="admin-panel category-create-panel"><div className="admin-panel-heading"><div><p className="admin-eyebrow">НОВАЯ ЗАПИСЬ</p><h2>Добавить категорию</h2></div></div>
      <form action={createCategory} className="admin-category-form"><label>Название<input maxLength={160} name="name" placeholder="Например, Индивидуальный пошив" required /></label><label>Краткое описание<textarea maxLength={1000} name="description" rows={3} /></label><button className="admin-primary-button" type="submit">Добавить</button></form>
    </section>
    <div className="category-admin-list">{categories.map((category) => {
      const russian = category.category_translations.find((row) => row.locale === "ru");
      return <article className="admin-panel category-admin-card" key={category.id}>
        <form action={saveCategory} className="admin-category-form"><input name="id" type="hidden" value={category.id} /><label>Название<input defaultValue={russian?.name ?? ""} maxLength={160} name="name" required /></label><label>Описание<textarea defaultValue={russian?.description ?? ""} maxLength={1000} name="description" rows={3} /></label><p className="category-admin-meta">/{category.slug} · {category.is_active ? "Активна" : "Скрыта"} · переводов: {category.category_translations.length}/3</p><div className="category-admin-actions"><button className="admin-primary-button" type="submit">Сохранить</button></div></form>
        <form action={toggleCategory}><input name="id" type="hidden" value={category.id} /><input name="active" type="hidden" value={String(category.is_active)} /><button className="work-edit-link" type="submit">{category.is_active ? "Скрыть категорию" : "Включить категорию"}</button></form>
      </article>;
    })}</div>
    {!categories.length && !error && <section className="admin-panel admin-coming-soon"><h2>Категорий пока нет</h2><p>Добавьте категорию перед созданием первой работы.</p></section>}
  </div>;
}

export default function CategoriesPage(props: PageProps<"/admin/categories">) {
  return <Suspense fallback={<div className="admin-loading">Загружаем категории…</div>}><CategoriesContent {...props} /></Suspense>;
}
