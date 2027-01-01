import { normalizeNewsletterUrl } from "./types";

// NOTE: No custom HTML template was attached below the prompt, so this uses a
// clean, responsive, escaped Gatistwam default template. Replace the markup inside
// renderNewsletterEmailHtml() when you share your custom HTML template.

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
  buttonText?: string | null;
  buttonUrl?: string | null;
  unsubscribeUrl: string;
  siteUrl: string;
}

export function renderNewsletterEmailHtml(input: RenderNewsletterTemplateInput): string {
  const safeImageUrl = normalizeNewsletterUrl(input.imageUrl);
  const safeButtonUrl = normalizeNewsletterUrl(input.buttonUrl, {
    allowRelative: true,
    siteUrl: input.siteUrl,
  });
  const safeButtonText = input.buttonText?.trim() ?? "";
  const safeUnsubUrl =
    normalizeNewsletterUrl(input.unsubscribeUrl, { allowRelative: true, siteUrl: input.siteUrl }) ??
    `${input.siteUrl.replace(/\/+$/, "")}/newsletter/unsubscribe`;
  const safeHomeUrl = normalizeNewsletterUrl(input.siteUrl) ?? "https://gatistwam.in";

  const imageBlock = safeImageUrl
    ? `<tr><td style="padding:0 0 20px 0;">` +
      `<img src="${escapeEmailHtml(safeImageUrl)}" alt="${escapeEmailHtml(input.heading)}" style="display:block;width:100%;max-width:560px;height:auto;border-radius:8px;border:1px solid #e6e0e6;" />` +
      `</td></tr>`
    : "";

  const buttonBlock =
    safeButtonUrl && safeButtonText
      ? `<tr><td style="padding:20px 0 8px 0;">` +
        `<a href="${escapeEmailHtml(safeButtonUrl)}" style="display:inline-block;background:#24215f;color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;padding:12px 24px;border-radius:6px;">` +
        `${escapeEmailHtml(safeButtonText)}</a></td></tr>`
      : "";

  const messageHtml = escapeEmailHtml(input.message).replace(/\r?\n/g, "<br/>");

  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width,initial-scale=1" />` +
    `<title>${escapeEmailHtml(input.subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:#fbf9fa;color:#1e1b3a;font-family:Arial,sans-serif;">` +
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fbf9fa;padding:24px 12px;">` +
    `<tr><td align="center">` +
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e6e0e6;border-radius:10px;padding:24px;">` +
    `<tr><td style="padding:0 0 16px 0;border-bottom:1px solid #e6e0e6;">` +
    `<a href="${escapeEmailHtml(safeHomeUrl)}" style="font-size:20px;font-weight:bold;color:#24215f;text-decoration:none;">Gatistwam</a>` +
    `</td></tr>` +
    `<tr><td style="padding:20px 0 12px 0;">` +
    `<h1 style="margin:0;font-size:22px;line-height:1.3;color:#24215f;">${escapeEmailHtml(input.heading)}</h1>` +
    `</td></tr>` +
    imageBlock +
    `<tr><td style="font-size:15px;line-height:1.6;color:#1e1b3a;">${messageHtml}</td></tr>` +
    buttonBlock +
    `<tr><td style="padding:24px 0 0 0;margin-top:24px;border-top:1px solid #e6e0e6;font-size:12px;line-height:1.5;color:#5f5b73;">` +
    `You are receiving this email because you confirmed your subscription to the Gatistwam newsletter.<br/>` +
    `<a href="${escapeEmailHtml(safeUnsubUrl)}" style="color:#a01c5c;text-decoration:underline;">Unsubscribe</a>` +
    `</td></tr>` +
    `</table></td></tr></table></body></html>`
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
