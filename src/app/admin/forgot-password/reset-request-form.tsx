"use client";

import { useActionState, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { requestPasswordReset, type ResetRequestState } from "./actions";

const initialState: ResetRequestState = {};

type RecoveryMethod = "link" | "otp";

export function ResetRequestForm({ method }: { method: RecoveryMethod }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(requestPasswordReset, initialState);
  const [token, setToken] = useState("");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [authError, setAuthError] = useState("");
  const [authPending, setAuthPending] = useState(false);

  async function verifyRecoveryCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");

    if (!state.email || !/^\d{8}$/.test(token)) {
      setAuthError("Введите восьмизначный код из письма.");
      return;
    }

    setAuthPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: state.email,
      token,
      type: "recovery",
    });

    if (error) {
      setAuthError("Код неверный или срок его действия истёк. Запросите новый код и попробуйте ещё раз.");
      setAuthPending(false);
      return;
    }

    setVerified(true);
    setAuthPending(false);
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");

    if (password.length < 12) {
      setAuthError("Пароль должен содержать не менее 12 символов.");
      return;
    }
    if (password !== confirmation) {
      setAuthError("Пароли не совпадают.");
      return;
    }

    setAuthPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setAuthError("Не удалось сохранить пароль. Запросите новый код и попробуйте ещё раз.");
      setAuthPending(false);
      return;
    }

    await supabase.auth.signOut();
    router.replace("/admin/login?password=updated");
    router.refresh();
  }

  if (state.sent && method === "link") {
    return (
      <div aria-live="polite">
        <div className="setup-banner">
          Если аккаунт существует, письмо для настройки пароля уже отправлено. Откройте самую новую ссылку из письма один раз.
        </div>
        <p className="login-footnote">Проверьте входящие и папку «Спам».</p>
      </div>
    );
  }

  if (state.sent && method === "otp" && state.email && verified) {
    return (
      <form className="login-form" onSubmit={saveNewPassword}>
        <p className="form-notice">Код подтверждён. Создайте новый пароль для {state.email}.</p>
        <label htmlFor="password">Новый пароль</label>
        <input autoComplete="new-password" id="password" minLength={12} onChange={(event) => setPassword(event.target.value)} required type="password" value={password} />
        <label htmlFor="password-confirmation">Повторите пароль</label>
        <input autoComplete="new-password" id="password-confirmation" minLength={12} onChange={(event) => setConfirmation(event.target.value)} required type="password" value={confirmation} />
        {authError && <p aria-live="polite" className="form-error">{authError}</p>}
        <Button className="login-submit" disabled={authPending} type="submit">
          <span>{authPending ? "Сохраняем…" : "Сохранить пароль"}</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Button>
      </form>
    );
  }

  if (state.sent && method === "otp" && state.email) {
    return (
      <div>
        <div className="setup-banner" aria-live="polite">
          Если аккаунт существует, письмо с кодом отправлено на {state.email}. Введите восьмизначный код из письма.
        </div>
        <form className="login-form" onSubmit={verifyRecoveryCode}>
          <label htmlFor="recovery-code">Код из письма</label>
          <input
            autoComplete="one-time-code"
            autoFocus
            id="recovery-code"
            inputMode="numeric"
            maxLength={8}
            onChange={(event) => setToken(event.target.value.replace(/\D/g, "").slice(0, 8))}
            pattern="[0-9]{8}"
            required
            type="text"
            value={token}
          />
          {authError && <p aria-live="polite" className="form-error">{authError}</p>}
          <Button className="login-submit" disabled={authPending || token.length !== 8} type="submit">
            <span>{authPending ? "Проверяем код…" : "Подтвердить код"}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Button>
        </form>
        <form action={action} className="login-form login-resend-form">
          <input name="email" type="hidden" value={state.email} />
          <Button className="login-action-link login-resend-button" disabled={pending} type="submit">
            {pending ? "Отправляем…" : "Отправить код ещё раз"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={action} className="login-form">
      <label htmlFor="email">Электронная почта</label>
      <input autoComplete="email" id="email" name="email" required type="email" />
      {state.error && <p aria-live="polite" className="form-error">{state.error}</p>}
      <Button className="login-submit" disabled={pending} type="submit">
        <span>{pending ? "Отправляем…" : method === "otp" ? "Отправить код" : "Отправить письмо"}</span>
        <ArrowRight size={17} aria-hidden="true" />
      </Button>
      <p className="login-footnote">Письмо будет направлено только на указанный адрес.</p>
    </form>
  );
}
