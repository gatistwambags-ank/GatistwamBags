import Link from "next/link";
import { CustomerReviewDialog } from "@/components/reviews/customer-review-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stars } from "@/components/ui/stars";
import { getReviewStatusBadge, type CustomerReviewState } from "@/lib/reviews/types";

export interface ProductReviewPromptProps {
  productId: string;
  productName: string;
  productSlug: string;
  isSignedIn: boolean;
  defaultAuthor?: string;
  reviewState: CustomerReviewState;
}

export function ProductReviewPrompt({
  productId,
  productName,
  productSlug,
  isSignedIn,
  defaultAuthor = "",
  reviewState,
}: ProductReviewPromptProps) {
  if (!isSignedIn) {
    return (
      <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-card p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h3 className="font-heading text-base font-semibold text-primary">Write a review</h3>
          <p className="text-sm text-muted-foreground">
            Sign in to review products from your delivered orders.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/account?next=${encodeURIComponent(`/products/${productSlug}#reviews`)}`}>
            Write a review
          </Link>
        </Button>
      </div>
    );
  }

  if (!reviewState.canReview) {
    return (
      <div className="rounded-lg border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">
          Only customers with a delivered order for this product can write a review.
        </p>
      </div>
    );
  }

  const existing = reviewState.review;

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-5">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-base font-semibold text-primary">
              {existing ? "Your review" : "Write a review"}
            </h3>
            {existing && (() => {
              const badge = getReviewStatusBadge(existing.status);
              return <Badge variant={badge.variant}>{badge.label}</Badge>;
            })()}
          </div>
          <p className="text-sm text-muted-foreground">
            {existing
              ? "Editing your review sends it back to pending approval."
              : "Share your experience with this bag. New reviews stay pending until approved."}
          </p>
        </div>

        <CustomerReviewDialog
          productId={productId}
          productName={productName}
          defaultAuthor={defaultAuthor}
          existingReview={existing}
          triggerLabel={existing ? "Edit review" : "Write a review"}
        />
      </div>

      {existing && (
        <div className="space-y-1.5 rounded-md border border-border bg-background p-4 text-sm">
          <Stars rating={existing.rating} size="sm" />
          {existing.title && (
            <p className="font-heading font-semibold text-foreground">{existing.title}</p>
          )}
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{existing.body}</p>
          <p className="text-xs text-muted-foreground">By {existing.author}</p>
        </div>
      )}
    </div>
  );
}
