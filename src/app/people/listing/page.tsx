import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/workspace/PageHeader";
import { ToastProvider } from "@/components/workspace/Toaster";
import { LISTABLE_ROLES } from "@/features/directory/people";
import { PublicListingPanel } from "@/features/directory/PublicListingPanel";
import { getServerTranslations } from "@/i18n/server";
import { requireUser } from "@/lib/access/get-access";

export const metadata: Metadata = { title: "Your directory listing | SportFo", robots: { index: false } };

export default async function ListingPage() {
  const { access } = await requireUser("/people/listing");
  if (access.is_minor || !access.registrations.some((type) => (LISTABLE_ROLES as readonly string[]).includes(type))) redirect("/people");
  const { t } = await getServerTranslations();
  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <PageHeader title={t("organisationsModule.people.yourListing")} back={{ href: "/people", label: t("organisationsModule.people.title") }} />
      <ToastProvider><div className="max-w-2xl"><PublicListingPanel /></div></ToastProvider>
    </Container>
  );
}
