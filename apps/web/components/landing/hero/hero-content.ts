// Copy and demo data for the animated landing hero. Images live in /public/hero/
// (raw.webp, studio-white.webp, studio-podium.webp) and are placeholders that can
// be swapped by replacing the files - nothing else references their content.

export const HERO_IMAGES = {
  raw: "/hero/raw.webp",
  studioWhite: "/hero/studio-white.webp",
  studioPodium: "/hero/studio-podium.webp",
} as const;

type Copy = { en: string; hi: string };

export const HERO_COPY = {
  headline: { en: "Your shortcut to a", hi: "फ़ोन फ़ोटो से" } as Copy,
  headlineAccent: { en: "ready listing", hi: "तैयार लिस्टिंग" } as Copy,
  // Money-first: what the seller saves (no photographer, no studio), then what they get.
  subhead: {
    en: "No photographer, no studio. Turn one phone photo into marketplace-ready studio photos, listing text and WhatsApp cards in minutes.",
    hi: "न फ़ोटोग्राफ़र, न स्टूडियो। एक फ़ोन फ़ोटो से कुछ ही मिनटों में मार्केटप्लेस के लिए तैयार स्टूडियो फ़ोटो, लिस्टिंग टेक्स्ट और व्हाट्सएप कार्ड पाएं।",
  } as Copy,
  // The ONE primary call to action used everywhere on the landing page.
  ctaPrimary: { en: "Upload your photo — free", hi: "अपनी फ़ोटो डालें — मुफ़्त" } as Copy,
  // The only secondary call to action.
  ctaSample: { en: "Try a sample photo", hi: "सैंपल फ़ोटो से आज़माएँ" } as Copy,
  freeNote: { en: "3 free credits on sign-up · no card needed", hi: "साइनअप पर 3 मुफ़्त क्रेडिट · कोई कार्ड नहीं चाहिए" } as Copy,
  dropHint: {
    en: "Tap here or drop your product photo",
    hi: "यहाँ टैप करें या अपनी प्रोडक्ट फ़ोटो डालें",
  } as Copy,
  preparing: { en: "Preparing your photo…", hi: "आपकी फ़ोटो तैयार हो रही है…" } as Copy,

  idleTitle: { en: "Drop a product photo", hi: "प्रोडक्ट फ़ोटो यहाँ डालें" } as Copy,
  idleHint: {
    en: "Straight from your phone — a messy background is fine.",
    hi: "सीधे फ़ोन से — बिखरा बैकग्राउंड भी चलेगा।",
  } as Copy,
  activeTitle: { en: "Teal school backpack", hi: "टील स्कूल बैग" } as Copy,
  processing: { en: "Processing", hi: "प्रोसेस हो रहा है" } as Copy,
  ready: { en: "Kit ready", hi: "किट तैयार" } as Copy,
  readyNote: {
    en: "5 assets ready to publish — photos, social posts, listing and SEO.",
    hi: "5 एसेट्स पब्लिश के लिए तैयार — फ़ोटो, सोशल पोस्ट, लिस्टिंग और SEO।",
  } as Copy,
  cursorTag: { en: "Reseller", hi: "सेलर" } as Copy,

  differenceTitle: { en: "See the difference", hi: "फ़र्क़ देखिए" } as Copy,
  differenceSubtitle: {
    en: "Real phone photos, and what Peshkar made from them. Pick a category.",
    hi: "असली फ़ोन फ़ोटो, और Peshkar ने उनसे क्या बनाया। कैटेगरी चुनें।",
  } as Copy,
};

// Trust points shown next to the primary CTA. Each one is true in the product today:
// generation starts from the seller's own photo, failed generations are refunded automatically
// (refundListingCharge), credits have no expiry, and checkout is Razorpay (UPI, cards, netbanking).
export const TRUST_POINTS: Copy[] = [
  { en: "Made from your real product photo", hi: "आपकी असली प्रोडक्ट फ़ोटो से बनी" },
  { en: "Failed generation? Credits refunded automatically", hi: "जेनरेशन फ़ेल? क्रेडिट अपने-आप वापस" },
  { en: "Credits never expire", hi: "क्रेडिट कभी एक्सपायर नहीं होते" },
  { en: "Pay with UPI", hi: "UPI से भुगतान" },
];

// Three short steps for the merged "See it / How it works" section.
export const HOW_STEPS: { title: Copy; body: Copy }[] = [
  {
    title: { en: "Upload a phone photo", hi: "फ़ोन से फ़ोटो डालें" },
    body: { en: "Any background is fine — a bed, a table, the floor.", hi: "कोई भी बैकग्राउंड चलेगा — बिस्तर, टेबल या ज़मीन।" },
  },
  {
    title: { en: "Peshkar makes your listing kit", hi: "Peshkar आपकी लिस्टिंग किट बनाता है" },
    body: {
      en: "White-background marketplace photos, styled shots, title, bullet points and WhatsApp / Instagram cards.",
      hi: "सफ़ेद बैकग्राउंड वाली मार्केटप्लेस फ़ोटो, स्टाइल्ड शॉट, टाइटल, बुलेट पॉइंट और व्हाट्सएप / इंस्टाग्राम कार्ड।",
    },
  },
  {
    title: { en: "Share and sell", hi: "शेयर करें और बेचें" },
    body: {
      en: "Share to WhatsApp, Meesho and Amazon, or download a ZIP and a Meesho-ready Excel sheet.",
      hi: "व्हाट्सएप, मीशो और अमेज़ॅन पर शेयर करें, या ZIP और मीशो के लिए तैयार एक्सेल शीट डाउनलोड करें।",
    },
  },
];

// One checklist item per result tile, in reveal order.
export const HERO_STEPS: Copy[] = [
  { en: "Studio photo", hi: "स्टूडियो फ़ोटो" },
  { en: "Podium shot", hi: "पोडियम शॉट" },
  { en: "WhatsApp card", hi: "व्हाट्सएप कार्ड" },
  { en: "Instagram post", hi: "इंस्टाग्राम पोस्ट" },
  { en: "Listing & SEO", hi: "लिस्टिंग और SEO" },
];

// Demo product shown in every result card (same prices everywhere). It must match the WhatsApp
// card image used in How it works (/card-previews/studio-terracotta.jpg: ₹899, MRP ₹1,499, 40% off).
export const HERO_PRODUCT = {
  title: "Teal School Backpack",
  price: "₹899",
  mrp: "₹1,499",
  off: { en: "40% off", hi: "40% छूट" } as Copy,
  store: "yourstore",
  storeName: "Your Store",
  orderCta: { en: "Order on WhatsApp", hi: "व्हाट्सएप पर ऑर्डर करें" } as Copy,
  likes: { en: "1,204 likes", hi: "1,204 लाइक्स" } as Copy,
  igCaption: "Back to school in style 🎒 Water-resistant, padded laptop sleeve.",
  igTags: "#schoolbag #backpack #meesho",
  listingTitle: "Teal School Backpack | 30L Water-Resistant Laptop Bag",
  category: "Bags & Luggage › Backpacks",
  bullets: ["Padded 15.6\" laptop sleeve", "2 side mesh bottle pockets", "Water-resistant polyester"],
  seoUrl: "yourstore.in › backpacks",
  seoTitle: "Teal School Backpack – 30L Laptop Bag | ₹899",
  seoMeta: "Water-resistant 30L school backpack with a padded laptop sleeve. Free delivery & COD across India.",
  keywords: ["school bag", "laptop backpack", "college bag", "travel backpack"],
};

export function pick(copy: Copy, isHi: boolean): string {
  return isHi ? copy.hi : copy.en;
}
