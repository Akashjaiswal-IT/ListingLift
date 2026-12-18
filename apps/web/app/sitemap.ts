import type { MetadataRoute } from "next";
import { MARKETPLACES } from "~/lib/marketplace-image-rules";

const siteUrl = "https://www.peshkarai.in";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/pricing`,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/tools`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    // Free marketplace photo checkers (public, no sign-in)
    ...MARKETPLACES.map((m) => ({
      url: `${siteUrl}/tools/${m.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${siteUrl}/terms`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/privacy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/refund-policy`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/acceptable-use`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
