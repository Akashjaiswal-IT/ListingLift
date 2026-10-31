"use client";

import { Plus, X } from "lucide-react";
import { Input } from "~/components/ui/input";
import {
  MAX_FEATURES,
  MAX_FEATURE_CHARS,
  type ClothingDetails,
  type JewelleryDetails,
} from "~/lib/categories";

/* ---------------------------------- chips ---------------------------------- */

interface ChipOption<T extends string> {
  value: T;
  label: string;
}

interface ChipGroupProps<T extends string> {
  label: string;
  options: ChipOption<T>[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  /** Optional groups let the seller tap the selected chip again to clear it. */
  optional?: boolean;
  optionalLabel?: string;
}

/** Big tappable single-choice chips (radiogroup). Better than a dropdown on a phone. */
export function ChipGroup<T extends string>({ label, options, value, onChange, optional, optionalLabel }: ChipGroupProps<T>) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {label}
        {optional && optionalLabel && <span className="ml-1 font-normal normal-case">({optionalLabel})</span>}
      </legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(selected && optional ? undefined : opt.value)}
              className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                selected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border/70 bg-card text-foreground hover:border-primary/60 hover:bg-primary/5"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/* -------------------------------- clothing --------------------------------- */

interface ClothingFormProps {
  value: ClothingDetails;
  onChange: (value: ClothingDetails) => void;
  isHi: boolean;
}

export function ClothingForm({ value, onChange, isHi }: ClothingFormProps) {
  const set = <K extends keyof ClothingDetails>(key: K, v: ClothingDetails[K]) => onChange({ ...value, [key]: v });
  const optionalLabel = isHi ? "वैकल्पिक" : "Optional";

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {isHi
          ? "मॉडल वाली फ़ोटो के लिए बताएँ कि यह कपड़ा कौन पहनेगा।"
          : "Tell us who wears this, so the model photos look right."}
      </p>
      <ChipGroup
        label={isHi ? "मॉडल" : "Model"}
        value={value.modelGender}
        onChange={(v) => v && set("modelGender", v)}
        options={[
          { value: "female", label: isHi ? "महिला" : "Female" },
          { value: "male", label: isHi ? "पुरुष" : "Male" },
          { value: "unisex", label: isHi ? "यूनिसेक्स" : "Unisex" },
        ]}
      />
      <ChipGroup
        label={isHi ? "उम्र" : "Age group"}
        value={value.ageGroup}
        onChange={(v) => v && set("ageGroup", v)}
        options={[
          { value: "baby", label: isHi ? "शिशु (0-2)" : "Baby (0-2)" },
          { value: "kid", label: isHi ? "बच्चा (3-12)" : "Kid (3-12)" },
          { value: "teen", label: isHi ? "किशोर (13-17)" : "Teen (13-17)" },
          { value: "adult", label: isHi ? "वयस्क" : "Adult" },
          { value: "senior", label: isHi ? "बुज़ुर्ग" : "Senior" },
        ]}
      />
      <ChipGroup
        label={isHi ? "मॉडल का साइज़" : "Model size"}
        value={value.modelSize}
        onChange={(v) => v && set("modelSize", v)}
        options={[
          { value: "slim", label: isHi ? "पतला" : "Slim" },
          { value: "regular", label: isHi ? "सामान्य" : "Regular" },
          { value: "plus", label: isHi ? "प्लस साइज़" : "Plus size" },
        ]}
      />
      <ChipGroup
        label={isHi ? "फ़िट" : "Fit"}
        value={value.fit}
        onChange={(v) => v && set("fit", v)}
        options={[
          { value: "slim", label: isHi ? "स्लिम" : "Slim" },
          { value: "regular", label: isHi ? "रेगुलर" : "Regular" },
          { value: "relaxed", label: isHi ? "ढीला" : "Relaxed" },
          { value: "oversized", label: isHi ? "ओवरसाइज़्ड" : "Oversized" },
        ]}
      />
      <div className="space-y-1.5">
        <label htmlFor="gen-garment-type" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {isHi ? "कपड़े का प्रकार" : "Garment type"}{" "}
          <span className="font-normal normal-case">({optionalLabel})</span>
        </label>
        <Input
          id="gen-garment-type"
          maxLength={MAX_FEATURE_CHARS}
          placeholder={isHi ? "उदा. कुर्ती, पोलो टी-शर्ट" : "e.g. kurti, polo t-shirt"}
          value={value.garmentType ?? ""}
          onChange={(e) => set("garmentType", e.target.value || undefined)}
          className="h-11 text-base"
        />
      </div>
      <ChipGroup
        label={isHi ? "मौका" : "Occasion"}
        optional
        optionalLabel={optionalLabel}
        value={value.occasion}
        onChange={(v) => set("occasion", v)}
        options={[
          { value: "everyday", label: isHi ? "रोज़ाना" : "Everyday" },
          { value: "office", label: isHi ? "ऑफ़िस" : "Office" },
          { value: "festive", label: isHi ? "त्योहार" : "Festive" },
          { value: "party", label: isHi ? "पार्टी" : "Party" },
          { value: "sports", label: isHi ? "स्पोर्ट्स" : "Sports" },
        ]}
      />
    </div>
  );
}

/* -------------------------------- jewellery -------------------------------- */

interface JewelleryFormProps {
  value: JewelleryDetails;
  onChange: (value: JewelleryDetails) => void;
  isHi: boolean;
}

export function JewelleryForm({ value, onChange, isHi }: JewelleryFormProps) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {isHi ? "पहनी हुई फ़ोटो के लिए बताएँ कि यह कहाँ पहना जाता है।" : "Tell us what it is, so the worn photos show it in the right place."}
      </p>
      <ChipGroup
        label={isHi ? "पीस" : "Piece"}
        value={value.piece}
        onChange={(v) => v && onChange({ piece: v })}
        options={[
          { value: "earrings", label: isHi ? "झुमके / ईयररिंग" : "Earrings" },
          { value: "necklace", label: isHi ? "हार / नेकलेस" : "Necklace" },
          { value: "pendant", label: isHi ? "पेंडेंट" : "Pendant" },
          { value: "ring", label: isHi ? "अंगूठी" : "Ring" },
          { value: "bracelet", label: isHi ? "ब्रेसलेट" : "Bracelet" },
          { value: "bangle", label: isHi ? "चूड़ी / कंगन" : "Bangle" },
          { value: "anklet", label: isHi ? "पायल" : "Anklet" },
          { value: "hair", label: isHi ? "बालों का गहना" : "Hair accessory" },
          { value: "set", label: isHi ? "सेट" : "Set" },
          { value: "other", label: isHi ? "अन्य" : "Other" },
        ]}
      />
    </div>
  );
}

/* ------------------------------- electronics ------------------------------- */

interface ElectronicsFormProps {
  features: string[];
  onChange: (features: string[]) => void;
  isHi: boolean;
  /** Show the "add at least 1" error (after a submit attempt). */
  showError?: boolean;
}

export function ElectronicsForm({ features, onChange, isHi, showError }: ElectronicsFormProps) {
  const list = features.length ? features : [""];
  const update = (index: number, v: string) => onChange(list.map((f, i) => (i === index ? v.slice(0, MAX_FEATURE_CHARS) : f)));
  const remove = (index: number) => onChange(list.filter((_, i) => i !== index));
  const noneFilled = list.every((f) => !f.trim());

  return (
    <fieldset className="space-y-3">
      <legend className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {isHi ? "मुख्य फ़ीचर्स" : "Key features"}
      </legend>
      <p id="gen-features-hint" className="text-sm text-muted-foreground">
        {isHi
          ? "कम से कम 1 फ़ीचर लिखें। जितना ज़्यादा बताएँगे, लिस्टिंग उतनी अच्छी बनेगी। ये फ़ीचर फ़ोटो पर वैसे ही छपेंगे जैसे आप लिखेंगे।"
          : "Add at least 1 feature. The more you give, the better your listing. They're printed on the photos exactly as you type them."}
      </p>
      <div className="space-y-2.5">
        {list.map((feature, index) => {
          const id = `gen-feature-${index}`;
          const required = index === 0;
          return (
            <div key={index} className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className="text-xs font-semibold text-foreground">
                  {isHi ? `फ़ीचर ${index + 1}` : `Feature ${index + 1}`}
                  {required && (
                    <>
                      {" "}
                      <span className="text-destructive" aria-hidden="true">*</span>
                      <span className="ml-1 font-normal text-muted-foreground">({isHi ? "ज़रूरी" : "required"})</span>
                    </>
                  )}
                </label>
                <span className="text-xs tabular-nums text-muted-foreground" aria-live="off">
                  {feature.length}/{MAX_FEATURE_CHARS}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  id={id}
                  value={feature}
                  maxLength={MAX_FEATURE_CHARS}
                  required={required}
                  aria-required={required || undefined}
                  aria-invalid={required && showError && noneFilled ? true : undefined}
                  aria-describedby="gen-features-hint"
                  placeholder={
                    index === 0
                      ? isHi
                        ? "उदा. 50MP कैमरा, OIS के साथ"
                        : "e.g. 50MP main camera with OIS"
                      : isHi
                        ? "उदा. 5000mAh बैटरी, 45W फ़ास्ट चार्जिंग"
                        : "e.g. 5000mAh battery, 45W fast charging"
                  }
                  onChange={(e) => update(index, e.target.value)}
                  className="h-11 text-base"
                />
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={isHi ? `फ़ीचर ${index + 1} हटाएँ` : `Remove feature ${index + 1}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border/70 text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {showError && noneFilled && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {isHi ? "कम से कम 1 फ़ीचर लिखें।" : "Add at least 1 feature."}
        </p>
      )}
      {list.length < MAX_FEATURES && (
        <button
          type="button"
          onClick={() => onChange([...list, ""])}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {isHi ? `फ़ीचर जोड़ें (${list.length}/${MAX_FEATURES})` : `Add feature (${list.length}/${MAX_FEATURES})`}
        </button>
      )}
    </fieldset>
  );
}
