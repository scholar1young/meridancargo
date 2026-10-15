import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { changePasswordAction, logoutAction } from "@/app/actions/auth";
import { PASSWORD_POLICY } from "@/lib/auth/password";

export const metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <div>
      <h1 className="text-2xl font-bold text-navy-900">{user.mustChangePassword ? "Set a new password" : "Change password"}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {user.mustChangePassword ? "You signed in with a temporary password. For security, please choose a new password before continuing." : "Update your account password."}
      </p>
      <div className="card mt-6 p-6">
        <ActionForm action={changePasswordAction} className="space-y-4">
          <input type="hidden" name="redirect" value="1" />
          <label className="block"><span className="label">Current / temporary password</span><input name="current" type="password" required autoComplete="current-password" className="input h-11" /></label>
          <label className="block"><span className="label">New password</span><input name="password" type="password" required autoComplete="new-password" className="input h-11" /></label>
          <label className="block"><span className="label">Confirm new password</span><input name="confirm" type="password" required autoComplete="new-password" className="input h-11" /></label>
          <p className="text-xs text-slate-500">{PASSWORD_POLICY}</p>
          <SubmitButton className="btn-navy h-11 w-full">Update password</SubmitButton>
        </ActionForm>
        <form action={logoutAction} className="mt-3 text-center"><button className="text-sm text-slate-500 hover:underline">Sign out</button></form>
      </div>
    </div>
  );
}
