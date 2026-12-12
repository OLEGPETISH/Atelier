"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { SITE_NAME } from "@/lib/brand";

export default function SetPasswordPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let mounted = true;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const accessToken = hashParams.get("access_token") || queryParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token") || queryParams.get("refresh_token");
    const authCode = queryParams.get("code");
    const callbackError = queryParams.get("error_description") || queryParams.get("error_code") || hashParams.get("error_description") || hashParams.get("error_code");
    const supabase = createClient({ auth: { detectSessionInUrl: false } });

    const finish = async () => {
      if (callbackError) {
        setAuthMessage("Supabase отклонил ссылку: она уже использована или истекла. Запросите новое письмо и откройте самую новую ссылку.");
        setReady(true);
        return;
      }

      if (authCode) {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(authCode);
        if (queryParams.has("code")) {
          queryParams.delete("code");
          const nextUrl = `${window.location.pathname}${queryParams.size ? `?${queryParams}` : ""}${window.location.hash}`;
          window.history.replaceState(null, document.title, nextUrl);
        }
        if (!mounted) return;
        setHasSession(Boolean(data.session) && !exchangeError);
        if (exchangeError) setAuthMessage("Не удалось подтвердить ссылку. Запросите новое письмо и попробуйте ещё раз.");
        setReady(true);
        return;
      }

      if (accessToken && refreshToken) {
        const { data, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (window.location.hash || queryParams.has("access_token")) {
          queryParams.delete("access_token");
          queryParams.delete("refresh_token");
          const nextUrl = `${window.location.pathname}${queryParams.size ? `?${queryParams}` : ""}`;
          window.history.replaceState(null, document.title, nextUrl);
        }

        if (!mounted) return;
        setHasSession(Boolean(data.session) && !sessionError);
        if (sessionError) setAuthMessage("Не удалось подтвердить ссылку. Запросите новое письмо и попробуйте ещё раз.");
        setReady(true);
        return;
      }

      const { data, error: authError } = await supabase.auth.getUser();
      if (!mounted) return;
      setHasSession(Boolean(data.user) && !authError);
      setReady(true);
    };

    void finish();

    return () => { mounted = false; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 12) {
      setError("Пароль должен содержать не менее 12 символов.");
      return;
    }
    if (password !== confirmation) {
      setError("Пароли не совпадают.");
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError("Не удалось сохранить пароль. Запросите новую ссылку и попробуйте ещё раз.");
      setPending(false);
      return;
    }

    await supabase.auth.signOut();
    router.replace("/admin/login?password=updated");
    router.refresh();
  }

  return (
    <main className="login-screen">
      <div className="login-topline">
        <Link className="login-brand" href="/ru"><span>A.</span> {SITE_NAME}</Link>
        <Link className="login-back" href="/admin/login"><ArrowLeft size={14} /> Ко входу</Link>
      </div>
      <div className="login-content">
        <p className="admin-kicker"><span /> РАБОЧЕЕ ПРОСТРАНСТВО ATELIER BLOOM&amp;CO</p>
        <h1>Задайте<br />пароль.</h1>
        {!ready ? (
          <p className="login-description">Проверяем одноразовую ссылку…</p>
        ) : !hasSession ? (
          <>
            <p className="login-description">{authMessage || "Сессия восстановления не найдена. Запросите новое письмо для настройки пароля."}</p>
            <Link className="login-action-link login-action-link-left" href="/admin/forgot-password">Запросить новое письмо</Link>
          </>
        ) : (
          <>
            <p className="login-description">Используйте длинный пароль, который вы не применяете на других сайтах.</p>
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="password">Новый пароль</label>
              <input autoComplete="new-password" id="password" minLength={12} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
              <label htmlFor="password-confirmation">Повторите пароль</label>
              <input autoComplete="new-password" id="password-confirmation" minLength={12} onChange={(event) => setConfirmation(event.target.value)} required type="password" value={confirmation} />
              {error && <p aria-live="polite" className="form-error">{error}</p>}
              <Button className="login-submit" disabled={pending} type="submit">
                <span>{pending ? "Сохраняем…" : "Сохранить пароль"}</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </form>
          </>
        )}
      </div>
      <div className="login-bottom"><span>ATELIER BLOOM&amp;CO · MADE WITH CARE</span><span>Доступ для команды ателье</span></div>
    </main>
  );
}
