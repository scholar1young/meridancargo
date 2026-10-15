import { requireStaff } from "@/lib/auth/guards";
import { getContent } from "@/lib/content";
import { availableProviders } from "@/lib/payments";
import { PageHeader, Card, DL } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { saveContentAction } from "@/app/actions/admin/cms";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireStaff("settings.manage");
  const s = await getContent("settings");
  const env = (k: string) => (process.env[k] ? "✅ Configured" : "— Not set");
  return (
    <>
      <PageHeader title="Settings" subtitle="Platform-wide configuration." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Commercial defaults">
          <ActionForm action={saveContentAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="key" value="settings" />
            <label><span className="label">Default currency</span><input name="defaultCurrency" defaultValue={s.defaultCurrency} maxLength={3} className="input" /></label>
            <label><span className="label">Default tax rate %</span><input name="taxRate" type="number" step="0.01" defaultValue={s.taxRate} className="input" /></label>
            <label><span className="label">Invoice due (days)</span><input name="invoiceDueDays" type="number" defaultValue={s.invoiceDueDays} className="input" /></label>
            <label><span className="label">Quote validity (days)</span><input name="quoteValidityDays" type="number" defaultValue={s.quoteValidityDays} className="input" /></label>
            <div><SubmitButton className="btn-navy btn-sm">Save settings</SubmitButton></div>
          </ActionForm>
        </Card>
        <Card title="Integrations (environment)">
          <DL items={[["Email provider (RESEND_API_KEY)", env("RESEND_API_KEY")], ["Email from (EMAIL_FROM)", env("EMAIL_FROM")], ["App URL (APP_URL)", process.env.APP_URL ?? "— default"], ["Card gateway (CARD_GATEWAY_SECRET_KEY)", env("CARD_GATEWAY_SECRET_KEY")], ["Crypto gateway (CRYPTO_GATEWAY_API_KEY)", env("CRYPTO_GATEWAY_API_KEY")], ["Upload directory (UPLOAD_DIR)", process.env.UPLOAD_DIR ?? "./storage/uploads"]]} />
          <p className="mt-4 text-xs text-slate-500">Secrets are read server-side from environment variables and are never exposed to the browser.</p>
          <ul className="mt-3 space-y-1 text-xs">{availableProviders().map((p) => <li key={p.id}>{p.enabled ? "🟢" : "⚪"} {p.label}</li>)}</ul>
        </Card>
        <Card title="Security policy">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>No public registration — accounts are created by staff only.</li>
            <li>Passwords hashed with scrypt; min. 10 chars with mixed case and a number.</li>
            <li>Accounts lock for 15 minutes after 5 failed sign-ins; login, reset, quote and contact endpoints are rate limited.</li>
            <li>Staff sessions expire after 12 hours, customer sessions after 7 days. HttpOnly, SameSite cookies.</li>
            <li>TOTP two-factor supported at login for accounts with 2FA enabled.</li>
            <li>Uploads limited to 10 MB, extension + magic-byte validated, stored outside the web root.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
