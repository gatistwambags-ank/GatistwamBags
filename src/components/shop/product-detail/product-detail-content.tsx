import Link from "next/link";
import { notFound } from "next/navigation";
import { Section } from "@/components/layout/section";
import { ProductCarousel } from "@/components/shop/product-carousel";
import { SectionHeader } from "@/components/shop/section-header";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Stars } from "@/components/ui/stars";
import { catalog } from "@/lib/catalog";
import { env } from "@/lib/env";
import { getProductReviewViewerContext } from "@/lib/reviews/server";
import { buildBreadcrumbJsonLd, buildProductJsonLd, serializeJsonLd } from "@/lib/seo/json-ld";
import { BuyBox } from "./buy-box";
import { HandmadeNote } from "./handmade-note";
import { ProductAccordions } from "./product-accordions";
import { ProductGallery } from "./product-gallery";
import { ProductReviewPrompt } from "./product-review-prompt";
import { ReviewList } from "./review-list";
import { ReviewSummary } from "./review-summary";

export interface ProductDetailContentProps {
  slug: string;
}

const badgeLabels = {
  handmade: "Handmade",
  new: "New",
  eco: "Eco-friendly",
} as const;

export async function ProductDetailContent({ slug }: ProductDetailContentProps) {
  const product = await catalog.getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const [category, productReviews, relatedProducts, reviewViewer] = await Promise.all([
    catalog.getCategoryBySlug(product.categorySlug),
    catalog.getReviewsForProduct(product.id),
    catalog.getRelatedProducts(product.id, 8),
    getProductReviewViewerContext(product.id),
  ]);

  const siteUrl = env.NEXT_PUBLIC_SITE_URL;
  const categoryName = category?.name ?? "Shop";
  const categoryHref = category ? `/collections/${category.slug}` : "/collections/all";

  const productJsonLd = buildProductJsonLd({ product, siteUrl });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(
    [
      { name: "Home", path: "/" },
      { name: categoryName, path: categoryHref },
      { name: product.name, path: `/products/${product.slug}` },
    ],
    siteUrl,
  );

  return (
    <div className="pb-20 md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />

      <Section className="pt-6 pb-12 md:pt-8 md:pb-16">
        <div className="space-y-6">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: categoryName, href: categoryHref },
              { label: product.name },
            ]}
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="self-start lg:sticky lg:top-24">
              <ProductGallery images={product.images} productName={product.name} />
            </div>

            <div className="space-y-5">
              {product.badges.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {product.badges.map((badge) => (
                    <Badge key={badge} variant={badge}>
                      {badgeLabels[badge]}
                    </Badge>
                  ))}
                </div>
              )}

              <h1 className="font-heading text-3xl font-bold tracking-tight text-primary lg:text-4xl">
                {product.name}
              </h1>

              <div>
                {product.rating.count > 0 ? (
                  <Link
                    href="#reviews"
                    className="inline-flex min-h-8 items-center rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Stars rating={product.rating.average} count={product.rating.count} size="sm" />
                  </Link>
                ) : (
                  <p className="text-sm text-muted-foreground">No reviews yet</p>
                )}
              </div>

              <p className="text-base leading-relaxed text-muted-foreground">
                {product.shortDescription}
              </p>

              <BuyBox product={product} siteUrl={siteUrl} />

              <HandmadeNote />

              <ProductAccordions product={product} />
            </div>
          </div>
        </div>
      </Section>

      <Section id="reviews">
        <div className="space-y-8">
          <SectionHeader title="Customer reviews" />
          <ReviewSummary reviews={productReviews} />
          {reviewViewer && (
            <ProductReviewPrompt
              productId={product.id}
              productName={product.name}
              productSlug={product.slug}
              isSignedIn={reviewViewer.isSignedIn}
              defaultAuthor={reviewViewer.defaultAuthor}
              reviewState={reviewViewer.reviewState}
            />
          )}
          <ReviewList reviews={productReviews} />
        </div>
      </Section>

      {relatedProducts.length > 0 && (
        <Section id="related-products" tone="tint">
          <div className="space-y-8">
            <SectionHeader title="You may also like" href={categoryHref} />
            <ProductCarousel products={relatedProducts} label="You may also like" />
          </div>
        </Section>
      )}

      <div id="pdp-end" />
    </div>
  );
}
