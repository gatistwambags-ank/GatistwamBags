import { z } from "zod";

export const MAX_REVIEW_AUTHOR_LENGTH = 80;
export const MAX_REVIEW_TITLE_LENGTH = 120;
export const MAX_REVIEW_BODY_LENGTH = 1000;

export const customerReviewFormSchema = z.object({
  productId: z.string().uuid("Invalid product."),
  author: z
    .string()
    .trim()
    .min(1, "Enter your display name.")
    .max(MAX_REVIEW_AUTHOR_LENGTH, `Display name must be ${MAX_REVIEW_AUTHOR_LENGTH} characters or fewer.`),
  rating: z
    .number()
    .int("Choose a rating from 1 to 5 stars.")
    .min(1, "Choose a rating from 1 to 5 stars.")
    .max(5, "Choose a rating from 1 to 5 stars."),
  title: z
    .string()
    .trim()
    .max(MAX_REVIEW_TITLE_LENGTH, `Title must be ${MAX_REVIEW_TITLE_LENGTH} characters or fewer.`)
    .optional()
    .default(""),
  body: z
    .string()
    .trim()
    .min(1, "Write a short review.")
    .max(MAX_REVIEW_BODY_LENGTH, `Review must be ${MAX_REVIEW_BODY_LENGTH} characters or fewer.`),
});

export type CustomerReviewFormInput = z.input<typeof customerReviewFormSchema>;

export type CustomerReviewStatus = "pending" | "approved" | "hidden";

export interface ReviewStatusBadgeInfo {
  label: string;
  variant: "handmade" | "eco" | "sale";
}

export const REVIEW_STATUS_BADGE: Record<CustomerReviewStatus, ReviewStatusBadgeInfo> = {
  pending: { label: "Pending approval", variant: "handmade" },
  approved: { label: "Approved", variant: "eco" },
  hidden: { label: "Hidden", variant: "sale" },
};

export function getReviewStatusBadge(status: unknown): ReviewStatusBadgeInfo {
  if (status === "approved") return REVIEW_STATUS_BADGE.approved;
  if (status === "hidden") return REVIEW_STATUS_BADGE.hidden;
  return REVIEW_STATUS_BADGE.pending;
}

export interface CustomerReviewRecord {
  id: string;
  productId: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  status: CustomerReviewStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerReviewState {
  canReview: boolean;
  review: CustomerReviewRecord | null;
}

function normalizeReviewStatus(raw: unknown): CustomerReviewStatus {
  if (raw === "approved" || raw === "hidden") return raw;
  return "pending";
}

export function mapRawCustomerReview(raw: unknown): CustomerReviewRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.product_id !== "string") return null;

  return {
    id: row.id,
    productId: row.product_id,
    author: typeof row.author === "string" ? row.author : "",
    rating: typeof row.rating === "number" ? row.rating : 5,
    title: typeof row.title === "string" ? row.title : "",
    body: typeof row.body === "string" ? row.body : "",
    status: normalizeReviewStatus(row.status),
    createdAt: typeof row.created_at === "string" ? row.created_at : "",
    updatedAt: typeof row.updated_at === "string" ? row.updated_at : "",
  };
}
