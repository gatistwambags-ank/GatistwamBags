import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { readCatalogSource } from "@/lib/server-env";
import {
  mapRawCustomerReview,
  type CustomerReviewRecord,
  type CustomerReviewState,
} from "./types";

export interface ProductReviewViewerContext {
  isSignedIn: boolean;
  defaultAuthor: string;
  reviewState: CustomerReviewState;
}

export async function getProductReviewViewerContext(
  productId: string,
): Promise<ProductReviewViewerContext | null> {
  if (readCatalogSource() !== "supabase") {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return {
        isSignedIn: false,
        defaultAuthor: "",
        reviewState: { canReview: false, review: null },
      };
    }

    const rawFullName = userData.user.user_metadata?.full_name ?? userData.user.user_metadata?.name;
    const defaultAuthor =
      typeof rawFullName === "string" && rawFullName.trim().length > 0 ? rawFullName.trim() : "";

    const { data, error } = await supabase.rpc("get_customer_review_state", {
      p_product_id: productId,
    });

    if (error || !data) {
      return {
        isSignedIn: true,
        defaultAuthor,
        reviewState: { canReview: false, review: null },
      };
    }

    const parsed = data as { can_review?: boolean; review?: unknown };
    return {
      isSignedIn: true,
      defaultAuthor,
      reviewState: {
        canReview: Boolean(parsed.can_review),
        review: mapRawCustomerReview(parsed.review),
      },
    };
  } catch (err) {
    console.error(
      "Could not load product review state:",
      err instanceof Error ? err.message : "unknown error",
    );
    return null;
  }
}

export async function listCustomerOwnReviewsFromServer(): Promise<CustomerReviewRecord[]> {
  if (readCatalogSource() !== "supabase") {
    return [];
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("list_customer_own_reviews");
    if (error || !Array.isArray(data)) {
      if (error) {
        console.error("Could not load customer reviews:", error.message);
      }
      return [];
    }

    return data
      .map(mapRawCustomerReview)
      .filter((item): item is CustomerReviewRecord => item !== null);
  } catch (err) {
    console.error(
      "Could not load customer reviews:",
      err instanceof Error ? err.message : "unknown error",
    );
    return [];
  }
}
