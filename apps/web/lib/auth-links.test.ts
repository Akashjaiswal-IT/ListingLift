import { describe, it, expect } from "vitest";
import { signUpThen, appLink } from "./auth-links";

describe("signUpThen", () => {
  it("sends new users back to the sample generator after sign-up", () => {
    expect(signUpThen("/app/generate?sample=1")).toBe("/signup?redirect_url=%2Fapp%2Fgenerate%3Fsample%3D1");
  });

  it("round-trips the destination exactly", () => {
    const href = signUpThen("/app/generate?sample=1");
    const back = new URL(href, "https://www.peshkarai.in").searchParams.get("redirect_url");
    expect(back).toBe("/app/generate?sample=1");
  });

  it.each(["https://evil.example/x", "//evil.example/x", "javascript:alert(1)", ""])(
    "never redirects off-site (%s falls back to the dashboard)",
    (bad) => {
      expect(signUpThen(bad)).toBe("/signup?redirect_url=%2Fapp%2Fdashboard");
    }
  );
});

describe("appLink", () => {
  it("goes straight to the page when signed in", () => {
    expect(appLink("/app/generate", true)).toBe("/app/generate");
  });

  it("goes through sign-up when signed out or still loading", () => {
    expect(appLink("/app/generate", false)).toBe("/signup?redirect_url=%2Fapp%2Fgenerate");
    expect(appLink("/app/generate", undefined)).toBe("/signup?redirect_url=%2Fapp%2Fgenerate");
  });
});
