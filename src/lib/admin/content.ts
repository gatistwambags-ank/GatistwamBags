import { z } from "zod";
import { isValidInternalPath } from "@/lib/content/storefront-content";
import { formatPaiseForInput, parseRupeesToPaise } from "./products";

const optionalImageUrlSchema = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .refine((value) => {
    if (value === null) return true;
    if (value.startsWith("/placeholders/")) return true;
    try {
      const parsed = new URL(value);
      return (
        parsed.protocol === "https:" &&
        parsed.hostname === "res.cloudinary.com" &&
        parsed.pathname.includes("/image/upload/")
      );
    } catch {
      return false;
    }
  }, "Image URL must be a Cloudinary HTTPS delivery link or empty.");

const internalHrefSchema = z
  .string()
  .trim()
  .min(1, "Link is required.")
  .max(200, "Link is too long.")
  .refine((value) => isValidInternalPath(value), {
    message: "Link must be an internal path starting with / (no external URLs).",
  });

export const HERO_FOCUS_OPTIONS = [
  "center",
  "left center",
  "right center",
  "top center",
  "bottom center",
] as const;

export const heroSlideFormSchema = z.object({
  id: z.string().uuid().optional(),
  eyebrow: z.string().trim().max(60, "Eyebrow is too long."),
  headlineLine1: z.string().trim().min(1, "Headline line 1 is required.").max(80),
  headlineLine2: z.string().trim().max(80),
  text: z.string().trim().max(240),
  ctaLabel: z.string().trim().min(1, "Button label is required.").max(40),
  ctaHref: internalHrefSchema,
  desktopImageUrl: optionalImageUrlSchema,
  mobileImageUrl: optionalImageUrlSchema,
  imageAlt: z.string().trim().max(160),
  focus: z.enum(HERO_FOCUS_OPTIONS).default("center"),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export type HeroSlideFormInput = z.input<typeof heroSlideFormSchema>;

export const announcementFormSchema = z.object({
  id: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Message is required.").max(140, "Keep announcements concise."),
  sortOrder: z.number().int().min(0).max(9999),
  isActive: z.boolean(),
});

export type AnnouncementFormInput = z.input<typeof announcementFormSchema>;

const optionalExternalUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "Must be a valid https:// or http:// URL.");

export const SITE_SETTING_KEYS = [
  "tagline",
  "business_name",
  "gstin",
  "email",
  "phone",
  "address",
  "support_hours",
  "whatsapp_message",
  "social_instagram",
  "social_facebook",
  "social_pinterest",
  "shipping_fee_paise",
] as const;

export const siteSettingsFormSchema = z.object({
  tagline: z.string().trim().max(120),
  business_name: z.string().trim().max(120),
  gstin: z.string().trim().max(40),
  email: z
    .string()
    .trim()
    .refine((value) => !value || z.string().email().safeParse(value).success, {
      message: "Enter a valid email address.",
    }),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(240),
  support_hours: z.string().trim().max(120),
  whatsapp_message: z.string().trim().max(200),
  social_instagram: optionalExternalUrlSchema,
  social_facebook: optionalExternalUrlSchema,
  social_pinterest: optionalExternalUrlSchema,
  shipping_fee_rupees: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((val) => {
      if (!val) return true;
      const parsed = parseRupeesToPaise(val);
      return parsed.ok && parsed.value !== null && parsed.value >= 0;
    }, "Enter a valid non-negative rupee amount (up to 2 decimal places)."),
});

export type SiteSettingsFormInput = z.input<typeof siteSettingsFormSchema>;

export const reviewStatusSchema = z.enum(["pending", "approved", "hidden"]);
export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const reviewFormSchema = z.object({
  productId: z.string().uuid("Select a valid product."),
  author: z.string().trim().min(1, "Author name is required.").max(80),
  rating: z.number().int().min(1, "Rating must be 1–5.").max(5, "Rating must be 1–5."),
  title: z.string().trim().max(120),
  body: z.string().trim().max(1000),
  verified: z.boolean(),
  status: reviewStatusSchema,
});

export type ReviewFormInput = z.input<typeof reviewFormSchema>;

export interface AdminHeroSlide {
  id: string;
  eyebrow: string;
  headlineLine1: string;
  headlineLine2: string;
  text: string;
  ctaLabel: string;
  ctaHref: string;
  desktopImageUrl: string | null;
  mobileImageUrl: string | null;
  imageAlt: string;
  focus: (typeof HERO_FOCUS_OPTIONS)[number];
  sortOrder: number;
  isActive: boolean;
}

export interface AdminAnnouncement {
  id: string;
  message: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminReview {
  id: string;
  productId: string;
  productName: string;
  author: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: ReviewStatus;
  createdAt: string;
}

export interface AdminReviewProductOption {
  id: string;
  name: string;
  slug: string;
}

export interface AdminSiteSettingsValues {
  tagline: string;
  business_name: string;
  gstin: string;
  email: string;
  phone: string;
  address: string;
  support_hours: string;
  whatsapp_message: string;
  social_instagram: string;
  social_facebook: string;
  social_pinterest: string;
  shipping_fee_rupees: string;
}

export interface AdminContentDbClient {
  from(table: string): {
    select(columns: string): {
      order(
        column: string,
        opts?: { ascending?: boolean },
      ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }> & {
        order(
          column2: string,
          opts2?: { ascending?: boolean },
        ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
      };
      eq(
        column: string,
        value: string,
      ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
    } & PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
    insert(values: Record<string, unknown>): {
      select(columns: string): {
        single(): PromiseLike<{ data: unknown | null; error: { message: string } | null }>;
      };
    } & PromiseLike<{ error: { message: string } | null }>;
    update(values: Record<string, unknown>): {
      eq(
        column: string,
        value: string,
      ): PromiseLike<{ error: { message: string } | null }>;
    };
    upsert(
      values: Array<Record<string, unknown>>,
      opts?: { onConflict?: string },
    ): PromiseLike<{ error: { message: string } | null }>;
    delete(): {
      eq(
        column: string,
        value: string,
      ): PromiseLike<{ error: { message: string } | null }>;
    };
  };
}

function normalizeFocus(value: string | null): (typeof HERO_FOCUS_OPTIONS)[number] {
  return (HERO_FOCUS_OPTIONS as readonly string[]).includes(value ?? "")
    ? (value as (typeof HERO_FOCUS_OPTIONS)[number])
    : "center";
}

export async function listAdminHeroSlides(client: AdminContentDbClient): Promise<AdminHeroSlide[]> {
  const result = await client
    .from("hero_slides")
    .select(
      "id, eyebrow, headline_line1, headline_line2, text, cta_label, cta_href, desktop_image_url, mobile_image_url, image_alt, focus, sort_order, is_active",
    )
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (result.error) throw new Error(`Could not load hero slides: ${result.error.message}`);

  return (
    (result.data ?? []) as Array<{
      id: string;
      eyebrow: string | null;
      headline_line1: string | null;
      headline_line2: string | null;
      text: string | null;
      cta_label: string | null;
      cta_href: string | null;
      desktop_image_url: string | null;
      mobile_image_url: string | null;
      image_alt: string | null;
      focus: string | null;
      sort_order: number;
      is_active: boolean;
    }>
  ).map((row) => ({
    id: row.id,
    eyebrow: row.eyebrow ?? "",
    headlineLine1: row.headline_line1 ?? "",
    headlineLine2: row.headline_line2 ?? "",
    text: row.text ?? "",
    ctaLabel: row.cta_label ?? "",
    ctaHref: row.cta_href ?? "/collections/all",
    desktopImageUrl: row.desktop_image_url,
    mobileImageUrl: row.mobile_image_url,
    imageAlt: row.image_alt ?? "",
    focus: normalizeFocus(row.focus),
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }));
}

export async function listAdminAnnouncements(
  client: AdminContentDbClient,
): Promise<AdminAnnouncement[]> {
  const result = await client
    .from("announcements")
    .select("id, message, sort_order, is_active")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (result.error) throw new Error(`Could not load announcements: ${result.error.message}`);

  return (
    (result.data ?? []) as Array<{
      id: string;
      message: string;
      sort_order: number;
      is_active: boolean;
    }>
  ).map((row) => ({
    id: row.id,
    message: row.message,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }));
}

export async function getAdminSiteSettings(
  client: AdminContentDbClient,
): Promise<AdminSiteSettingsValues> {
  const result = await client.from("site_settings").select("key, value");
  if (result.error) throw new Error(`Could not load site settings: ${result.error.message}`);

  const map = new Map<string, unknown>();
  for (const row of (result.data ?? []) as Array<{ key: string; value: unknown }>) {
    map.set(row.key, row.value);
  }

  const readStr = (key: string) => {
    const val = map.get(key);
    return typeof val === "string" ? val : "";
  };
  const rawShipping = map.get("shipping_fee_paise");
  const shippingFeeRupees =
    typeof rawShipping === "number" && Number.isInteger(rawShipping) && rawShipping >= 0
      ? formatPaiseForInput(rawShipping)
      : "";

  return {
    tagline: readStr("tagline"),
    business_name: readStr("business_name"),
    gstin: readStr("gstin"),
    email: readStr("email"),
    phone: readStr("phone"),
    address: readStr("address"),
    support_hours: readStr("support_hours"),
    whatsapp_message: readStr("whatsapp_message"),
    social_instagram: readStr("social_instagram"),
    social_facebook: readStr("social_facebook"),
    social_pinterest: readStr("social_pinterest"),
    shipping_fee_rupees: shippingFeeRupees,
  };
}

export async function listAdminReviews(
  client: AdminContentDbClient,
): Promise<{ reviews: AdminReview[]; products: AdminReviewProductOption[] }> {
  const [reviewsRes, productsRes] = await Promise.all([
    client
      .from("reviews")
      .select("id, product_id, author, rating, title, body, verified, status, created_at")
      .order("created_at", { ascending: false }),
    client.from("products").select("id, name, slug").order("name", { ascending: true }),
  ]);

  if (reviewsRes.error) throw new Error(`Could not load reviews: ${reviewsRes.error.message}`);
  if (productsRes.error) throw new Error(`Could not load products: ${productsRes.error.message}`);

  const products = (productsRes.data ?? []) as AdminReviewProductOption[];
  const productNameById = new Map(products.map((p) => [p.id, p.name]));

  const reviews: AdminReview[] = (
    (reviewsRes.data ?? []) as Array<{
      id: string;
      product_id: string;
      author: string;
      rating: number;
      title: string | null;
      body: string | null;
      verified: boolean;
      status: ReviewStatus;
      created_at: string;
    }>
  ).map((row) => ({
    id: row.id,
    productId: row.product_id,
    productName: productNameById.get(row.product_id) ?? "Unknown product",
    author: row.author,
    rating: row.rating,
    title: row.title ?? "",
    body: row.body ?? "",
    verified: Boolean(row.verified),
    status: row.status === "approved" || row.status === "hidden" ? row.status : "pending",
    createdAt: row.created_at,
  }));

  return { reviews, products };
}
