import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireActiveProfile } from "@/lib/auth/require-profile";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

function WorkspaceLoading() {
  return <div aria-label="Загружается панель Atelier Bloom&Co" className="admin-loading"><span />Загрузка рабочего пространства…</div>;
}

async function WorkspaceFrame({ children }: { children: ReactNode }) {
  await connection();
  const profile = await requireActiveProfile();

  return (
    <div className="admin-workspace">
      <AdminSidebar profile={profile} />
      <main className="admin-main">{children}</main>
    </div>
  );
}

export default function WorkspaceLayout({ children }: LayoutProps<"/admin">) {
  return <Suspense fallback={<WorkspaceLoading />}><WorkspaceFrame>{children}</WorkspaceFrame></Suspense>;
}
