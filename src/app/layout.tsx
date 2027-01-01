import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Jost, Poppins } from "next/font/google";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { FloatingButtons } from "@/components/layout/floating-buttons";
import { Footer } from "@/components/layout/footer";
import { SiteHeader } from "@/components/layout/site-header";
import { StorefrontOnly } from "@/components/layout/storefront-chrome";
import { Toaster } from "@/components/ui/sonner";
import { seoConfig } from "@/config/seo";
import { buildFooterGroups, buildNavItems, catalog } from "@/lib/catalog";
import { getAnnouncements, getSiteSettings } from "@/lib/content/storefront-content";
import { env } from "@/lib/env";
import { getSiteUrl, isIndexableSite } from "@/lib/seo/site-url";
import "./globals.css";

export const dynamic = "force-dynamic";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-poppins",
});

const jost = Jost({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jost",
});

const siteUrl = getSiteUrl();
const indexable = isIndexableSite();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: seoConfig.defaultTitle,
    template: seoConfig.titleTemplate,
  },
  description: seoConfig.defaultDescription,
  openGraph: {
    siteName: "Gatistwam",
    locale: seoConfig.locale,
    type: "website",
    ...(seoConfig.defaultOgImage ? { images: [seoConfig.defaultOgImage] } : {}),
  },
  twitter: {
    card: seoConfig.defaultOgImage ? "summary_large_image" : "summary",
  },
  ...(indexable ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  themeColor: "#24215F",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [categories, announcementMessages, settings] = await Promise.all([
    catalog.getCategories(),
    getAnnouncements(),
    getSiteSettings(),
  ]);
  const navItems = buildNavItems(categories);
  const footerGroups = buildFooterGroups(categories);
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
    env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
    null;

  return (
    <html lang="en" className={`${poppins.variable} ${jost.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
        >
          Skip to content
        </a>
        <StorefrontOnly>
          <AnnouncementBar messages={announcementMessages} />
          <SiteHeader navItems={navItems} />
        </StorefrontOnly>
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <StorefrontOnly>
          <Footer
            groups={footerGroups}
            tagline={settings.tagline}
            businessName={settings.businessName}
            gstin={settings.gstin}
            socialLinks={settings.socialLinks}
            turnstileSiteKey={turnstileSiteKey}
          />
          <FloatingButtons whatsappMessage={settings.whatsappMessage} />
          <Suspense fallback={null}>
            <CartDrawer />
          </Suspense>
        </StorefrontOnly>
        <Toaster />
      </body>
    </html>
  );
}
