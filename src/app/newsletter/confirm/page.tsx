import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ListingContainer } from "@/components/layout/listing-container";
import { PageHeader } from "@/components/layout/page-header";
import { NewsletterTokenForm } from "@/components/newsletter/newsletter-token-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Confirm newsletter",
  robots: { index: false, follow: false },
};

function readFirst(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function ConfirmNewsletterContent({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const token = readFirst(params.token)?.trim();

  if (!token) {
    return (
      <section className="mx-auto max-w-md space-y-4 rounded-lg border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <h2 className="font-heading text-2xl font-semibold text-primary">Invalid link</h2>
        <p className="text-sm text-muted-foreground">
          This newsletter confirmation link is missing or incomplete.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Back to shop</Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md space-y-5 rounded-lg border border-border bg-card p-6 text-center shadow-sm sm:p-8">
      <div className="space-y-2">
        <h2 className="font-heading text-2xl font-semibold text-primary">Confirm your subscription</h2>
        <p className="text-sm text-muted-foreground">
          Click the button below to finish subscribing to the Gatistwam newsletter. This extra step
          prevents automated email scanners from confirming on your behalf.
        </p>
      </div>
      <NewsletterTokenForm mode="confirm" token={token} />
    </section>
  );
}

export default function NewsletterConfirmPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div>
      <PageHeader
        title="Newsletter"
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Confirm subscription" }]}
      />
      <ListingContainer className="py-10 md:py-16">
        <Suspense fallback={null}>
          <ConfirmNewsletterContent searchParams={searchParams} />
        </Suspense>
      </ListingContainer>
    </div>
  );
}
