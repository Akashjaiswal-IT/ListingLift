import type { CategoryDetails, ClothingDetails, ListingShot } from "../category/category";
import type { CategoryStyling } from "./product-inventory";

/**
 * Scene text per category shot. Every builder only describes the SHOT; the caller always puts the
 * product lock + must-keep inventory block first (fidelity first, exactly like general listings).
 * Scenes, fabrics, backdrops and model styling come from the per-product analysis (`styling`) -
 * nothing here is a fixed surface or prop, and fallbacks are phrased relative to the product.
 */

// Same lighting plan as the general shots so a listing's images look like one shoot.
export const SHARED_LIGHTING =
  "Lighting: a soft key light from camera-left at about 45 degrees and slightly above the product, a white fill from the right that keeps the shadows open, daylight-balanced neutral colour (about 5500K), and a real soft contact shadow where the product meets the surface.";

export const REAL_PHOTO =
  "It must look like a real photograph taken with a camera in a studio: true material texture, natural reflections and shadows, no illustrated or computer-generated look.";

const NO_ADDED_TEXT =
  "Add no text, numbers, icons, logos or graphics anywhere in the image except what is printed on the product itself.";

const PRODUCT_DESIGN_LOCK_ON_BODY =
  "PRODUCT LOCK: The product is the garment or jewellery in the reference photo(s). Reproduce its exact design: same colours and materials, same print, pattern and every printed graphic and text exactly as printed, same neckline, collar, sleeves and sleeve length, cuffs, hem and length, buttons, zips, pockets, stones, beads, links and metal finish. Do NOT add, remove or replace any part, print, embellishment or text.";

const ON_BODY_AS_NEW =
  "PRESENT IT AS NEW, WORN NATURALLY: natural folds, drape and stretch from being worn are expected; no stains, lint, loose threads, fold creases or packaging marks, and its true colour under neutral light. Keep the material's real texture (fabric weave, knit, metal finish).";

const ON_BODY_WITH_WEAR =
  "PRESENT IT HONESTLY, WORN NATURALLY: natural folds and drape from being worn are expected, but keep every visible sign of use exactly as in the photo, at the same size and intensity - never add, enlarge or darken wear.";

/** Lock for shots where the product is worn: the "standing upright" retail presentation does not apply. */
export function buildOnBodyLock(keepWear: boolean): string {
  return `${PRODUCT_DESIGN_LOCK_ON_BODY} ${keepWear ? ON_BODY_WITH_WEAR : ON_BODY_AS_NEW}`;
}

const AGE_DESC: Record<ClothingDetails["ageGroup"], string> = {
  baby: "baby (under 2 years old)",
  kid: "child (about 3 to 12 years old)",
  teen: "teenager (about 13 to 17 years old)",
  adult: "adult",
  senior: "senior (over 60)",
};

const SIZE_DESC: Record<ClothingDetails["modelSize"], string> = {
  slim: "slim",
  regular: "average",
  plus: "plus-size",
};

const FIT_DESC: Record<ClothingDetails["fit"], string> = {
  slim: "slim, close-to-body",
  regular: "regular",
  relaxed: "relaxed, slightly loose",
  oversized: "oversized, roomy",
};

function modelPerson(c: ClothingDetails): string {
  const age = AGE_DESC[c.ageGroup];
  const minor = c.ageGroup === "baby" || c.ageGroup === "kid" || c.ageGroup === "teen";
  const gender =
    c.modelGender === "unisex"
      ? "model whose gender suits this garment"
      : minor
      ? c.modelGender === "female"
        ? "girl"
        : "boy"
      : c.modelGender === "female"
      ? "woman"
      : "man";
  if (c.ageGroup === "baby") return `a cute, cheerful ${age} ${gender === "girl" || gender === "boy" ? gender : "baby"} model`;
  // Children: natural and cheerful only - never beauty/attractiveness descriptors.
  if (minor) return `a natural, cheerful ${age} ${gender} child model of ${SIZE_DESC[c.modelSize]} build`;
  return `a strikingly attractive, well-groomed professional fashion ${gender === "woman" ? "model (woman)" : gender === "man" ? "model (man)" : gender} of ${SIZE_DESC[c.modelSize]} build, ${age === "adult" ? "in their twenties or thirties" : age}, with a confident, cool, magazine-ready look`;
}

/** Real fashion-shoot poses: never the stiff, arms-down "ID photo" stance. Children get simple natural poses. */
function modelPose(c: ClothingDetails, kind: "model_front" | "model_back" | "model_three_quarter"): string {
  const minor = c.ageGroup === "baby" || c.ageGroup === "kid" || c.ageGroup === "teen";
  if (minor) {
    return "Simple, natural, playful catalogue pose (for example mid-step, or a relaxed stance with a slight smile), arms away from the garment so nothing covers it.";
  }
  if (kind === "model_back") {
    return "Professional fashion pose seen from behind: weight shifted onto one leg, shoulders relaxed, head turned slightly over the shoulder so the face is partly visible in profile, arms relaxed away from the back of the garment.";
  }
  return "Professional fashion-catalogue pose, NOT stiff and NOT standing straight with arms at the sides: weight shifted onto one leg with a natural hip and shoulder angle, body angled slightly to the camera, one hand casually in a trouser pocket or lightly touching the collar or hair, the other relaxed, chin slightly lifted, a confident, effortless expression. Hands and arms never cover the garment's print, neckline or hem. Posed like a top model in a premium brand lookbook.";
}

// Hard-coded and not configurable: catalogue-only rules for children.
function childRules(c: ClothingDetails): string {
  if (c.ageGroup === "baby") {
    return "This is a children's clothing catalogue photo: the baby is fully clothed in the garment, sitting or lying comfortably on a plain soft surface, with a natural calm or happy expression. No make-up, no adult styling.";
  }
  if (c.ageGroup === "kid" || c.ageGroup === "teen") {
    return "This is a children's clothing catalogue photo: the child is fully clothed in age-appropriate clothing, in a simple natural standing catalogue pose with a natural neutral expression or gentle smile. No make-up, no adult styling, no fashion-editorial or suggestive pose.";
  }
  return "";
}

function modelScene(c: ClothingDetails, styling: CategoryStyling | null | undefined): string {
  const outfit =
    styling?.modelStyling ||
    "Any other clothing the model wears is plain and neutral, chosen to suit this garment, and clearly secondary to it - never another branded or patterned item.";
  const backdrop = styling?.backdropTone || "a plain seamless studio backdrop in a colour that flatters this garment";
  return `${outfit} Plain seamless studio setting: ${backdrop}, nothing else in frame.`;
}

const PIECE_PLACEMENT: Record<string, { body: string; closeup: string }> = {
  ring: { body: "on a finger", closeup: "a close-up of the hand with the ring on a finger" },
  necklace: { body: "around the neck", closeup: "a close-up of the neck and collarbone wearing the necklace" },
  pendant: { body: "around the neck", closeup: "a close-up of the neck and collarbone wearing the pendant" },
  earrings: { body: "on the ears", closeup: "a close-up side profile of the face with the earring on the ear" },
  bracelet: { body: "on the wrist", closeup: "a close-up of the wrist and hand wearing the bracelet" },
  bangle: { body: "on the wrist", closeup: "a close-up of the wrist and hand wearing the bangle" },
  anklet: { body: "on the ankle", closeup: "a close-up of the ankle and foot wearing the anklet" },
  hair: { body: "in the hair", closeup: "a close-up of the back of the head with the accessory in the hair" },
  set: { body: "on the neck and ears", closeup: "a close-up of the neck and ears wearing the set" },
  other: { body: "where it is naturally worn", closeup: "a close-up of the piece worn where it is naturally worn" },
};

/** Panels alternate where the empty text space sits; the overlay renderer uses the same layout. */
export function panelLayout(variant: number): "left" | "right" | "top" {
  return (["left", "right", "top"] as const)[variant % 3]!;
}

export interface CategorySceneInput {
  shot: ListingShot;
  details: Exclude<CategoryDetails, { category: "general" }>;
  styling: CategoryStyling | null | undefined;
  /** Per-product styled brief (analysis scenePrompt) and second setting (lifestylePrompt). */
  scenePrompt: string;
  lifestylePrompt?: string;
}

/** Scene text for one category shot. */
export function buildCategorySceneText(input: CategorySceneInput): string {
  const { shot, details, styling } = input;

  switch (shot.kind) {
    case "studio_white": {
      if (details.category === "clothing") {
        const side = shot.variant === 1 ? "BACK" : "FRONT";
        return `Turn the reference photo into a catalog photograph of this same garment on a seamless pure white (#FFFFFF) backdrop, shown on an invisible (ghost) mannequin so it has its natural worn shape, fully unfolded and symmetrical, with its ${side} facing the camera, sleeves hanging naturally. No mannequin, hanger, body or other object is visible, and nothing else is in the frame. Camera at eye level with a 100mm lens at around f/11, so the whole garment is sharp. The whole garment is in frame and centred, with a comfortable margin on every side. ${SHARED_LIGHTING} ${REAL_PHOTO}`;
      }
      const angle =
        shot.variant === 1 && shot.sourceIndex === 0
          ? " Show it from a slightly different, natural three-quarter angle than the reference, without inventing any part that the photos do not show."
          : "";
      const lens = details.category === "jewellery" ? "a 100mm macro lens at around f/16" : "a 100mm lens at around f/11";
      return `Turn the reference photo into a catalog photograph of this same product on a seamless pure white (#FFFFFF) backdrop, with no tint, colour cast or gradient and nothing else in the frame (no hand, stand or prop). Camera at eye level with ${lens}, so the whole product is sharp from front to back. The whole product is in frame and centred, with a comfortable margin on every side.${angle} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
    }

    case "model_front":
    case "model_back":
    case "model_three_quarter": {
      if (details.category !== "clothing") break;
      const c = details.clothing;
      const view =
        shot.kind === "model_front"
          ? "full body, facing the camera"
          : shot.kind === "model_back"
          ? "full body, seen from directly behind and facing away from the camera. The FIRST reference photo shows the BACK of the garment: reproduce that back exactly"
          : "full body, turned about 45 degrees to the camera so both the front and one side of the garment are visible";
      return [
        `Photograph this same garment worn by ${modelPerson(c)}, wearing it with a ${FIT_DESC[c.fit]} fit, ${view}.`,
        modelPose(c, shot.kind),
        childRules(c),
        modelScene(c, styling),
        "The model looks like a real person photographed by a top fashion photographer: natural skin texture, well-styled hair, flattering light on the face.",
        NO_ADDED_TEXT,
        SHARED_LIGHTING,
        REAL_PHOTO,
      ]
        .filter(Boolean)
        .join(" ");
    }

    case "fabric_closeup":
      return `A close-up macro photograph of this garment's real fabric filling most of the frame, showing the actual weave, knit or texture and the print or colour exactly as in the reference photos, laid flat with a gentle natural fold to show its drape. Soft, low-angle raking light that reveals the texture, true colour, 100mm macro lens at f/8. ${NO_ADDED_TEXT} ${REAL_PHOTO}`;

    case "worn_closeup":
    case "worn_wide": {
      if (details.category !== "jewellery") break;
      const placement = PIECE_PLACEMENT[details.jewellery.piece] ?? PIECE_PLACEMENT.other!;
      const outfit =
        styling?.outfitNote || "Simple plain clothing and hair styled so the piece is clearly visible and nothing covers it.";
      const framing =
        shot.kind === "worn_closeup"
          ? `${placement.closeup}, filling most of the frame, 100mm macro lens at f/5.6 with the piece in sharp focus`
          : `a waist-up portrait of the model wearing it ${placement.body}, the piece clearly visible and in sharp focus, 85mm lens at f/4`;
      return `Photograph this exact jewellery piece worn by a beautiful, elegant professional model with flawless natural skin and graceful posture, in a refined jewellery-campaign style (a soft, graceful head tilt or hand pose that shows the piece): ${framing}. The piece is shown at its TRUE real-world size relative to the body - never enlarged - and worn correctly ${placement.body}. ${outfit} Soft plain background that flatters the piece. Natural skin texture. ${NO_ADDED_TEXT} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
    }

    case "on_fabric": {
      const fabric =
        (shot.variant === 1 ? styling?.fabricB : styling?.fabricA) ||
        (shot.variant === 1
          ? "a softly draped fabric in a clearly contrasting colour to the first fabric shot, chosen to flatter this piece's metal and stones"
          : "a softly draped fabric whose colour and sheen flatter this piece's metal and stones");
      return `A still-life close-up of this exact piece resting naturally on ${fabric}, gently folded, with a real soft contact shadow. Nothing else touches the piece. 100mm macro lens at f/5.6, shallow depth of field with the whole piece sharp. The piece keeps its true size and shape. ${NO_ADDED_TEXT} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
    }

    case "feature_panel": {
      const side = panelLayout(shot.variant);
      const empty =
        side === "top"
          ? "the product in the lower half of the frame and a clean, softly lit, uncluttered empty area across the upper 40% of the frame"
          : `the product on the ${side === "left" ? "right" : "left"} side of the frame and a clean, softly lit, uncluttered empty area filling the ${side} half`;
      const scene =
        styling?.panelScenes?.[shot.variant] ||
        "A setting and background colour chosen to complement this product's own colours.";
      return `Photograph this same product for an e-commerce feature image: ${empty}, which will hold text added later. ${scene} If the product has a screen, it is switched off and shows a plain dark glass surface with no reflection of a person. ${NO_ADDED_TEXT} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
    }

    case "lifestyle": {
      const scene =
        styling?.inUseScenes?.[shot.variant] ||
        input.lifestylePrompt ||
        `${input.scenePrompt} Choose a clearly different real place from a studio.`;
      return `Photograph this same product in real everyday use: ${scene} Any hand or person looks natural and never covers the product's key parts; the product is the clear, fully sharp subject at its true real-world size. If the product has a screen, it is switched off. ${NO_ADDED_TEXT} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
    }

    default:
      break;
  }
  return `Photograph this same product as a professional product photographer would. ${input.scenePrompt} ${SHARED_LIGHTING} ${REAL_PHOTO}`;
}
