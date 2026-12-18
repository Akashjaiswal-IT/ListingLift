// Real examples made by Peshkar from the owner's own phone photos - no stock images, no invented
// results. Each category shows its original photo(s) next to what the app produced. A category is
// only listed here once a real example exists, so it never gets a chip or gallery entry without one
// (electronics is waiting for its first real result).

export type Copy = { en: string; hi: string };

export interface ExampleShot {
  src: string;
  width: number;
  height: number;
  label: Copy;
  alt: Copy;
  /** CSS object-position when the photo is cropped into a square tile. */
  objectPosition?: string;
}

export interface CategoryExample {
  id: "clothing" | "jewellery" | "bags";
  chip: Copy;
  product: Copy;
  /** The seller's phone photo(s). */
  originals: ExampleShot[];
  /** Everything the app made from them (the full kit). */
  results: ExampleShot[];
  /** The pair used by the before/after viewer (beforePosition keeps a tall photo's subject in frame). */
  compare: { before: string; after: string; beforePosition?: string };
}

const sweatshirt = (file: string) => `/examples/sweatshirt/${file}.webp`;
const jhumka = (file: string) => `/examples/jhumka/${file}.webp`;

export const CATEGORY_EXAMPLES: readonly CategoryExample[] = [
  {
    id: "clothing",
    chip: { en: "Clothing", hi: "कपड़े" },
    product: { en: "Brown printed sweatshirt", hi: "ब्राउन प्रिंटेड स्वेटशर्ट" },
    originals: [
      {
        src: sweatshirt("original-front"),
        width: 1200,
        height: 900,
        label: { en: "Phone photo · front", hi: "फ़ोन फ़ोटो · आगे" },
        alt: { en: "Phone photo of a brown sweatshirt lying on a bed, front", hi: "बिस्तर पर रखी ब्राउन स्वेटशर्ट की फ़ोन फ़ोटो, आगे से" },
      },
      {
        src: sweatshirt("original-back"),
        width: 1200,
        height: 900,
        label: { en: "Phone photo · back", hi: "फ़ोन फ़ोटो · पीछे" },
        alt: { en: "Phone photo of the same sweatshirt on a bed, back print", hi: "उसी स्वेटशर्ट की फ़ोन फ़ोटो, पीछे का प्रिंट" },
      },
    ],
    results: [
      {
        src: sweatshirt("white-front"),
        width: 1080,
        height: 1080,
        label: { en: "White background · front", hi: "सफ़ेद बैकग्राउंड · आगे" },
        alt: { en: "The sweatshirt front on a pure white background", hi: "सफ़ेद बैकग्राउंड पर स्वेटशर्ट का आगे का हिस्सा" },
      },
      {
        src: sweatshirt("white-back"),
        width: 1080,
        height: 1080,
        label: { en: "White background · back", hi: "सफ़ेद बैकग्राउंड · पीछे" },
        alt: { en: "The sweatshirt back print on a pure white background", hi: "सफ़ेद बैकग्राउंड पर स्वेटशर्ट का पीछे का प्रिंट" },
      },
      {
        src: sweatshirt("model-front"),
        width: 1024,
        height: 1024,
        label: { en: "On model · front", hi: "मॉडल पर · आगे" },
        alt: { en: "A model wearing the sweatshirt, front view", hi: "स्वेटशर्ट पहने मॉडल, आगे से" },
      },
      {
        src: sweatshirt("model-back"),
        width: 1024,
        height: 1024,
        label: { en: "On model · back", hi: "मॉडल पर · पीछे" },
        alt: { en: "A model wearing the sweatshirt, back view", hi: "स्वेटशर्ट पहने मॉडल, पीछे से" },
      },
      {
        src: sweatshirt("model-back-turn"),
        width: 1024,
        height: 1024,
        label: { en: "On model · over the shoulder", hi: "मॉडल पर · मुड़कर" },
        alt: { en: "A model looking over the shoulder, showing the back print", hi: "मुड़कर देखता मॉडल, पीछे का प्रिंट दिखाते हुए" },
      },
      {
        src: sweatshirt("fabric-closeup"),
        width: 1024,
        height: 1024,
        label: { en: "Fabric close-up", hi: "फ़ैब्रिक क्लोज़-अप" },
        alt: { en: "Close-up of the sweatshirt fabric and print", hi: "स्वेटशर्ट के फ़ैब्रिक और प्रिंट का क्लोज़-अप" },
      },
    ],
    compare: { before: sweatshirt("original-front"), after: sweatshirt("white-front") },
  },
  {
    id: "jewellery",
    chip: { en: "Jewellery", hi: "ज्वेलरी" },
    product: { en: "Gold-tone jhumka earrings", hi: "गोल्ड-टोन झुमका ईयररिंग" },
    originals: [
      {
        src: jhumka("original"),
        width: 537,
        height: 1200,
        objectPosition: "50% 40%",
        label: { en: "Phone photo", hi: "फ़ोन फ़ोटो" },
        alt: { en: "Phone photo of jhumka earrings held in a hand", hi: "हाथ में रखे झुमकों की फ़ोन फ़ोटो" },
      },
    ],
    results: [
      {
        src: jhumka("white"),
        width: 1080,
        height: 1080,
        label: { en: "White background", hi: "सफ़ेद बैकग्राउंड" },
        alt: { en: "The pair of jhumka earrings on a pure white background", hi: "सफ़ेद बैकग्राउंड पर झुमकों की जोड़ी" },
      },
      {
        src: jhumka("model"),
        width: 1024,
        height: 1024,
        label: { en: "On model", hi: "मॉडल पर" },
        alt: { en: "A model wearing the jhumka earrings", hi: "झुमके पहने मॉडल" },
      },
    ],
    compare: { before: jhumka("original"), after: jhumka("white"), beforePosition: "50% 40%" },
  },
  {
    id: "bags",
    chip: { en: "Bags", hi: "बैग" },
    product: { en: "Teal school backpack", hi: "टील स्कूल बैग" },
    originals: [
      {
        src: "/hero/raw.webp",
        width: 675,
        height: 900,
        label: { en: "Phone photo", hi: "फ़ोन फ़ोटो" },
        alt: { en: "Phone photo of a teal backpack on a bed", hi: "बिस्तर पर रखे टील बैग की फ़ोन फ़ोटो" },
      },
    ],
    results: [
      {
        src: "/hero/studio-white.webp",
        width: 900,
        height: 900,
        label: { en: "White background", hi: "सफ़ेद बैकग्राउंड" },
        alt: { en: "The backpack on a pure white background", hi: "सफ़ेद बैकग्राउंड पर बैग" },
      },
      {
        src: "/hero/studio-podium.webp",
        width: 900,
        height: 900,
        label: { en: "Styled podium shot", hi: "स्टाइल्ड पोडियम शॉट" },
        alt: { en: "The backpack in a styled podium scene", hi: "स्टाइल्ड पोडियम सीन में बैग" },
      },
      {
        src: "/card-previews/studio-terracotta.jpg",
        width: 480,
        height: 480,
        label: { en: "WhatsApp card with price", hi: "कीमत के साथ व्हाट्सएप कार्ड" },
        alt: { en: "A WhatsApp product card with price and offer", hi: "कीमत और ऑफ़र के साथ व्हाट्सएप प्रोडक्ट कार्ड" },
      },
    ],
    compare: { before: "/hero/raw.webp", after: "/hero/studio-white.webp" },
  },
];

export function pickCopy(copy: Copy, isHi: boolean): string {
  return isHi ? copy.hi : copy.en;
}
