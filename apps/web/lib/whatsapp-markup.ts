/** A run of caption text and the WhatsApp styles applied to it. */
export interface WhatsAppSegment {
  text: string;
  bold?: boolean;
  strike?: boolean;
  italic?: boolean;
}

// WhatsApp's own markers: *bold*, ~strike~, _italic_ - each on one line, not nested.
const MARKER = /(\*[^*\n]+\*|~[^~\n]+~|_[^_\n]+_)/g;
const BOLD = /^\*[^*\n]+\*$/;
const STRIKE = /^~[^~\n]+~$/;
const ITALIC = /^_[^_\n]+_$/;

/**
 * Splits WhatsApp-formatted text into styled segments so a caption can be SHOWN the way WhatsApp
 * shows it (bold price, struck-through MRP) while the copied text keeps the raw markers.
 */
export function parseWhatsAppMarkup(text: string): WhatsAppSegment[] {
  const out: WhatsAppSegment[] = [];
  for (const part of text.split(MARKER)) {
    if (!part) continue;
    // Only a WHOLE match of one marker pattern is formatting; anything else is plain text.
    const inner = part.slice(1, -1);
    if (BOLD.test(part)) out.push({ text: inner, bold: true });
    else if (STRIKE.test(part)) out.push({ text: inner, strike: true });
    else if (ITALIC.test(part)) out.push({ text: inner, italic: true });
    else out.push({ text: part });
  }
  return out;
}
