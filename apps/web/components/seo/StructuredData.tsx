import { LANDING_PACKS } from "~/lib/credit-packs";

const siteUrl = "https://www.peshkarai.in";
const socialPreviewImage = `${siteUrl}/images/peshkar-social-preview.png`;

function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export function SiteStructuredData() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${siteUrl}/#organization`,
            name: "Peshkar AI",
            url: siteUrl,
            logo: `${siteUrl}/icon.svg`,
            email: "peshkarai.support@gmail.com",
          },
          {
            "@type": "WebSite",
            "@id": `${siteUrl}/#website`,
            name: "Peshkar AI",
            url: siteUrl,
            publisher: { "@id": `${siteUrl}/#organization` },
          },
        ],
      }}
    />
  );
}

export function SoftwareApplicationStructuredData() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Peshkar AI",
        url: siteUrl,
        image: socialPreviewImage,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "AI product photography, marketplace listing copy, and social selling content for Indian e-commerce sellers.",
        publisher: { "@id": `${siteUrl}/#organization` },
        // Built from the parity-tested landing packs so these can never drift from what is charged.
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "INR",
          lowPrice: String(Math.min(...LANDING_PACKS.map((p) => p.priceRupees))),
          highPrice: String(Math.max(...LANDING_PACKS.map((p) => p.priceRupees))),
          offerCount: LANDING_PACKS.length,
          offers: LANDING_PACKS.map((p) => ({
            "@type": "Offer",
            price: String(p.priceRupees),
            priceCurrency: "INR",
            name: `${p.credits} credits`,
          })),
        },
      }}
    />
  );
}
