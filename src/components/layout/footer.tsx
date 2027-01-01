import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { NewsletterForm } from "@/components/layout/newsletter-form";
import { Separator } from "@/components/ui/separator";
import {
  footerGroups as staticFooterGroups,
  siteConfig,
  socialLinks as staticSocialLinks,
  type FooterGroup,
  type SocialLink,
} from "@/config/site";

export interface FooterProps {
  groups?: FooterGroup[];
  tagline?: string;
  businessName?: string;
  gstin?: string;
  socialLinks?: SocialLink[];
  turnstileSiteKey?: string | null;
}

export function Footer({
  groups = staticFooterGroups,
  tagline = siteConfig.tagline,
  businessName = siteConfig.businessName,
  gstin = siteConfig.gstin,
  socialLinks = staticSocialLinks,
  turnstileSiteKey = null,
}: FooterProps) {
  const gridColsClass = groups.length >= 3 ? "lg:grid-cols-5" : "lg:grid-cols-4";

  return (
    <footer className="border-t border-border bg-secondary text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className={`grid grid-cols-1 gap-8 sm:grid-cols-2 ${gridColsClass}`}>
          {/* Column 1: Brand & social */}
          <div className="flex flex-col gap-3">
            <Logo variant="footer" className="w-fit" />
            <p className="text-sm text-muted-foreground">{tagline}</p>
            {socialLinks.length > 0 && (
              <ul className="flex flex-wrap gap-3 pt-1" aria-label="Social links">
                {socialLinks.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                      {social.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer link groups */}
          {groups.map((group) => (
            <div key={group.title} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-primary uppercase">
                {group.title}
              </h2>
              <ul className="flex flex-col">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center rounded-sm text-sm text-foreground transition-colors hover:text-primary hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Column 4: Newsletter */}
          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold tracking-wide text-primary uppercase">
              Stay in touch
            </h2>
            <NewsletterForm turnstileSiteKey={turnstileSiteKey} />
          </div>
        </div>

        <Separator className="my-8" />

        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <p>
              © {siteConfig.copyrightYear} {siteConfig.name}. All rights reserved.
            </p>
            <p>
              {businessName} · GSTIN: {gstin}
            </p>
          </div>
          <p className="font-medium text-foreground">
            Payment arranged after order confirmation
          </p>
        </div>
      </div>
    </footer>
  );
}
