import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getSessionUser();

  if (user) {
    redirect(
      user.mustChangePassword
        ? "/change-password"
        : user.userType === "staff"
          ? "/admin"
          : "/portal"
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-navy-900">
        Sign in to Meridancargo
      </h1>

      <p className="mt-1 text-sm text-slate-500">
        Customer portal and staff access.
      </p>

      <div className="card mt-6 p-6">
        <LoginForm />
      </div>

      <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
        <p className="font-semibold text-navy-900">
          Don&apos;t have an account?
        </p>

        <p className="mt-1">
          Customer portal accounts are created by Meridancargo for verified
          customers. You can still{" "}
          <Link href="/track" className="link">
            track shipments
          </Link>{" "}
          and{" "}
          <Link href="/quote" className="link">
            request quotes
          </Link>{" "}
          without an account.
        </p>

        <Link
          href="/contact?type=account_request"
          className="link mt-2 inline-block"
        >
          Contact us to request access →
        </Link>
      </div>
    </div>
  );
}