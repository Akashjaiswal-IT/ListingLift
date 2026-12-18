import { describe, it, expect } from "vitest";
import { applyPercentOff } from "./discount-math";

/**
 * This EXPECTED table MUST stay identical to the one in packages/services/__tests__/discount-math.test.ts,
 * so the sale price the slider shows always equals what the server charges.
 */
const EXPECTED: Array<{ listPaise: number; percent: number; finalPaise: number }> = [
  { listPaise: 29900, percent: 15, finalPaise: 25400 },
  { listPaise: 174900, percent: 20, finalPaise: 139900 },
  { listPaise: 216000, percent: 20, finalPaise: 172800 },
  { listPaise: 174900, percent: 25, finalPaise: 131100 },
  { listPaise: 1519900, percent: 30, finalPaise: 1063900 },
  { listPaise: 10900, percent: 95, finalPaise: 500 },
  { listPaise: 100, percent: 95, finalPaise: 100 },
];

describe("applyPercentOff", () => {
  for (const row of EXPECTED) {
    it(`${row.percent}% off ${row.listPaise} paise -> ${row.finalPaise}`, () => {
      expect(applyPercentOff(row.listPaise, row.percent)).toBe(row.finalPaise);
    });
  }

  it("always lands on a whole rupee", () => {
    for (let pct = 1; pct <= 95; pct++) expect(applyPercentOff(87800, pct) % 100).toBe(0);
  });
});
