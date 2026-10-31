/**
 * A listing reads "uploaded" until startGeneration has claimed it on the server, so on the
 * progress step "uploaded" only means "this generation was never started" once no start
 * request is still in flight (e.g. a refreshed ?listing= link for a draft).
 */
export function isNeverStarted(status: string | undefined, startInFlight: boolean): boolean {
  return status === "uploaded" && !startInFlight;
}

/** Friendly, user-safe sentence for a failure code. Unknown or missing codes get the generic one. */
export function friendlyGenerationError(code: string | null | undefined, isHi: boolean): string {
  switch (code) {
    case "busy":
      return isHi
        ? "हमारा स्टूडियो अभी बहुत व्यस्त है। कृपया कुछ मिनट बाद फिर कोशिश करें।"
        : "Our studio is very busy right now. Please retry in a few minutes.";
    case "photo_unreadable":
      return isHi
        ? "हम यह फ़ोटो पढ़ नहीं सके। कृपया एक साफ़ JPG या PNG फ़ोटो अपलोड करें।"
        : "We couldn't read this photo. Please upload a clear JPG or PNG photo.";
    case "no_product_found":
      return isHi
        ? "हमें आपकी फ़ोटो में प्रोडक्ट नहीं मिला। ऐसी फ़ोटो आज़माएँ जिसमें प्रोडक्ट साफ़ दिखे।"
        : "We couldn't find the product in your photo. Try a photo where the product is clearly visible.";
    default:
      return isHi
        ? "आपकी फ़ोटो बनाते समय कुछ गड़बड़ हो गई।"
        : "Something went wrong while creating your images.";
  }
}
