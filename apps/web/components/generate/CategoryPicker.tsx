"use client";

import { Gem, Package, Shirt, Smartphone, type LucideIcon } from "lucide-react";
import type { ProductCategory } from "~/lib/categories";

interface CategoryOption {
  value: ProductCategory;
  icon: LucideIcon;
  en: { label: string; examples: string };
  hi: { label: string; examples: string };
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    value: "clothing",
    icon: Shirt,
    en: { label: "Clothes", examples: "Kurti, shirt, kidswear…" },
    hi: { label: "कपड़े", examples: "कुर्ती, शर्ट, बच्चों के कपड़े…" },
  },
  {
    value: "jewellery",
    icon: Gem,
    en: { label: "Jewellery", examples: "Earrings, rings, necklaces…" },
    hi: { label: "ज्वेलरी", examples: "झुमके, अंगूठी, हार…" },
  },
  {
    value: "electronics",
    icon: Smartphone,
    en: { label: "Electronics", examples: "Phones, earbuds, gadgets…" },
    hi: { label: "इलेक्ट्रॉनिक्स", examples: "फ़ोन, ईयरबड्स, गैजेट्स…" },
  },
  {
    value: "general",
    icon: Package,
    en: { label: "General", examples: "Bags, bottles, home items…" },
    hi: { label: "सामान्य", examples: "बैग, बोतल, घर का सामान…" },
  },
];

export function categoryLabel(category: ProductCategory, isHi: boolean): string {
  const opt = CATEGORY_OPTIONS.find((o) => o.value === category);
  return opt ? (isHi ? opt.hi.label : opt.en.label) : category;
}

interface CategoryPickerProps {
  value: ProductCategory;
  onChange: (category: ProductCategory) => void;
  isHi: boolean;
}

/** Four big tappable category cards (2x2 on phones). Arrow keys move between them, like native radios. */
export function CategoryPicker({ value, onChange, isHi }: CategoryPickerProps) {
  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % CATEGORY_OPTIONS.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (index - 1 + CATEGORY_OPTIONS.length) % CATEGORY_OPTIONS.length;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChange(CATEGORY_OPTIONS[index]!.value);
      return;
    }
    if (next >= 0) {
      e.preventDefault();
      onChange(CATEGORY_OPTIONS[next]!.value);
      const group = (e.currentTarget as HTMLElement).parentElement;
      (group?.children[next] as HTMLElement | undefined)?.focus();
    }
  };

  return (
    <div className="space-y-2">
      <h2 id="category-picker-label" className="text-sm font-bold text-foreground">
        {isHi ? "आप क्या बेच रहे हैं?" : "What are you selling?"}
      </h2>
      <div role="radiogroup" aria-labelledby="category-picker-label" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CATEGORY_OPTIONS.map((opt, index) => {
          const selected = value === opt.value;
          const Icon = opt.icon;
          const text = isHi ? opt.hi : opt.en;
          return (
            <div
              key={opt.value}
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={`flex min-h-[88px] cursor-pointer select-none flex-col gap-1.5 rounded-xl border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-4 ${
                selected
                  ? "border-primary bg-primary/5 shadow-md ring-1 ring-primary/30"
                  : "border-border/60 bg-card hover:border-border"
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  selected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-bold leading-tight text-foreground">{text.label}</span>
              <span className="text-xs leading-snug text-muted-foreground">{text.examples}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
