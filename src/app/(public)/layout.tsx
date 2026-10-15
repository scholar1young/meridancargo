import type { ReactNode } from "react";
import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";
import { getContent } from "@/lib/content";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [contact, announcement, user] = await Promise.all([getContent("contact"), getContent("announcement"), getSessionUser()]);
  const portalHref = user ? (user.userType === "staff" ? "/admin" : "/portal") : null;
  return (
    <div className="flex min-h-screen flex-col">
      <Header phone={contact.phone} announcement={announcement.enabled ? announcement : null} portalHref={portalHref} />
      <main className="flex-1">{children}</main>
      <Footer contact={contact} />
    </div>
  );
}
