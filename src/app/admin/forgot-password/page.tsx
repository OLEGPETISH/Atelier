import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { ResetRequestForm } from "./reset-request-form";
import { SITE_NAME } from "@/lib/brand";

export default function ForgotPasswordPage() {
  const recoveryMethod = process.env.ATELIER_RECOVERY_METHOD === "otp" ? "otp" : "link";

  return (
    <main className="login-screen">
      <div className="login-topline">
        <Link className="login-brand" href="/ru"><span>A.</span> {SITE_NAME}</Link>
        <Link className="login-back" href="/admin/login"><ArrowLeft size={14} /> Ко входу</Link>
      </div>
      <div className="login-content">
        <p className="admin-kicker"><span /> РАБОЧЕЕ ПРОСТРАНСТВО ATELIER BLOOM&amp;CO</p>
        <h1>Настройка<br />пароля.</h1>
        <p className="login-description">
          {recoveryMethod === "otp"
            ? "Укажите email, на который было отправлено приглашение. Мы пришлём одноразовый код для безопасной настройки пароля."
            : "Укажите email, на который было отправлено приглашение. Мы пришлём одноразовую ссылку для безопасной настройки пароля."}
        </p>
        <ResetRequestForm method={recoveryMethod} />
      </div>
      <div className="login-bottom"><span>ATELIER BLOOM&amp;CO · MADE WITH CARE</span><span>Доступ для команды ателье</span></div>
    </main>
  );
}
