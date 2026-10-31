"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle } from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { useLanguage } from "~/providers/LanguageContext";
import { useUser } from "@clerk/nextjs";
import { Camera, Sparkles, ShoppingBag, ShieldCheck, ArrowRight, ArrowLeft, X, LayoutGrid } from "lucide-react";
import Link from "next/link";

export function OnboardingTour() {
  const { isSignedIn } = useUser();
  const { t, language } = useLanguage();
  const isHi = language === "hi";
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!isSignedIn) return;
    try {
      const tourSeen = localStorage.getItem("peshkar_tour_seen") || localStorage.getItem("listinglift_tour_seen");
      if (!tourSeen) {
        // First time login/signup: launch tour automatically after a gentle 1.2s delay
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [isSignedIn]);

  // Allow other components to trigger the tour manually
  useEffect(() => {
    const handleOpenTour = () => {
      setCurrentStep(0);
      setIsOpen(true);
    };
    window.addEventListener("open-peshkar-tour", handleOpenTour);
    window.addEventListener("open-listinglift-tour", handleOpenTour);
    return () => {
      window.removeEventListener("open-peshkar-tour", handleOpenTour);
      window.removeEventListener("open-listinglift-tour", handleOpenTour);
    };
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    try {
      localStorage.setItem("peshkar_tour_seen", "true");
    } catch {}
  };

  const baseSteps = [
    {
      title: isHi ? "पहले कैटेगरी चुनें" : "Start by picking a category",
      desc: isHi
        ? "कपड़े, ज्वेलरी, इलेक्ट्रॉनिक्स या जनरल चुनें। हर कैटेगरी को उसके हिसाब से फ़ोटो मिलती हैं: कपड़ों के लिए मॉडल पर, ज्वेलरी के लिए पहनी हुई, इलेक्ट्रॉनिक्स के लिए फ़ीचर फ़ोटो। हर फ़ोटो की शुरुआत सफ़ेद बैकग्राउंड वाली फ़ोटो से होती है।"
        : "Choose Clothes, Jewellery, Electronics or General. Each gets photos made for it: clothes on a model, jewellery worn, electronics with feature images. Every set starts with a classic pure-white photo.",
      icon: LayoutGrid,
      badge: isHi ? "4 कैटेगरी" : "4 Categories",
    },
    {
      title: t.tour.step1Title,
      desc: t.tour.step1Desc,
      icon: Camera,
      badge: isHi ? "फ़ोन की असली फ़ोटो" : "Raw Phone Photo",
    },
    {
      title: t.tour.step2Title,
      desc: t.tour.step2Desc,
      icon: Sparkles,
      badge: isHi ? "प्योर व्हाइट (#FFFFFF)" : "Pure White (#FFFFFF)",
    },
    {
      title: t.tour.step3Title,
      desc: t.tour.step3Desc,
      icon: ShoppingBag,
      badge: isHi ? "मार्केटप्लेस किट" : "Marketplace Kit",
    },
    {
      title: t.tour.step4Title,
      desc: t.tour.step4Desc,
      icon: ShieldCheck,
      badge: isHi ? "ऑटो-रिफ़ंड सुरक्षा" : "Auto-Refund Protection",
    },
  ];
  const steps = baseSteps.map((s, i) => ({ ...s, tag: isHi ? `स्टेप ${i + 1}` : `Step ${i + 1}` }));

  const step = steps[currentStep]!;
  const Icon = step.icon;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent
        showCloseButton={false}
        className="max-w-md p-0 overflow-hidden border border-border/70 bg-card rounded-2xl shadow-2xl"
      >
        <DialogTitle className="sr-only">{t.tour.welcomeTitle}</DialogTitle>

        {/* Main Content Area */}
        <div className="relative p-6 sm:p-7 bg-gradient-to-br from-primary via-primary/95 to-amber-600 text-white">
          <div className="flex items-center justify-between mb-4">
            <Badge className="bg-white/20 text-white border-white/30 text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm px-2.5 py-0.5">
              {step.tag} / {steps.length}
            </Badge>
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center gap-1 text-xs text-white/80 hover:text-white font-medium px-2.5 py-1 rounded-full hover:bg-white/10 transition-colors"
              aria-label={t.tour.skip}
            >
              <span>{t.tour.skip}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shrink-0 shadow-md backdrop-blur-sm">
              <Icon className="h-6 w-6 text-white" />
            </div>
            <div className="space-y-2 min-w-0">
              <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-tight">
                {step.title}
              </h3>
              <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-normal">
                {step.desc}
              </p>
              <div className="pt-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-semibold text-white/95">
                  ✓ {step.badge}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Navigation Bar: back | dots | next on one row. The two outer
            slots share the leftover width equally (1fr each), so the dots stay
            centred and neither label ("पिछला" / "अगला" / "शुरू करें 🚀") clips. */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 p-4 sm:p-5 bg-card">
          <div className="flex min-h-9 items-center justify-start">
            {currentStep > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentStep((prev) => prev - 1)}
                className="h-9 gap-1 whitespace-nowrap px-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> {t.tour.prev}
              </Button>
            ) : null}
          </div>

          {/* Centered animated dots */}
          <div className="flex items-center gap-1.5">
            {steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentStep(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === currentStep ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                }`}
                aria-label={isHi ? `स्टेप ${idx + 1} पर जाएं` : `Go to step ${idx + 1}`}
                aria-current={idx === currentStep ? "step" : undefined}
              />
            ))}
          </div>

          <div className="flex min-h-9 items-center justify-end">
            {currentStep < steps.length - 1 ? (
              <Button
                size="sm"
                onClick={() => setCurrentStep((prev) => prev + 1)}
                className="h-9 gap-1.5 whitespace-nowrap bg-primary px-4 text-xs font-bold text-white shadow-sm hover:bg-primary/90"
              >
                {t.tour.next} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                asChild
                size="sm"
                className="h-9 gap-1 whitespace-nowrap bg-gradient-to-r from-primary to-amber-500 px-4 text-xs font-black text-white shadow-sm hover:from-primary/90 hover:to-amber-600"
              >
                <Link href="/app/generate" onClick={handleClose}>
                  {t.tour.finish}
                </Link>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
