"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitCustomerReviewAction } from "@/lib/reviews/actions";
import {
  getReviewStatusBadge,
  MAX_REVIEW_AUTHOR_LENGTH,
  MAX_REVIEW_BODY_LENGTH,
  MAX_REVIEW_TITLE_LENGTH,
  type CustomerReviewRecord,
} from "@/lib/reviews/types";
import { cn } from "@/lib/utils";

export interface CustomerReviewDialogProps {
  productId: string;
  productName: string;
  defaultAuthor?: string;
  existingReview?: CustomerReviewRecord | null;
  triggerLabel?: string;
  triggerVariant?: "default" | "outline" | "ghost";
  triggerClassName?: string;
  onSubmitted?: (review: CustomerReviewRecord) => void;
}

export function CustomerReviewDialog({
  productId,
  productName,
  defaultAuthor = "",
  existingReview = null,
  triggerLabel,
  triggerVariant = "outline",
  triggerClassName,
  onSubmitted,
}: CustomerReviewDialogProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [rating, setRating] = React.useState<number>(existingReview?.rating ?? 5);
  const [author, setAuthor] = React.useState<string>(existingReview?.author || defaultAuthor);
  const [title, setTitle] = React.useState<string>(existingReview?.title ?? "");
  const [body, setBody] = React.useState<string>(existingReview?.body ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});

  const starRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const isEditing = Boolean(existingReview);
  const label = triggerLabel ?? (isEditing ? "Edit review" : "Write a review");

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setRating(existingReview?.rating ?? 5);
      setAuthor(existingReview?.author || defaultAuthor);
      setTitle(existingReview?.title ?? "");
      setBody(existingReview?.body ?? "");
      setError(null);
      setFieldErrors({});
    }
  };

  const handleStarKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, value: number) => {
    let nextValue: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      nextValue = Math.min(5, value + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      nextValue = Math.max(1, value - 1);
    } else if (event.key === "Home") {
      nextValue = 1;
    } else if (event.key === "End") {
      nextValue = 5;
    }

    if (nextValue !== null) {
      event.preventDefault();
      setRating(nextValue);
      starRefs.current[nextValue - 1]?.focus();
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await submitCustomerReviewAction({
        productId,
        author,
        rating,
        title,
        body,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not submit your review.");
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        return;
      }

      toast.success(result.message ?? "Your review is pending approval.");
      if (result.review && onSubmitted) {
        onSubmitted(result.review);
      }
      setOpen(false);
      router.refresh();
    });
  };

  const authorId = `rev-author-${productId}`;
  const titleId = `rev-title-${productId}`;
  const bodyId = `rev-body-${productId}`;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant={triggerVariant} className={triggerClassName}>
          {label}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="pr-10">
          <DialogTitle>{isEditing ? "Edit your review" : "Write a review"}</DialogTitle>
          <DialogDescription>
            {productName}.{" "}
            {isEditing
              ? "Saving changes sends your review back to pending approval."
              : "New reviews appear publicly after our team approves them."}
          </DialogDescription>
        </DialogHeader>

        {existingReview && (() => {
          const badge = getReviewStatusBadge(existingReview.status);
          return (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Current status:</span>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </div>
          );
        })()}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <Label id={`rev-rating-label-${productId}`}>Rating</Label>
            <div
              role="radiogroup"
              aria-labelledby={`rev-rating-label-${productId}`}
              className="flex items-center gap-1"
            >
              {[1, 2, 3, 4, 5].map((starValue) => {
                const selected = starValue <= rating;
                const isChecked = starValue === rating;
                return (
                  <button
                    key={starValue}
                    ref={(el) => {
                      starRefs.current[starValue - 1] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isChecked}
                    aria-label={`${starValue} ${starValue === 1 ? "star" : "stars"}`}
                    tabIndex={isChecked ? 0 : -1}
                    onClick={() => setRating(starValue)}
                    onKeyDown={(e) => handleStarKeyDown(e, starValue)}
                    className={cn(
                      "inline-flex size-11 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      selected
                        ? "border-card-border bg-brand-soft/60 text-brand"
                        : "border-border bg-background text-muted-foreground hover:bg-accent",
                    )}
                  >
                    <Star
                      className={cn("size-5", selected && "fill-current")}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-sm font-medium text-foreground">{rating} / 5</span>
            </div>
            {fieldErrors.rating && (
              <p role="alert" className="text-xs text-destructive">
                {fieldErrors.rating}
              </p>
            )}
          </div>

          <FormField
            label="Display name"
            htmlFor={authorId}
            hint="Shown publicly beside your review. Do not enter your email or phone."
            error={fieldErrors.author}
            required
          >
            {(props) => (
              <Input
                {...props}
                required
                maxLength={MAX_REVIEW_AUTHOR_LENGTH}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Aditi R"
              />
            )}
          </FormField>

          <FormField
            label="Title (optional)"
            htmlFor={titleId}
            error={fieldErrors.title}
          >
            {(props) => (
              <Input
                {...props}
                maxLength={MAX_REVIEW_TITLE_LENGTH}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Sturdy everyday bag"
              />
            )}
          </FormField>

          <div className="space-y-1.5">
            <FormField
              label="Your review"
              htmlFor={bodyId}
              error={fieldErrors.body}
              required
            >
              {(props) => (
                <Textarea
                  {...props}
                  required
                  maxLength={MAX_REVIEW_BODY_LENGTH}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share how the bag feels, holds up, and fits your daily carry."
                  className="min-h-24 text-sm"
                />
              )}
            </FormField>
            <p className="text-right text-xs text-muted-foreground tabular-nums">
              {body.length} / {MAX_REVIEW_BODY_LENGTH}
            </p>
          </div>

          <p className="text-xs text-muted-foreground">
            Reviews are text only (no photos) and stay pending until approved.
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              {isEditing ? "Update review" : "Submit review"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
