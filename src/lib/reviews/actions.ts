"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseRouteClient } from "@/lib/auth/supabase-server";
import { readCatalogSource } from "@/lib/server-env";
import {
  customerReviewFormSchema,
  mapRawCustomerReview,
  type CustomerReviewFormInput,
  type CustomerReviewRecord,
} from "./types";

export interface SubmitReviewResult {
  ok: boolean;
  action?: "created" | "updated";
  review?: CustomerReviewRecord;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function submitCustomerReviewAction(
  input: CustomerReviewFormInput,
): Promise<SubmitReviewResult> {
  if (readCatalogSource() !== "supabase") {
    return { ok: false, error: "Reviews require Supabase catalog mode." };
  }

  const supabase = await createSupabaseRouteClient();
  const { data: userData, error: authError } = await supabase.auth.getUser();
  if (authError || !userData.user) {
    return { ok: false, error: "You must be signed in to submit a review." };
  }

  const parsed = customerReviewFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check your review.",
      fieldErrors,
    };
  }

  const { data, error } = await supabase.rpc("submit_customer_review", {
    p_product_id: parsed.data.productId,
    p_author: parsed.data.author,
    p_rating: parsed.data.rating,
    p_title: parsed.data.title || null,
    p_body: parsed.data.body,
  });

  if (error) {
    return { ok: false, error: error.message || "Could not submit your review." };
  }

  const payload = data as { action?: string; review?: unknown } | null;
  const review = mapRawCustomerReview(payload?.review);
  const action = payload?.action === "updated" ? "updated" : "created";

  revalidatePath("/account");
  revalidatePath("/reviews");
  revalidatePath("/admin/reviews");
  revalidatePath("/products", "layout");
  revalidatePath("/");

  return {
    ok: true,
    action,
    review: review ?? undefined,
    message:
      action === "updated"
        ? "Your updated review has been submitted and is pending approval."
        : "Your review has been submitted and is pending approval.",
  };
}
