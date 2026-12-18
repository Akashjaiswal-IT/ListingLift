import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MARKETPLACES, ruleForSlug } from "~/lib/marketplace-image-rules";
import { CheckerPage } from "~/components/tools/CheckerPage";

export function generateStaticParams() {
  return MARKETPLACES.map((r) => ({ slug: r.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const rule = ruleForSlug((await params).slug);
  if (!rule) return {};
  return {
    title: `Free ${rule.name} Product Image Checker`,
    description: `Check if your product photo meets ${rule.name} image requirements - white background, size, product fill, shape and sharpness - and download it resized for ${rule.name}. Free, no sign-up, your photo is never uploaded.`,
    alternates: { canonical: `/tools/${rule.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const rule = ruleForSlug((await params).slug);
  if (!rule) notFound();
  return <CheckerPage marketplaceId={rule.id} />;
}
