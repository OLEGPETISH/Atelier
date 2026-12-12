import type { Metadata } from "next";
import "../globals.css";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Панель Atelier", template: "%s · Atelier" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ru">
      <body className="admin-body antialiased">{children}</body>
    </html>
  );
}
