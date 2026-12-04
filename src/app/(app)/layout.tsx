
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { AppProviders } from "@/components/providers";
import { getCurrentSession } from "@/lib/auth/session";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentSession();

  // Require a valid session and a verified email address.
  if (!session || !session.user.emailVerifiedAt) {
    redirect("/login");
  }

  return (
    <AppProviders>
      <AppShell>{children}</AppShell>
    </AppProviders>
  );
}
