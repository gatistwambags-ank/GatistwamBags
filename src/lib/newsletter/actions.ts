"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createSupabaseRouteClient } from "@/lib/auth/supabase-server";
import { verifyTurnstileToken } from "@/lib/checkout/turnstile";
import { sendNewsletterConfirmationEmail } from "@/lib/email/resend";
import { getSiteUrl } from "@/lib/seo/site-url";
import { getTurnstileSecretKey, readCatalogSource } from "@/lib/server-env";
import {
  NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE,
  newsletterSignupSchema,
} from "./types";

export interface NewsletterActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

const tokenSchema = z.string().trim().min(32, "Invalid link token.").max(128);

export async function subscribeNewsletterAction(rawInput: unknown): Promise<NewsletterActionResult> {
  if (readCatalogSource() !== "supabase") {
    return {
      ok: false,
      error: "Newsletter signup is not available right now. Please try again later.",
    };
  }

  const parsed = newsletterSignupSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please enter a valid email address",
    };
  }

  const headerStore = await headers();
  const remoteIp =
    headerStore.get("cf-connecting-ip") ??
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null;

  // Enforce Cloudflare Turnstile before creating pending rows or sending emails.
  const turnstileSecret = getTurnstileSecretKey();
  if (turnstileSecret) {
    const verification = await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      secretKey: turnstileSecret,
      remoteIp,
    });
    if (!verification.ok) {
      return { ok: false, error: verification.error ?? "Verification failed. Please try again." };
    }
  } else if (process.env.NODE_ENV === "production") {
    console.error("TURNSTILE_SECRET_KEY is missing in production for newsletter signup.");
    return {
      ok: false,
      error: "Newsletter signup verification is not configured right now.",
    };
  }

  const supabase = await createSupabaseRouteClient();
  const { data, error } = await supabase.rpc("request_newsletter_signup", {
    p_email: parsed.data.email,
    p_rate_key: remoteIp,
  });

  if (error) {
    if (/too many/i.test(error.message)) {
      return { ok: false, error: "Too many signup requests right now. Please try again later." };
    }
    console.error("Newsletter signup RPC failed:", error.message);
    return { ok: false, error: "Could not complete signup right now. Please try again." };
  }

  const payload = data as {
    should_send?: boolean;
    confirm_token?: string;
    unsubscribe_token?: string;
  } | null;

  if (payload?.should_send && payload.confirm_token && payload.unsubscribe_token) {
    const siteUrl = getSiteUrl();
    const confirmUrl = `${siteUrl}/newsletter/confirm?token=${encodeURIComponent(payload.confirm_token)}`;
    const unsubscribeUrl = `${siteUrl}/newsletter/unsubscribe?token=${encodeURIComponent(payload.unsubscribe_token)}`;

    const emailRes = await sendNewsletterConfirmationEmail({
      to: parsed.data.email,
      confirmUrl,
      unsubscribeUrl,
      idempotencyKey: `nl-confirm-${payload.confirm_token.slice(0, 32)}`,
    });
    if (!emailRes.ok && !emailRes.skipped) {
      console.error("Newsletter confirmation email failed:", emailRes.error);
    }
  }

  // Always return the SAME neutral message whether or not the email already existed.
  return {
    ok: true,
    message: NEWSLETTER_SIGNUP_NEUTRAL_MESSAGE,
  };
}

export async function confirmNewsletterAction(token: string): Promise<NewsletterActionResult> {
  if (readCatalogSource() !== "supabase") {
    return { ok: false, error: "Newsletter confirmation is unavailable right now." };
  }

  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return { ok: false, error: "This confirmation link is invalid or incomplete." };
  }

  const supabase = await createSupabaseRouteClient();
  const { data, error } = await supabase.rpc("confirm_newsletter_subscription", {
    p_token: parsed.data,
  });

  if (error) {
    return { ok: false, error: "Could not confirm your subscription. Please try again." };
  }

  const ok = Boolean((data as { ok?: boolean } | null)?.ok);
  if (!ok) {
    return {
      ok: false,
      error: "This confirmation link is invalid, already used, or has expired.",
    };
  }

  return {
    ok: true,
    message: "You're subscribed! Thank you for confirming your email address.",
  };
}

export async function unsubscribeNewsletterAction(token: string): Promise<NewsletterActionResult> {
  if (readCatalogSource() !== "supabase") {
    return { ok: false, error: "Unsubscribe is unavailable right now." };
  }

  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) {
    return { ok: false, error: "This unsubscribe link is invalid or incomplete." };
  }

  const supabase = await createSupabaseRouteClient();
  const { data, error } = await supabase.rpc("unsubscribe_newsletter", {
    p_token: parsed.data,
  });

  if (error) {
    return { ok: false, error: "Could not unsubscribe right now. Please try again." };
  }

  const ok = Boolean((data as { ok?: boolean } | null)?.ok);
  if (!ok) {
    return { ok: false, error: "This unsubscribe link is invalid or no longer active." };
  }

  return {
    ok: true,
    message: "You have been unsubscribed and will no longer receive newsletters.",
  };
}
