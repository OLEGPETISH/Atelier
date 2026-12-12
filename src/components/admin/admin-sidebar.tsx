import {
  CircleUserRound,
  ClipboardList,
  Folders,
  LayoutDashboard,
  LogOut,
  Scissors,
  Settings2,
  Shirt,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import type { AdminProfile } from "@/lib/auth/require-profile";
import { signOut } from "@/app/admin/login/actions";
import { SITE_NAME } from "@/lib/brand";

const navigation = [
  { href: "/admin/dashboard", label: "Обзор", icon: LayoutDashboard, adminOnly: false },
  { href: "/admin/works", label: "Работы", icon: Shirt, adminOnly: false },
  { href: "/admin/moderation", label: "Модерация", icon: ClipboardList, adminOnly: true },
  { href: "/admin/categories", label: "Категории", icon: Folders, adminOnly: true },
  { href: "/admin/services", label: "Услуги", icon: Scissors, adminOnly: true },
  { href: "/admin/team", label: "Команда", icon: UsersRound, adminOnly: true },
  { href: "/admin/users", label: "Пользователи", icon: CircleUserRound, adminOnly: true },
  { href: "/admin/settings", label: "Настройки", icon: Settings2, adminOnly: true },
];

export function AdminSidebar({ profile }: { profile: AdminProfile }) {
  const name = profile.full_name.trim() || `Пользователь ${SITE_NAME}`;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");

  return (
    <aside className="admin-sidebar">
      <Link aria-label={`${SITE_NAME} — панель управления`} className="admin-logo" href="/admin/dashboard"><span>A.</span><b>{SITE_NAME}</b><small>STUDIO</small></Link>
      <p className="admin-nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</p>
      <nav aria-label="Навигация административной панели" className="admin-navigation">
        {navigation
          .filter((item) => !item.adminOnly || profile.role === "admin")
          .map(({ href, label, icon: Icon }) => (
            <Link className="admin-nav-link" href={href} key={href}>
              <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-profile-avatar">{initials || "A"}</div>
        <div className="admin-profile-meta"><b>{name}</b><span>{profile.role === "admin" ? "Владелец" : "Редактор"}</span></div>
        <form action={signOut}>
          <button aria-label="Выйти" className="admin-logout" title="Выйти" type="submit"><LogOut size={16} /></button>
        </form>
      </div>
    </aside>
  );
}
