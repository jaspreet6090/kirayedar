import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Public pages can be crawled; the signed-in app, the API and tenant QR pages cannot.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/guide", "/sign-up", "/sign-in"],
        disallow: [
          "/api/",
          "/dashboard",
          "/properties",
          "/financial",
          "/verify-otp",
          "/forgot-password",
          "/*/bed-info/",
          "/*/mess-menu",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
