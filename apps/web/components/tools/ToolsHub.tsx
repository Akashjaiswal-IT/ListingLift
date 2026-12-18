"use client";

import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { appLink } from "~/lib/auth-links";
import { ArrowRight, ImageIcon, PenLine } from "lucide-react";
import { useLanguage } from "~/providers/LanguageContext";
import { MARKETPLACES } from "~/lib/marketplace-image-rules";

/** Free Seller Tools hub: the public photo checkers and the free (signed-in) listing writer. */
export function ToolsHub() {
  const { language } = useLanguage();
  const isHi = language === "hi";
  const { isSignedIn } = useUser();
  return (
    <main className="container mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl font-black tracking-tight sm:text-4xl">{isHi ? "मुफ़्त सेलर टूल्स" : "Free seller tools"}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          {isHi
            ? "अपनी प्रोडक्ट फ़ोटो जाँचें और लिस्टिंग टेक्स्ट लिखें — मुफ़्त।"
            : "Check your product photos and write your listing text - free."}
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ImageIcon className="h-5 w-5 text-primary" aria-hidden="true" />
          {isHi ? "फ़ोटो चेकर + रीसाइज़र (बिना साइनअप)" : "Photo checker + resizer (no sign-up)"}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {MARKETPLACES.map((m) => (
            <li key={m.id}>
              <Link
                href={`/tools/${m.slug}`}
                className="flex items-center justify-between rounded-xl border border-border bg-card p-4 font-semibold transition-colors hover:border-primary/50"
              >
                {isHi ? `${m.name} फ़ोटो चेकर` : `${m.name} photo checker`}
                <ArrowRight className="h-4 w-4 text-primary" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <PenLine className="h-5 w-5 text-primary" aria-hidden="true" />
          {isHi ? "लिस्टिंग टाइटल और विवरण लेखक" : "Listing title & description writer"}
        </h2>
        <Link
          href={appLink("/app/tools/title-writer", isSignedIn)}
          className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
        >
          <span>
            <span className="block font-semibold">{isHi ? "मुफ़्त अकाउंट के साथ मुफ़्त" : "Free with a free account"}</span>
            <span className="block text-sm text-muted-foreground">
              {isHi ? "रोज़ 3 बार तक · कोई क्रेडिट नहीं लगता" : "Up to 3 a day · no credits used"}
            </span>
          </span>
          <ArrowRight className="h-4 w-4 text-primary" aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
