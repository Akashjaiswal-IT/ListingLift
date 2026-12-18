import type { Metadata } from "next";
import { ToolsHub } from "~/components/tools/ToolsHub";

export const metadata: Metadata = {
  title: "Free Seller Tools for Amazon, Flipkart & Meesho",
  description:
    "Free tools for Amazon, Flipkart and Meesho sellers: check your product photo against marketplace image rules, resize it, and write listing titles and descriptions.",
  alternates: { canonical: "/tools" },
};

export default function Page() {
  return <ToolsHub />;
}
