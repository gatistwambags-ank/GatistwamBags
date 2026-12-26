"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, EyeOff, MessageSquare, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  AdminReview,
  AdminReviewProductOption,
  ReviewStatus,
} from "@/lib/admin/content";
import {
  createReviewAction,
  deleteReviewAction,
  updateReviewStatusAction,
} from "@/lib/admin/content-actions";

export interface ReviewsManagerProps {
  reviews: AdminReview[];
  products: AdminReviewProductOption[];
}

const statusBadgeVariant = {
  approved: "eco",
  pending: "handmade",
  hidden: "sale",
} as const;

const selectClassName =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

export function ReviewsManager({ reviews, products }: ReviewsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [filter, setFilter] = React.useState<"all" | ReviewStatus>("all");
  const [formOpen, setFormOpen] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<AdminReview | null>(null);

  const [productId, setProductId] = React.useState(products[0]?.id ?? "");
  const [author, setAuthor] = React.useState("");
  const [rating, setRating] = React.useState("5");
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [verified, setVerified] = React.useState(true);
  const [status, setStatus] = React.useState<ReviewStatus>("approved");
  const [error, setError] = React.useState<string | null>(null);

  const visibleReviews =
    filter === "all" ? reviews : reviews.filter((r) => r.status === filter);

  const openAdd = () => {
    setProductId(products[0]?.id ?? "");
    setAuthor("");
    setRating("5");
    setTitle("");
    setBody("");
    setVerified(true);
    setStatus("approved");
    setError(null);
    setFormOpen(true);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createReviewAction({
        productId,
        author,
        rating: Number(rating),
        title,
        body,
        verified,
        status,
      });
      if (!result.ok) {
        setError(result.error ?? "Could not add review.");
        return;
      }
      toast.success(result.message ?? "Review added.");
      setFormOpen(false);
      router.refresh();
    });
  };

  const handleStatus = (review: AdminReview, nextStatus: ReviewStatus) => {
    startTransition(async () => {
      const result = await updateReviewStatusAction(review.id, nextStatus);
      if (!result.ok) {
        toast.error(result.error ?? "Could not update review.");
        return;
      }
      toast.success(result.message ?? "Updated.");
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteReviewAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error ?? "Could not delete review.");
        return;
      }
      toast.success(result.message ?? "Deleted.");
      setDeleteTarget(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reviews">
          {(["all", "pending", "approved", "hidden"] as const).map((key) => (
            <Button
              key={key}
              type="button"
              variant={filter === key ? "default" : "outline"}
              onClick={() => setFilter(key)}
            >
              {key === "all"
                ? `All (${reviews.length})`
                : `${key.charAt(0).toUpperCase() + key.slice(1)} (${reviews.filter((r) => r.status === key).length})`}
            </Button>
          ))}
        </div>

        <Button type="button" onClick={openAdd} disabled={isPending || products.length === 0}>
          <Plus className="size-4" aria-hidden="true" />
          <span>Add review</span>
        </Button>
      </div>

      {visibleReviews.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="size-6" />}
          title="No reviews here"
          description={
            products.length === 0
              ? "Add a product before adding reviews."
              : "Add a review or change the status filter above."
          }
        />
      ) : (
        <ul aria-label="Reviews" className="space-y-3">
          {visibleReviews.map((review) => (
            <li
              key={review.id}
              className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-base font-semibold text-primary">
                    {review.author}
                  </span>
                  <span className="text-sm font-medium text-foreground">{review.rating}/5</span>
                  <Badge variant={statusBadgeVariant[review.status] ?? "handmade"}>
                    {review.status || "pending"}
                  </Badge>
                  {review.verified && <Badge variant="new">Verified</Badge>}
                </div>
                <p className="text-xs font-medium text-muted-foreground">{review.productName}</p>
                {review.title && <p className="text-sm font-semibold text-foreground">{review.title}</p>}
                {review.body && <p className="break-words text-sm text-muted-foreground">{review.body}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                {review.status !== "approved" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleStatus(review, "approved")}
                  >
                    <Check className="size-4" aria-hidden="true" />
                    <span>Approve</span>
                  </Button>
                )}
                {review.status !== "hidden" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleStatus(review, "hidden")}
                  >
                    <EyeOff className="size-4" aria-hidden="true" />
                    <span>Hide</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Delete review by ${review.author}`}
                  disabled={isPending}
                  onClick={() => setDeleteTarget(review)}
                  className="text-destructive hover:border-destructive hover:bg-destructive/5 hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader className="pr-10">
            <DialogTitle>Add review</DialogTitle>
            <DialogDescription>Only approved reviews are visible on the storefront.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="rev-product">Product</Label>
              <select
                id="rev-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className={selectClassName}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Author" htmlFor="rev-author">
                {(props) => (
                  <Input
                    {...props}
                    required
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Aditi R"
                  />
                )}
              </FormField>
              <div className="space-y-1.5">
                <Label htmlFor="rev-rating">Rating</Label>
                <select
                  id="rev-rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className={selectClassName}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} star{n === 1 ? "" : "s"}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <FormField label="Title" htmlFor="rev-title">
              {(props) => (
                <Input {...props} value={title} onChange={(e) => setTitle(e.target.value)} />
              )}
            </FormField>
            <FormField label="Review" htmlFor="rev-body">
              {(props) => (
                <Textarea
                  {...props}
                  className="min-h-24"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              )}
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rev-status">Status</Label>
                <select
                  id="rev-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ReviewStatus)}
                  className={selectClassName}
                >
                  <option value="approved">Approved (visible)</option>
                  <option value="pending">Pending</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
              <div className="flex items-center gap-3 pt-2 sm:pt-7">
                <Checkbox
                  id="rev-verified"
                  checked={verified}
                  onCheckedChange={(checked) => setVerified(checked === true)}
                />
                <Label htmlFor="rev-verified" className="cursor-pointer">
                  Verified buyer
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending}>
                Add review
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pr-10">
            <DialogTitle>Delete review?</DialogTitle>
            <DialogDescription>
              Permanently delete the review by <strong>{deleteTarget?.author}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" loading={isPending} onClick={handleConfirmDelete}>
              Delete review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
