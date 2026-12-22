// Site-wide facts used by metadata, the sitemap, robots.txt and structured data.

/** Public address of the site. Set NEXT_PUBLIC_HOSTED_URL on Vercel to the live domain. */
export const SITE_URL = (process.env.NEXT_PUBLIC_HOSTED_URL || "https://kirayedar.jaspreet.dev").replace(/\/+$/, "");

export const SITE_NAME = "Kirayedar";

export const SITE_TITLE = "Kirayedar: Hostel & PG Management Software";

export const SITE_DESCRIPTION =
  "Kirayedar is hostel and PG management software for owners. Track beds, tenants, rent dues, deposits and expenses, charge monthly rent automatically and give every bed a tenant QR code.";

export const SITE_KEYWORDS = [
  "hostel management software",
  "PG management software",
  "PG management app",
  "paying guest management",
  "hostel rent management",
  "rent collection app",
  "tenant management software",
  "rent tracker for landlords",
  "co-living management",
  "flat rental management",
  "hostel software India",
  "Kirayedar",
];
