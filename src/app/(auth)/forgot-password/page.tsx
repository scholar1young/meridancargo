import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { forgotPasswordAction } from "@/app/actions/auth";

export const metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-navy-900">Reset your password</h1>
      <p className="mt-1 text-sm text-slate-500">Enter the email address associated with your Meridancargo account.</p>
      <div className="card mt-6 p-6">
        <ActionForm action={forgotPasswordAction} className="space-y-4">
          <label className="block"><span className="label">Email address</span><input name="email" type="email" required className="input h-11" /></label>
          <SubmitButton className="btn-navy h-11 w-full">Send reset link</SubmitButton>
        </ActionForm>
      </div>
      <p className="mt-4 text-center text-sm"><Link href="/login" className="link">← Back to sign in</Link></p>
    </div>
  );
}
