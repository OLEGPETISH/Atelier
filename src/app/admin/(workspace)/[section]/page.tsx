import { notFound, redirect } from "next/navigation";
import { requireActiveProfile } from "@/lib/auth/require-profile";

const adminSections = {
  moderation: { title: "Модерация", description: "Проверяйте работы сотрудников и оставляйте комментарии к решениям." },
  categories: { title: "Категории", description: "Управляйте категориями каталога и их переводами." },
  services: { title: "Услуги", description: "Обновляйте описания услуг на русском, румынском и английском." },
  team: { title: "Команда", description: "Профили мастеров, специализации и фотографии команды." },
  users: { title: "Пользователи", description: "Создавайте аккаунты сотрудников и управляйте доступом." },
  settings: { title: "Настройки", description: "Контакты, адрес, график и основные параметры сайта." },
} as const;

export default async function AdminSectionPage({
  params,
}: PageProps<"/admin/[section]">) {
  const { section } = await params;
  if (!Object.hasOwn(adminSections, section)) notFound();
  const profile = await requireActiveProfile();
  if (profile.role !== "admin") redirect("/admin/dashboard");
  const content = adminSections[section as keyof typeof adminSections];

  return (
    <div className="admin-page">
      <header className="admin-page-header"><div><p className="admin-eyebrow">УПРАВЛЕНИЕ ATELIER BLOOM&CO</p><h1>{content.title}</h1><p>{content.description}</p></div></header>
      <section className="admin-panel admin-coming-soon"><span>✳</span><h2>Раздел подготовлен</h2><p>Подключим облачную базу, затем добавим формы управления и проверим права на реальных данных.</p></section>
    </div>
  );
}
