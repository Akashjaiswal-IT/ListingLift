"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  MessageCircle,
  ShoppingBag,
  Check,
  Heart,
  Send,
  Bookmark,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { useLanguage } from "~/providers/LanguageContext";
import { toast } from "sonner";
import { AnimatedHero } from "~/components/landing/hero/AnimatedHero";
import { SeeItWorks } from "~/components/landing/SeeItWorks";
import { CategoryGallery } from "~/components/landing/CategoryGallery";
import { FreeNote, PrimaryCta, SampleCta } from "~/components/landing/LandingCta";
import { StickyMobileCta } from "~/components/landing/StickyMobileCta";
import { PackCard } from "~/components/pricing/PackCard";
import { LANDING_PACKS, formatPackPrice } from "~/lib/credit-packs";
import { packOutcome } from "~/lib/pricing";
import { copyToClipboard } from "~/lib/clipboard";
import { parseWhatsAppMarkup } from "~/lib/whatsapp-markup";

type KitTab = "whatsapp" | "meesho" | "instagram";
const KIT_TABS: KitTab[] = ["whatsapp", "meesho", "instagram"];

// Demo copy for the "Your Listing Kit" tabs: the owner's real trolley-bag listing
// (card image + generated copy). Same product and prices (₹1,599 / ₹2,999) on every tab.
// The discount is 46.7%, which every surface rounds DOWN to 46% (wholeDiscountPercent), same as the card.
const KIT_DEMO_IMAGE = "/images/demo-trolley-card.webp";
const KIT_DEMO_ALT = {
  en: "WhatsApp card made by Peshkar AI: dark green American Tourister fabric trolley bag, ₹1,599",
  hi: "Peshkar AI से बना व्हाट्सएप कार्ड: डार्क ग्रीन American Tourister फ़ैब्रिक ट्रॉली बैग, ₹1,599",
};
const KIT_DEMO = {
  whatsapp: {
    cardLabel: { en: "WhatsApp Card", hi: "व्हाट्सएप कार्ड" },
    copyLabel: { en: "WhatsApp Caption", hi: "व्हाट्सएप कैप्शन" },
    caption: {
      en: "Trolley Bag with smooth 4 wheels and telescopic handle\nEasy to carry and durable fabric design\nFront zip pocket for essentials\nPerfect for travel and daily use\n💰 *Price:* ₹1,599 ~₹2,999~ (46% OFF)",
      hi: "स्मूद 4 पहियों और टेलीस्कोपिक हैंडल वाला ट्रॉली बैग\nले जाने में आसान, मज़बूत फ़ैब्रिक डिज़ाइन\nज़रूरी सामान के लिए आगे ज़िप वाली पॉकेट\nसफ़र और रोज़ के इस्तेमाल के लिए बढ़िया\n💰 *कीमत:* ₹1,599 ~₹2,999~ (46% छूट)",
    },
  },
  meesho: {
    cardLabel: { en: "Meesho Listing Preview", hi: "मीशो लिस्टिंग प्रीव्यू" },
    copyLabel: { en: "Meesho Catalog", hi: "मीशो कैटलॉग" },
    productTitle: {
      en: "Trolley Bag with Telescopic Handle and 4 Wheels",
      hi: "टेलीस्कोपिक हैंडल और 4 पहियों वाला ट्रॉली बैग",
    },
    delivery: { en: "Free Delivery · Cash on Delivery", hi: "मुफ़्त डिलीवरी · कैश ऑन डिलीवरी" },
    cta: { en: "Add to Cart", hi: "कार्ट में जोड़ें" },
    catalogTitle: {
      en: "American Tourister Trolley Bag Fabric Dark Green with Telescopic Handle",
      hi: "American Tourister ट्रॉली बैग, फ़ैब्रिक, डार्क ग्रीन, टेलीस्कोपिक हैंडल के साथ",
    },
    category: { en: "Bags, Wallets & Belts > Travel Bags", hi: "बैग, वॉलेट और बेल्ट > ट्रैवल बैग" },
    description: {
      en: "This trolley bag features a durable fabric construction in dark green with light green trim and diagonal stripes. It includes a silver telescopic handle, a front zippered pocket, a top carry handle, and four wheels for easy mobility.",
      hi: "यह ट्रॉली बैग डार्क ग्रीन रंग के मज़बूत फ़ैब्रिक से बना है, जिस पर लाइट ग्रीन ट्रिम और तिरछी धारियां हैं। इसमें सिल्वर टेलीस्कोपिक हैंडल, आगे ज़िप वाली पॉकेट, ऊपर पकड़ने का हैंडल और आसानी से चलाने के लिए चार पहिए हैं।",
    },
  },
  instagram: {
    cardLabel: { en: "Instagram Post", hi: "इंस्टाग्राम पोस्ट" },
    copyLabel: { en: "Instagram Caption", hi: "इंस्टाग्राम कैप्शन" },
    handle: "@yourstore",
    likes: { en: "1,204 likes", hi: "1,204 लाइक्स" },
    caption: {
      en: "Trolley Bag with telescopic handle and 4 wheels\nMove easily with sturdy fabric and smooth rolling wheels\nFront zip pocket keeps essentials close",
      hi: "टेलीस्कोपिक हैंडल और 4 पहियों वाला ट्रॉली बैग\nमज़बूत फ़ैब्रिक और स्मूद पहियों के साथ आसानी से चलें\nआगे की ज़िप पॉकेट ज़रूरी सामान पास रखती है",
    },
    hashtags: "#TrolleyBag #TravelLuggage #WheeledBag #AmericanTourister #TravelEssentials",
  },
  details: {
    title: {
      en: "American Tourister Trolley Bag Fabric Dark Green with Telescopic Handle",
      hi: "American Tourister ट्रॉली बैग, फ़ैब्रिक, डार्क ग्रीन, टेलीस्कोपिक हैंडल के साथ",
    },
    seoDescription: {
      en: "Fabric trolley bag in dark green with light green trim, telescopic handle, front zip pocket, and 4 wheels for easy mobility.",
      hi: "लाइट ग्रीन ट्रिम वाला डार्क ग्रीन फ़ैब्रिक ट्रॉली बैग, टेलीस्कोपिक हैंडल, आगे ज़िप पॉकेट और आसानी से चलाने के लिए 4 पहिए।",
    },
    features: [
      {
        en: "Smooth rolling 4 wheels for effortless transportation",
        hi: "बिना मेहनत ले जाने के लिए स्मूद चलने वाले 4 पहिए",
      },
      {
        en: "Telescopic silver handle extends for comfortable pulling",
        hi: "आराम से खींचने के लिए बढ़ने वाला सिल्वर टेलीस्कोपिक हैंडल",
      },
      {
        en: "Front pocket with zipper for quick access to essentials",
        hi: "ज़रूरी सामान जल्दी निकालने के लिए आगे ज़िप वाली पॉकेट",
      },
      {
        en: "Durable fabric body with contrasting light green trim and stripes",
        hi: "कंट्रास्ट लाइट ग्रीन ट्रिम और धारियों वाली मज़बूत फ़ैब्रिक बॉडी",
      },
    ],
  },
};

// Plain text copied by the Copy button for the active tab
function getKitCopyText(tab: KitTab, lang: "en" | "hi"): string {
  if (tab === "meesho") {
    const m = KIT_DEMO.meesho;
    return [
      m.catalogTitle[lang],
      `${lang === "hi" ? "कैटेगरी" : "Category"}: ${m.category[lang]}`,
      "",
      m.description[lang],
    ].join("\n");
  }
  if (tab === "instagram") {
    return `${KIT_DEMO.instagram.caption[lang]}\n\n${KIT_DEMO.instagram.hashtags}`;
  }
  return KIT_DEMO.whatsapp.caption[lang];
}

export function HomePage() {
  const { t, language } = useLanguage();
  const isHi = language === "hi";
  const [activeTab, setActiveTab] = useState<KitTab>("whatsapp");
  const finalCtaRef = useRef<HTMLElement>(null);
  // "₹499 = 2 full listing kits or 7 quick photos", computed from the real prices.
  const entryPack = LANDING_PACKS[0];
  const entryOutcome = packOutcome(entryPack.credits);
  const [copied, setCopied] = useState(false);

  const handleCopyCaption = async () => {
    const textToCopy = getKitCopyText(activeTab, isHi ? "hi" : "en");
    if (!(await copyToClipboard(textToCopy))) {
      toast.error(isHi ? "कॉपी नहीं हो सका" : "Couldn't copy");
      return;
    }
    setCopied(true);
    toast.success(t.sections.copied);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground transition-colors selection:bg-primary/20">
      {/* Animated hero: drop a photo → copies fly out → processing → listing kit.
          Kept exactly as designed; the scope keeps its original brand colours. */}
      <div className="hero-brand-scope contents">
        <AnimatedHero isHi={isHi} />
      </div>

      {/* See it + How it works: capped before/after by category, three steps, primary CTA */}
      <SeeItWorks isHi={isHi} />

      {/* Your Listing Kit: one compact tabbed panel */}
      <section className="container mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16 space-y-6 border-t border-border/40">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black font-serif tracking-tight">
            {t.sections.step2Title}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {t.sections.step2Subtitle}
          </p>
        </div>

        {/* Platform Tabs */}
        <div className="flex items-center gap-2" role="tablist" aria-label={isHi ? "प्लेटफ़ॉर्म" : "Platform"}>
          {[
            { id: "whatsapp", label: t.sections.tabWhatsapp },
            { id: "meesho", label: t.sections.tabMeesho },
            { id: "instagram", label: t.sections.tabInstagram },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`kit-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`kit-card-${tab.id} kit-copy-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onClick={() => {
                setActiveTab(tab.id as KitTab);
                setCopied(false);
              }}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const i = KIT_TABS.indexOf(tab.id as KitTab);
                const next = KIT_TABS[(i + (e.key === "ArrowRight" ? 1 : KIT_TABS.length - 1)) % KIT_TABS.length]!;
                setActiveTab(next);
                setCopied(false);
                document.getElementById(`kit-tab-${next}`)?.focus();
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 3-Card Grid. Left/middle columns switch with the tab; every tab's panel is stacked in the
            same grid cell so the section keeps one height (no jump) and the columns stay level. */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* Left: platform preview card */}
          <div className="grid">
            {KIT_TABS.map((tab) => {
              const active = activeTab === tab;
              return (
                <div
                  key={tab}
                  id={`kit-card-${tab}`}
                  role="tabpanel"
                  aria-labelledby={`kit-tab-${tab}`}
                  aria-hidden={!active}
                  inert={!active}
                  className={`col-start-1 row-start-1 transition-opacity duration-200 ${
                    active ? "opacity-100" : "opacity-0 invisible pointer-events-none"
                  }`}
                >
                  <div className="h-full flex flex-col p-4 rounded-2xl border border-border bg-card space-y-3 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {KIT_DEMO[tab].cardLabel[isHi ? "hi" : "en"]}
                    </span>

                    {tab === "whatsapp" && (
                      <div className="flex-1 flex flex-col rounded-xl overflow-hidden bg-white border border-stone-200 p-4 space-y-3 text-stone-900">
                        {/* The real 9:16 card already shows the title and price, so it is
                            shown whole (never cropped) instead of repeating them below. */}
                        <div className="mx-auto h-[340px] aspect-[9/16] overflow-hidden rounded-lg bg-stone-50">
                          <img
                            src={KIT_DEMO_IMAGE}
                            alt={KIT_DEMO_ALT[isHi ? "hi" : "en"]}
                            width={1080}
                            height={1920}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        {/* Part of the mock WhatsApp card, not a real button. */}
                        <div aria-hidden="true" className="w-full mt-auto flex h-8 items-center justify-center rounded-md bg-[#25D366] text-white font-bold text-xs">
                          <MessageCircle className="h-3.5 w-3.5 mr-1" />
                          {t.sections.messageToOrder}
                        </div>
                      </div>
                    )}

                    {tab === "meesho" && (
                      <div className="flex-1 flex flex-col rounded-xl overflow-hidden bg-white border border-stone-200 p-4 space-y-3 text-stone-900">
                        <div className="mx-auto h-[270px] aspect-[9/16] overflow-hidden rounded-lg bg-stone-50">
                          <img
                            src={KIT_DEMO_IMAGE}
                            alt={KIT_DEMO_ALT[isHi ? "hi" : "en"]}
                            width={1080}
                            height={1920}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-stone-900">{KIT_DEMO.meesho.productTitle[isHi ? "hi" : "en"]}</h4>
                          <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-sm font-black text-stone-900">₹1,599</span>
                            <span className="text-[10px] text-stone-400 line-through">₹2,999</span>
                            <span className="text-[10px] font-bold text-success">46% {isHi ? "छूट" : "off"}</span>
                          </div>
                          <span className="text-[10px] text-stone-600 font-medium block mt-1">
                            {KIT_DEMO.meesho.delivery[isHi ? "hi" : "en"]}
                          </span>
                        </div>
                        {/* Part of the mock Meesho listing, not a real button. */}
                        <div aria-hidden="true" className="w-full mt-auto flex h-8 items-center justify-center rounded-md bg-stone-900 text-white font-bold text-xs">
                          <ShoppingBag className="h-3.5 w-3.5 mr-1" />
                          {KIT_DEMO.meesho.cta[isHi ? "hi" : "en"]}
                        </div>
                      </div>
                    )}

                    {tab === "instagram" && (
                      <div className="flex-1 flex flex-col rounded-xl overflow-hidden bg-white border border-stone-200 text-stone-900">
                        <div className="flex items-center gap-2 px-3 py-2">
                          <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600 p-[2px]">
                            <div className="h-full w-full rounded-full bg-white flex items-center justify-center text-[9px] font-black">
                              YS
                            </div>
                          </div>
                          <span className="text-xs font-bold">{KIT_DEMO.instagram.handle}</span>
                        </div>
                        <div className="mx-auto h-[340px] aspect-[9/16] bg-stone-50">
                          <img
                            src={KIT_DEMO_IMAGE}
                            alt={KIT_DEMO_ALT[isHi ? "hi" : "en"]}
                            width={1080}
                            height={1920}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="flex items-center gap-3 px-3 pt-2.5">
                          <Heart className="h-5 w-5" aria-hidden="true" />
                          <MessageCircle className="h-5 w-5" aria-hidden="true" />
                          <Send className="h-5 w-5" aria-hidden="true" />
                          <Bookmark className="h-5 w-5 ml-auto" aria-hidden="true" />
                        </div>
                        <span className="text-xs font-bold px-3 pt-1.5 pb-3 mt-auto block">
                          {KIT_DEMO.instagram.likes[isHi ? "hi" : "en"]}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Middle: platform copy with One-Click Copy */}
          <div className="grid">
            {KIT_TABS.map((tab) => {
              const active = activeTab === tab;
              const lang = isHi ? "hi" : "en";
              return (
                <div
                  key={tab}
                  id={`kit-copy-${tab}`}
                  role="tabpanel"
                  aria-labelledby={`kit-tab-${tab}`}
                  aria-hidden={!active}
                  inert={!active}
                  className={`col-start-1 row-start-1 transition-opacity duration-200 ${
                    active ? "opacity-100" : "opacity-0 invisible pointer-events-none"
                  }`}
                >
                  <div className="h-full flex flex-col p-5 rounded-2xl border border-border bg-card space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {KIT_DEMO[tab].copyLabel[lang]}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCopyCaption}
                        className="h-7 text-xs gap-1 font-bold text-primary"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copied ? t.sections.copied : t.sections.copyCaption}
                      </Button>
                    </div>

                    {tab === "whatsapp" && (
                      <div className="flex-1 p-4 rounded-xl bg-muted/40 border border-border/60 text-xs whitespace-pre-wrap leading-relaxed">
                        {/* Shown as WhatsApp shows it (bold price, struck MRP); Copy keeps the raw markers. */}
                        {parseWhatsAppMarkup(KIT_DEMO.whatsapp.caption[lang]).map((seg, i) => (
                          <span
                            key={i}
                            className={[
                              seg.bold ? "font-bold" : "",
                              seg.strike ? "line-through text-muted-foreground" : "",
                              seg.italic ? "italic" : "",
                            ].join(" ").trim() || undefined}
                          >
                            {seg.text}
                          </span>
                        ))}
                      </div>
                    )}

                    {tab === "meesho" && (
                      <div className="flex-1 p-4 rounded-xl bg-muted/40 border border-border/60 text-xs leading-relaxed space-y-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                            {isHi ? "टाइटल" : "Title"}
                          </span>
                          <p className="font-semibold text-foreground mt-0.5">{KIT_DEMO.meesho.catalogTitle[lang]}</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                            {isHi ? "कैटेगरी" : "Category"}
                          </span>
                          <p className="text-foreground mt-0.5">{KIT_DEMO.meesho.category[lang]}</p>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-muted-foreground block">
                            {isHi ? "विवरण" : "Description"}
                          </span>
                          <p className="mt-1 text-muted-foreground">{KIT_DEMO.meesho.description[lang]}</p>
                        </div>
                      </div>
                    )}

                    {tab === "instagram" && (
                      <div className="flex-1 p-4 rounded-xl bg-muted/40 border border-border/60 text-xs leading-relaxed space-y-3">
                        <p className="whitespace-pre-wrap">{KIT_DEMO.instagram.caption[lang]}</p>
                        <p className="text-primary font-medium break-words">{KIT_DEMO.instagram.hashtags}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: AI Product Details & Download Entire Kit */}
          <div className="h-full flex flex-col p-5 rounded-2xl bg-[#161311] text-[#FAF7F2] border border-stone-800 space-y-3.5 shadow-md">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block">
              {t.sections.aiProductDetails}
            </span>

            <div className="space-y-1">
              <span className="text-[10px] text-stone-400 block uppercase">
                {t.sections.aiGeneratedTitle}
              </span>
              <div className="p-3 rounded-lg bg-stone-900 border border-stone-800 text-xs font-semibold text-white">
                {KIT_DEMO.details.title[isHi ? "hi" : "en"]}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-stone-400 block uppercase">
                {isHi ? "एसईओ विवरण" : "SEO description"}
              </span>
              <p className="text-xs text-stone-300 leading-relaxed">
                {KIT_DEMO.details.seoDescription[isHi ? "hi" : "en"]}
              </p>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] text-stone-400 block uppercase">
                {t.sections.keyFeatures}
              </span>
              <ul className="space-y-1.5 text-xs text-stone-300">
                {KIT_DEMO.details.features.map((feature) => (
                  <li key={feature.en} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-success shrink-0" aria-hidden="true" />
                    {feature[isHi ? "hi" : "en"]}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-auto pt-2">
              <PrimaryCta isHi={isHi} position="listing_kit" className="w-full" />
            </div>
          </div>
        </div>
      </section>

      {/* Full kits by category: the seller's phone photos next to everything Peshkar made */}
      <CategoryGallery isHi={isHi} />

      {/* Pricing summary: outcomes first, the four packs, everything else on /pricing */}
      <section className="container mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16 space-y-8 border-t border-border/40">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge className="bg-primary/10 text-primary border-primary/20 font-bold px-3.5 py-1 text-xs uppercase tracking-wider">
            {t.pricingPage.badge}
          </Badge>
          <h2 className="text-2xl sm:text-4xl font-black font-serif tracking-tight text-foreground">
            {t.pricingPage.title}{" "}
            <span className="text-primary italic">{t.pricingPage.titleAccent}</span>
          </h2>
          <p className="text-sm sm:text-base font-semibold text-foreground">
            {isHi
              ? `${formatPackPrice(entryPack)} = ${entryOutcome.kits} पूरी लिस्टिंग किट या ${entryOutcome.quick} क्विक फ़ोटो`
              : `${formatPackPrice(entryPack)} = ${entryOutcome.kits} full listing kits or ${entryOutcome.quick} quick photos`}
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {t.pricingPage.subtitle}
          </p>
        </div>

        {/* Credit packs: the same card component as the /pricing page */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {LANDING_PACKS.map((pack) => (
            <PackCard key={pack.id} pack={{ ...pack, isPopular: pack.id === "standard" }} href="/pricing" />
          ))}
        </div>

        <p className="text-center">
          <Link href="/pricing" className="text-sm font-bold text-primary underline-offset-4 hover:underline">
            {isHi ? "सभी विकल्प देखें — अपनी पसंद के क्रेडिट और सवाल-जवाब →" : "See all options — custom credit amount and FAQs →"}
          </Link>
        </p>
      </section>

      {/* Final call to action */}
      <section ref={finalCtaRef} className="border-t border-border/40 bg-primary/5">
        <div className="container mx-auto max-w-3xl px-4 py-12 text-center space-y-4 sm:py-16">
          <h2 className="font-serif text-2xl font-black tracking-tight sm:text-3xl">
            {isHi ? "आपकी अगली लिस्टिंग, कुछ ही मिनटों में" : "Your next listing, ready in minutes"}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <PrimaryCta isHi={isHi} position="final" />
            <SampleCta isHi={isHi} position="final" />
          </div>
          <FreeNote isHi={isHi} />
        </div>
      </section>

      <StickyMobileCta isHi={isHi} hideWhenVisible={finalCtaRef} />
    </div>
  );
}
