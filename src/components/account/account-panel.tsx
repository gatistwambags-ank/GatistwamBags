import Link from "next/link";
import { redirect } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { CustomerAuthForm } from "@/components/account/customer-auth-form";
import { CustomerOrdersList } from "@/components/account/customer-orders-list";
import { ProfileCard } from "@/components/account/profile-card";
import { Button } from "@/components/ui/button";
import {
  getCurrentAccountSession,
  getCurrentCustomerOrders,
  getCurrentUserProfile,
} from "@/lib/auth/require-admin";
import { getSafeRedirectPath } from "@/lib/auth/safe-redirect";
import { env } from "@/lib/env";
import { listCustomerOwnReviewsFromServer } from "@/lib/reviews/server";
import type { CustomerReviewRecord } from "@/lib/reviews/types";

export interface AccountPanelProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function readFirst(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function getErrorCopy(code: string | undefined): string | undefined {
  switch (code) {
    case "access_denied":
      return "Google sign-in was cancelled. Please try again.";
    case "exchange_failed":
      return "Could not complete Google sign-in. Please ensure cookies are enabled and try again.";
    case "oauth_failed":
      return "Google sign-in could not be completed. Please try again.";
    case "auth_error":
      return "We could not verify your account right now. Please try again.";
    default:
      return undefined;
  }
}

function getMessageCopy(code: string | undefined): string | undefined {
  switch (code) {
    case "password_updated":
      return "Your password has been updated.";
    case "email_confirmed":
      return "Your email is confirmed. You are now signed in.";
    default:
      return undefined;
  }
}

export async function AccountPanel({ searchParams }: AccountPanelProps) {
  const params = searchParams ? await searchParams : {};
  const errorParam = readFirst(params.error);
  const messageParam = readFirst(params.message);
  const rawNext = getSafeRedirectPath(readFirst(params.next), "/account");
  const safeNext = rawNext === "/admin" || rawNext.startsWith("/admin/") ? "/account" : rawNext;

  const session = await getCurrentAccountSession();
  if (session.user && safeNext !== "/account") {
    redirect(safeNext);
  }

  const [profile, orders, customerReviews] = session.user
    ? await Promise.all([
        getCurrentUserProfile(session.user.userId, session.user.fullName),
        getCurrentCustomerOrders(session.user.userId),
        listCustomerOwnReviewsFromServer(),
      ])
    : [null, [], [] as CustomerReviewRecord[]];

  const reviewsByProduct: Record<string, CustomerReviewRecord> = {};
  for (const rev of customerReviews) {
    reviewsByProduct[rev.productId] = rev;
  }

  const whatsappNumber = env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  const whatsappHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hi Gatistwam! I need help with an order.")}`
    : null;

  const initialError = getErrorCopy(errorParam);
  const initialMessage = getMessageCopy(messageParam);
  const needsCheckoutSignIn = !session.user && safeNext === "/checkout";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      {session.user && profile ? (
        <>
          <ProfileCard
            email={session.user.email}
            initialProfile={profile}
            adminRole={session.admin?.role ?? null}
            initialMessage={initialMessage}
          />
          <CustomerOrdersList
            orders={orders}
            reviewsByProduct={reviewsByProduct}
            defaultAuthor={profile.fullName}
          />
        </>
      ) : (
        <section className="space-y-6 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="space-y-1.5 text-center">
            <h2 className="font-heading text-2xl font-semibold text-primary">
              Sign in or create account
            </h2>
            <p className="text-sm text-muted-foreground">
              Access your Gatistwam account with Google or email.
            </p>
          </div>

          {needsCheckoutSignIn && (
            <p className="rounded-md border border-border bg-secondary px-3.5 py-2.5 text-center text-sm font-medium text-foreground">
              You have to sign in first to place an order.
            </p>
          )}

          <CustomerAuthForm
            nextPath={safeNext}
            initialError={initialError}
            initialMessage={initialMessage}
          />
        </section>
      )}

      <div className="space-y-3 text-center text-sm text-muted-foreground">
        <p>Need help with an order? Reach out anytime.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/collections/all">Start shopping</Link>
          </Button>
          {whatsappHref && (
            <Button asChild variant="outline">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
