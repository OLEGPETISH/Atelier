import type { Metadata } from "next";
import "../globals.css";
import "./admin.css";
import { SITE_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: `Панель ${SITE_NAME}`, template: `%s · ${SITE_NAME}` },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ru">
      <body className="admin-body antialiased">{children}</body>
    </html>
  );
}
