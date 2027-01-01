import { isPlaceholder } from "@/lib/placeholders";
import { normalizeNewsletterUrl } from "./types";

export function escapeEmailHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface RenderNewsletterTemplateInput {
  subject: string;
  heading: string;
  message: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
  businessAddress?: string | null;
  unsubscribeUrl: string;
  siteUrl: string;
}

export function renderNewsletterEmailHtml(input: RenderNewsletterTemplateInput): string {
  const safeImageUrl = normalizeNewsletterUrl(input.imageUrl);
  const safeImageAlt = (input.imageAlt?.trim() || input.heading).trim();
  const safeButtonUrl = normalizeNewsletterUrl(input.buttonUrl, {
    allowRelative: true,
    siteUrl: input.siteUrl,
  });
  const safeButtonText = input.buttonText?.trim() ?? "";
  const safeUnsubUrl =
    normalizeNewsletterUrl(input.unsubscribeUrl, { allowRelative: true, siteUrl: input.siteUrl }) ??
    `${input.siteUrl.replace(/\/+$/, "")}/newsletter/unsubscribe`;
  const rawAddress = input.businessAddress?.trim() ?? "";
  const cleanAddress = rawAddress && !isPlaceholder(rawAddress) ? rawAddress : "";

  const imageBlock = safeImageUrl
    ? `\n    <img src="${escapeEmailHtml(safeImageUrl)}" alt="${escapeEmailHtml(safeImageAlt)}" width="600" style="display:block;width:100%;height:auto">`
    : "";

  const buttonBlock =
    safeButtonUrl && safeButtonText
      ? `\n      <a href="${escapeEmailHtml(safeButtonUrl)}" style="display:inline-block;background:#A01C5C;color:#fff;text-decoration:none;font-weight:bold;padding:14px 28px;border-radius:8px">${escapeEmailHtml(safeButtonText)}</a>`
      : "";

  const addressBlock = cleanAddress ? `<br>${escapeEmailHtml(cleanAddress)}` : "";

  const messageHtml = escapeEmailHtml(input.message).replace(/\r?\n/g, "<br/>");

  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width,initial-scale=1" />` +
    `<title>${escapeEmailHtml(input.subject)}</title></head>` +
    `<body style="margin:0;padding:0;">` +
    `<div style="background:#FBF9FA;padding:24px 12px;font-family:Arial,sans-serif;color:#333">\n` +
    `  <div style="max-width:600px;margin:auto;background:#fff;border:1px solid #E3B9CE;border-radius:12px;overflow:hidden">\n` +
    `    <div style="padding:20px;text-align:center;border-bottom:3px solid #A01C5C">\n` +
    `      <img src="https://gatistwambags.com/brand/logo.png" alt="" width="48">\n` +
    `      <div style="color:#24215F;font-size:22px;font-weight:bold">Gatistwam</div>\n` +
    `    </div>${imageBlock}\n` +
    `    <div style="padding:28px;text-align:center">\n` +
    `      <h1 style="color:#24215F;font-size:26px;margin:0 0 12px">${escapeEmailHtml(input.heading)}</h1>\n` +
    `      <p style="font-size:16px;line-height:1.6">${messageHtml}</p>${buttonBlock}\n` +
    `    </div>\n` +
    `    <div style="background:#F8EFF4;padding:20px;text-align:center;font-size:12px;color:#666;line-height:1.6">\n` +
    `      Handmade eco-friendly bags${addressBlock}<br>\n` +
    `      You received this because you subscribed at gatistwambags.com.<br>\n` +
    `      <a href="${escapeEmailHtml(safeUnsubUrl)}" style="color:#24215F">Unsubscribe</a>\n` +
    `    </div>\n` +
    `  </div>\n` +
    `</div>` +
    `</body></html>`
  );
}

export function renderNewsletterConfirmationHtml({
  confirmUrl,
  unsubscribeUrl,
}: {
  confirmUrl: string;
  unsubscribeUrl: string;
}): string {
  const safeConfirm = escapeEmailHtml(confirmUrl);
  const safeUnsub = escapeEmailHtml(unsubscribeUrl);

  return (
    `<div style="font-family:Arial,sans-serif;color:#1e1b3a;max-width:560px;">` +
    `<h1 style="font-size:20px;color:#24215f;">Confirm your Gatistwam newsletter subscription</h1>` +
    `<p style="font-size:15px;line-height:1.5;">Please confirm your email address to receive updates on new handmade bags and collections. You will not receive newsletters until you confirm.</p>` +
    `<p style="margin:20px 0;">` +
    `<a href="${safeConfirm}" style="display:inline-block;background:#a01c5c;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:6px;">Confirm subscription</a>` +
    `</p>` +
    `<p style="font-size:13px;color:#5f5b73;">If you did not request this, you can safely ignore this email or <a href="${safeUnsub}" style="color:#a01c5c;">unsubscribe</a>.</p>` +
    `</div>`
  );
}
