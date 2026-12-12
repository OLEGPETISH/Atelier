"use client";

import { useActionState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { signIn, type SignInState } from "./actions";

const initialState: SignInState = {};

export function SignInForm({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(signIn, initialState);

  return (
    <form action={action} className="login-form">
      <label htmlFor="email">Электронная почта</label>
      <input autoComplete="username" id="email" name="email" required type="email" />

      <div className="password-label-row">
        <label htmlFor="password">Пароль</label>
        <LockKeyhole size={14} aria-hidden="true" />
      </div>
      <input autoComplete="current-password" id="password" name="password" required type="password" />

      {state.error && <p aria-live="polite" className="form-error">{state.error}</p>}
      {!configured && (
        <p className="form-notice">Сначала подключите Supabase: добавьте URL проекта и publishable key в `.env.local`.</p>
      )}

      <Button className="login-submit" disabled={!configured || pending} type="submit">
        <span>{pending ? "Проверяем…" : "Войти в Atelier Bloom&Co"}</span>
        <ArrowRight size={17} aria-hidden="true" />
      </Button>
      <Link className="login-action-link" href="/admin/forgot-password">Забыли пароль или впервые входите?</Link>
      <p className="login-footnote">Доступ выдают только владельцы ателье. Публичной регистрации нет.</p>
    </form>
  );
}
