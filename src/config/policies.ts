import { freeShippingThresholdPaise } from "@/config/shop";
import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/money";

export interface PolicySection {
  id: string;
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export interface Policy {
  slug: "shipping" | "returns" | "privacy" | "terms";
  title: string;
  description: string;
  sections: PolicySection[];
}

const freeShippingLabel = formatINR(freeShippingThresholdPaise);

export interface PolicySiteDetails {
  businessName: string;
  address: string;
  email: string;
  phone: string;
  supportHours: string;
}

const defaultPolicyDetails: PolicySiteDetails = {
  businessName: siteConfig.businessName,
  address: siteConfig.address,
  email: siteConfig.email,
  phone: siteConfig.phone,
  supportHours: siteConfig.supportHours,
};

// TODO(client): have all four policies reviewed for accuracy and Indian legal compliance before launch.
export function buildPolicies(details: PolicySiteDetails = defaultPolicyDetails): Policy[] {
  return [
  {
    slug: "shipping",
    title: "Shipping policy",
    description: "How we pack, dispatch, and deliver orders across India.",
    sections: [
      {
        id: "order-processing",
        heading: "Order processing time",
        paragraphs: [
          "Ready-to-ship bags are checked, packed, and handed to our courier partner in small batches. TODO(client): confirm standard processing window in working days.",
        ],
      },
      {
        id: "delivery-areas",
        heading: "Delivery areas",
        paragraphs: [
          "We currently ship to serviceable pincodes across India. TODO(client): confirm any excluded regions or international shipping plans.",
        ],
      },
      {
        id: "delivery-times",
        heading: "Delivery times",
        paragraphs: [
          "Orders usually arrive in a few working days depending on your location and courier routing. TODO(client): confirm regional delivery estimates.",
        ],
      },
      {
        id: "shipping-charges",
        heading: "Shipping charges",
        paragraphs: [
          `Orders of ${freeShippingLabel} or above qualify for free shipping. Orders below ${freeShippingLabel} carry a standard shipping fee of ${formatINR(9900)}.`,
        ],
      },
      {
        id: "order-tracking",
        heading: "Order tracking",
        paragraphs: [
          "Once dispatched, tracking details are sent to the email address or phone number provided at checkout. TODO(client): confirm notification channels.",
        ],
      },
      {
        id: "delayed-or-lost",
        heading: "Delayed or lost parcels",
        paragraphs: [
          "Weather, local holidays, or courier volume may occasionally delay a parcel. If tracking shows no movement for TODO(client): days, contact us so we can investigate with the courier.",
        ],
      },
      {
        id: "wrong-address",
        heading: "Wrong or incomplete address",
        paragraphs: [
          "Please double-check your address and pincode before placing an order. If you notice a mistake, contact us immediately before dispatch. Re-delivery charges may apply if a parcel is returned due to an incorrect address.",
        ],
      },
      {
        id: "contact-us",
        heading: "Contact us",
        paragraphs: [
          `For shipping questions, reach us at ${details.email} or ${details.phone} (${details.supportHours}).`,
        ],
      },
    ],
  },
  {
    slug: "returns",
    title: "Returns and refunds policy",
    description: "Eligibility, timelines, and steps for returns, exchanges, and cancellations.",
    sections: [
      {
        id: "handmade-note",
        heading: "Handmade products note",
        paragraphs: [
          "Every Gatistwam bag is stitched by hand. Slight variations in stitch lines, dimensions, or fabric prints are natural characteristics of handmade work and are not treated as defects.",
        ],
      },
      {
        id: "return-window",
        heading: "Return and exchange window",
        paragraphs: [
          "You may request a return or exchange within TODO(client): days of delivery, subject to the eligibility rules below.",
        ],
      },
      {
        id: "eligibility",
        heading: "Items eligible and not eligible",
        items: [
          "Eligible: unused, unwashed items returned in original packaging with tags intact.",
          "Not eligible: used, washed, or customer-damaged items, and customised or bulk orders. TODO(client): confirm final exclusions.",
        ],
      },
      {
        id: "how-to-request",
        heading: "How to request a return",
        paragraphs: [
          `Message us on WhatsApp or email ${details.email} with your order number, reason for return, and clear photos of the item.`,
        ],
      },
      {
        id: "inspection",
        heading: "Inspection",
        paragraphs: [
          "Returned parcels are inspected once they reach our workshop. We will confirm whether the return is approved or declined.",
        ],
      },
      {
        id: "refunds",
        heading: "Refunds",
        paragraphs: [
          "Approved refunds are arranged directly with you within TODO(client): working days after inspection. Bank settlement times may add a few extra days.",
        ],
      },
      {
        id: "exchanges",
        heading: "Exchanges",
        paragraphs: [
          "Exchanges depend on stock availability. If the requested variant is unavailable, we will offer a store credit or refund. TODO(client): confirm exchange policy.",
        ],
      },
      {
        id: "cancellations",
        heading: "Cancellations",
        paragraphs: [
          "Orders may be cancelled before dispatch by contacting us promptly with your order number. Dispatched orders follow the return process above.",
        ],
      },
      {
        id: "damaged-wrong",
        heading: "Damaged or wrong items",
        paragraphs: [
          "If you receive a damaged or incorrect item, contact us within TODO(client): hours of delivery with photos of the outer parcel and product so we can resolve it quickly.",
        ],
      },
      {
        id: "return-shipping-cost",
        heading: "Return shipping cost",
        paragraphs: [
          "TODO(client): confirm whether return shipping is free for defects/wrong items and who pays for change-of-mind returns.",
        ],
      },
      {
        id: "contact-us",
        heading: "Contact us",
        paragraphs: [
          `For return or refund help, contact ${details.email} or ${details.phone}.`,
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    description: "How Gatistwam collects, uses, stores, and protects personal information.",
    sections: [
      {
        id: "who-we-are",
        heading: "Who we are",
        paragraphs: [
          `This policy applies to ${details.businessName} (${siteConfig.name}), located at ${details.address}.`,
        ],
      },
      {
        id: "information-collected",
        heading: "Information we collect",
        items: [
          "Contact details such as your name, email address, and phone number.",
          "Delivery address and order history details needed to fulfil orders.",
          "Newsletter email address if you choose to subscribe and confirm via email (existing customers are never subscribed automatically; every newsletter includes an unsubscribe link).",
          "Basic device and usage data (such as browser type and pages visited) to keep the site running reliably.",
        ],
      },
      {
        id: "how-we-use",
        heading: "How we use your information",
        items: [
          "To process, pack, ship, and support your orders.",
          "To answer enquiries sent by email or WhatsApp.",
          "To improve site reliability and prevent fraudulent orders.",
        ],
      },
      {
        id: "payments",
        heading: "Payments",
        paragraphs: [
          "Online payments are not currently processed on this website. After you place an order request, our team contacts you directly to confirm availability and arrange payment. We never collect or store card numbers, CVVs, or UPI PINs.",
        ],
      },
      {
        id: "data-sharing",
        heading: "Who we share data with",
        paragraphs: [
          "We share only the minimum data needed with trusted service providers: our courier partners, email (Resend), database (Supabase), image hosting (Cloudinary), and hosting provider (Cloudflare). TODO(client): confirm final provider list.",
        ],
      },
      {
        id: "cookies",
        heading: "Cookies and similar technologies",
        paragraphs: [
          "We use browser storage (such as localStorage) to remember your shopping cart and wishlist on this device. TODO(client): update if advertising or analytics cookies are added.",
        ],
      },
      {
        id: "retention",
        heading: "How long we keep data",
        paragraphs: [
          "We retain order and billing records for as long as required under Indian tax and accounting laws, and delete other personal data when no longer needed. TODO(client): confirm exact retention periods.",
        ],
      },
      {
        id: "security",
        heading: "Security",
        paragraphs: [
          "We use HTTPS encryption and restricted access controls to protect personal information, though no online transmission is completely risk-free.",
        ],
      },
      {
        id: "your-rights",
        heading: "Your rights",
        paragraphs: [
          "Subject to applicable Indian law, including the Digital Personal Data Protection Act, 2023, you may request access to, correction of, or erasure of your personal data, and may withdraw consent for optional communications.",
        ],
      },
      {
        id: "children",
        heading: "Children",
        paragraphs: [
          "Our store is intended for adults making purchases. We do not knowingly collect personal data directly from children without parental consent.",
        ],
      },
      {
        id: "changes",
        heading: "Changes to this policy",
        paragraphs: [
          "We may update this policy as our store evolves. Updated versions will be posted on this page with the revised date.",
        ],
      },
      {
        id: "grievance-officer",
        heading: "Grievance officer and contact",
        items: [
          `Name: ${siteConfig.grievanceOfficer.name}`,
          `Email: ${siteConfig.grievanceOfficer.email}`,
          `Phone: ${siteConfig.grievanceOfficer.phone}`,
          `Hours: ${siteConfig.grievanceOfficer.hours}`,
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms and conditions",
    description: "Rules governing use of the Gatistwam storefront and purchases.",
    sections: [
      {
        id: "acceptance",
        heading: "Acceptance of terms",
        paragraphs: [
          `By accessing or ordering from ${siteConfig.name}, you agree to these terms and our linked policies.`,
        ],
      },
      {
        id: "eligibility",
        heading: "Eligibility",
        paragraphs: [
          "You must be legally able to enter into a binding contract under Indian law to place an order on this website.",
        ],
      },
      {
        id: "products-descriptions",
        heading: "Products and descriptions",
        paragraphs: [
          "Because our bags are handmade, minor differences in stitching, dimensions, or print placement may occur. Colours displayed on screens may also vary slightly from the physical item.",
        ],
      },
      {
        id: "pricing-taxes",
        heading: "Pricing and taxes",
        paragraphs: [
          "All prices are listed in Indian Rupees (INR). TODO(client): confirm whether displayed prices are inclusive of GST. We may correct obvious pricing errors before dispatching an order.",
        ],
      },
      {
        id: "orders-acceptance",
        heading: "Orders and acceptance",
        paragraphs: [
          "You can browse products and add items to your cart without signing in, but you must be signed in to your account to check out and place an order. An order confirmation acknowledges receipt of your request. We reserve the right to cancel orders due to stock unavailability, pricing errors, or suspected fraud, with a full refund if payment was captured.",
        ],
      },
      {
        id: "payments",
        heading: "Payments",
        paragraphs: [
          "Online payments are not currently enabled on this website. Orders are confirmed and dispatched only after our team contacts you and confirms payment directly.",
        ],
      },
      {
        id: "shipping-delivery",
        heading: "Shipping and delivery",
        paragraphs: [
          "Dispatch, delivery estimates, and shipping fees are governed by our Shipping policy (/policies/shipping).",
        ],
      },
      {
        id: "returns-refunds",
        heading: "Returns, refunds and cancellations",
        paragraphs: [
          "Eligibility, timelines, and cancellation rules are governed by our Returns and refunds policy (/policies/returns).",
        ],
      },
      {
        id: "intellectual-property",
        heading: "Intellectual property",
        paragraphs: [
          `All text, product photos, illustrations, and branding on this website belong to ${details.businessName} and may not be reused without written permission.`,
        ],
      },
      {
        id: "acceptable-use",
        heading: "Acceptable use",
        paragraphs: [
          "You agree not to misuse the website, interfere with its security, or submit false order or contact information.",
        ],
      },
      {
        id: "limitation-liability",
        heading: "Limitation of liability",
        paragraphs: [
          "To the extent permitted by Indian law, our liability for any claim relating to a purchase is limited to the amount paid for that order.",
        ],
      },
      {
        id: "governing-law",
        heading: "Governing law and jurisdiction",
        paragraphs: [
          "These terms are governed by the laws of India, and disputes are subject to the courts at TODO(client): city, India.",
        ],
      },
      {
        id: "changes",
        heading: "Changes to these terms",
        paragraphs: [
          "We may revise these terms from time to time. Continued use of the site after changes are posted constitutes acceptance.",
        ],
      },
      {
        id: "contact-us",
        heading: "Contact us",
        paragraphs: [
          `For questions about these terms, contact ${details.email} or ${details.phone}.`,
        ],
      },
    ],
  },
];
}

export const policies: Policy[] = buildPolicies();

export const policySlugs: Policy["slug"][] = policies.map((policy) => policy.slug);

export function getPolicyBySlug(
  slug: string,
  details?: PolicySiteDetails,
): Policy | undefined {
  const list = details ? buildPolicies(details) : policies;
  return list.find((policy) => policy.slug === slug);
}
