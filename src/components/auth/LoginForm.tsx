"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction } from "@/app/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const needOtp = Boolean(state?.data?.needOtp);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
      <label className="block"><span className="label">Email address</span><input name="email" type="email" required autoComplete="username" className="input h-11" /></label>
      <label className="block">
        <span className="label flex justify-between">Password <Link href="/forgot-password" className="normal-case tracking-normal text-navy-600 hover:underline">Forgot password?</Link></span>
        <input name="password" type="password" required autoComplete="current-password" className="input h-11" />
      </label>
      {needOtp && <label className="block"><span className="label">Authentication code</span><input name="otp" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" className="input h-11 font-mono tracking-widest" /></label>}
      <button className="btn-navy h-11 w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
