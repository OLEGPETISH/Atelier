import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SignInForm } from "./sign-in-form";
import { SITE_NAME } from "@/lib/brand";

async function AdminLoginContent({
  searchParams,
}: Pick<PageProps<"/admin/login">, "searchParams">) {
  const query = await searchParams;
  const configured = isSupabaseConfigured();

  return (
    <main className="login-screen">
      <div className="login-topline">
        <Link className="login-brand" href="/ru"><span>A.</span> {SITE_NAME}</Link>
        <Link className="login-back" href="/ru"><ArrowLeft size={14} /> На сайт</Link>
      </div>
      <div className="login-content">
        <p className="admin-kicker"><span /> РАБОЧЕЕ ПРОСТРАНСТВО ATELIER BLOOM&amp;CO</p>
        <h1>Рады видеть<br />вас снова.</h1>
        <p className="login-description">Войдите, чтобы управлять портфолио и содержимым сайта.</p>
        {query.setup && <div className="setup-banner">Облачное подключение ещё не настроено.</div>}
        {query.access && <div className="setup-banner">Учётная запись отключена или не имеет доступа к админ-панели.</div>}
        {query.password && <div className="setup-banner">Пароль настроен. Теперь войдите в Atelier Bloom&amp;Co.</div>}
        <SignInForm configured={configured} />
      </div>
      <div className="login-bottom"><span>ATELIER BLOOM&amp;CO · MADE WITH CARE</span><span>Доступ для команды ателье</span></div>
    </main>
  );
}

function LoginLoading() {
  return <main className="login-screen"><div className="login-content"><p className="admin-kicker"><span /> ATELIER BLOOM&amp;CO</p><h1>Рабочее<br />пространство.</h1></div></main>;
}

export default function AdminLoginPage(props: PageProps<"/admin/login">) {
  return <Suspense fallback={<LoginLoading />}><AdminLoginContent searchParams={props.searchParams} /></Suspense>;
}
