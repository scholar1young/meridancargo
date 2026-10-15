import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { resetPasswordAction } from "@/app/actions/auth";
import { PASSWORD_POLICY } from "@/lib/auth/password";

export const metadata = { title: "Set password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; setup?: string }> }) {
  const { token = "", setup } = await searchParams;
  return (
    <div>
      <h1 className="text-2xl font-bold text-navy-900">{setup ? "Activate your account" : "Choose a new password"}</h1>
      <p className="mt-1 text-sm text-slate-500">{setup ? "Welcome to Meridancargo. Set a password to activate your customer portal access." : "Enter a new password for your account."}</p>
      <div className="card mt-6 p-6">
        {!token ? (
          <p className="text-sm text-red-700">This link is missing a token. Please use the link from your email.</p>
        ) : (
          <ActionForm action={resetPasswordAction} className="space-y-4">
            <input type="hidden" name="token" value={token} />
            <label className="block"><span className="label">New password</span><input name="password" type="password" required autoComplete="new-password" className="input h-11" /></label>
            <label className="block"><span className="label">Confirm password</span><input name="confirm" type="password" required autoComplete="new-password" className="input h-11" /></label>
            <p className="text-xs text-slate-500">{PASSWORD_POLICY}</p>
            <SubmitButton className="btn-navy h-11 w-full">{setup ? "Activate account" : "Reset password"}</SubmitButton>
          </ActionForm>
        )}
        <Link href="/login" className="btn-outline mt-3 w-full">Go to sign in</Link>
      </div>
    </div>
  );
}
