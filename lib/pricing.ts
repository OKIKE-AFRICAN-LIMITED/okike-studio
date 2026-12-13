export type PricingPackage = {
  id: "starter" | "business-pro" | "custom-software";
  index: string;
  stage: string;
  name: string;
  price: string;
  baseAmountNgn?: number;
  description: string;
  scope: string;
  buttonLabel: string;
  href: string;
  highlighted?: boolean;
};

export type TimelinePace = "flexible" | "standard" | "rushed";

export const timelineOptions = [
  {
    id: "flexible" as const,
    label: "Flexible Date",
    sublabel: "4–6+ weeks · Open pacing",
    badge: "15% OFF",
    multiplier: 0.85,
    timingValue: "Flexible (4–6+ weeks · -15% pace discount)",
    note: "Lower rate when our studio can schedule around active sprints.",
  },
  {
    id: "standard" as const,
    label: "Standard Sprint",
    sublabel: "2–4 weeks · Normal pace",
    badge: "BASE RATE",
    multiplier: 1.0,
    timingValue: "Standard (2–4 weeks)",
    note: "Standard studio delivery cadence.",
  },
  {
    id: "rushed" as const,
    label: "Rushed Project",
    sublabel: "Under 2 weeks · Expedited",
    badge: "+25% PRIORITY",
    multiplier: 1.25,
    timingValue: "Rushed / Priority (< 2 weeks · +25% expedited)",
    note: "Dedicated priority sprint allocation for tight deadlines.",
  },
] as const;

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

export function getAdjustedPackagePrice(
  pkg: Pick<PricingPackage, "id" | "price" | "baseAmountNgn"> | undefined,
  pace: TimelinePace
): {
  adjustedLabel: string;
  baseLabel: string;
  deltaLabel: string | null;
  multiplier: number;
  hasNumericBase: boolean;
} {
  const option = timelineOptions.find((o) => o.id === pace) ?? timelineOptions[1];

  if (!pkg || !pkg.baseAmountNgn) {
    if (pace === "flexible") {
      return {
        adjustedLabel: "15% Flexible Discount on Quote",
        baseLabel: pkg?.price || "Custom Quote",
        deltaLabel: "-15% flexible schedule discount applied",
        multiplier: option.multiplier,
        hasNumericBase: false,
      };
    }
    if (pace === "rushed") {
      return {
        adjustedLabel: "+25% Priority Expedite on Quote",
        baseLabel: pkg?.price || "Custom Quote",
        deltaLabel: "+25% priority sprint fee applied",
        multiplier: option.multiplier,
        hasNumericBase: false,
      };
    }
    return {
      adjustedLabel: pkg?.price || "Quoted individually",
      baseLabel: pkg?.price || "Quoted individually",
      deltaLabel: null,
      multiplier: 1,
      hasNumericBase: false,
    };
  }

  const adjustedAmount = pkg.baseAmountNgn * option.multiplier;
  const diff = adjustedAmount - pkg.baseAmountNgn;

  if (pace === "flexible") {
    return {
      adjustedLabel: `From ${formatNaira(adjustedAmount)}`,
      baseLabel: pkg.price,
      deltaLabel: `Save ${formatNaira(Math.abs(diff))} (-15% flexible date)`,
      multiplier: option.multiplier,
      hasNumericBase: true,
    };
  }
  if (pace === "rushed") {
    return {
      adjustedLabel: `From ${formatNaira(adjustedAmount)}`,
      baseLabel: pkg.price,
      deltaLabel: `+${formatNaira(diff)} (+25% rushed priority)`,
      multiplier: option.multiplier,
      hasNumericBase: true,
    };
  }

  return {
    adjustedLabel: pkg.price,
    baseLabel: pkg.price,
    deltaLabel: null,
    multiplier: 1,
    hasNumericBase: true,
  };
}

export const pricingPackages = [
  {
    id: "starter",
    index: "01",
    stage: "ESTABLISH",
    name: "Starter Site",
    price: "From ₦250,000",
    baseAmountNgn: 250_000,
    description: "For new businesses establishing a clear, professional online presence.",
    scope: "Up to 5 pages",
    buttonLabel: "Enquire about Starter",
    href: "/enquiry?package=starter",
  },
  {
    id: "business-pro",
    index: "02",
    stage: "EXPAND",
    name: "Business Pro",
    price: "From ₦750,000",
    baseAmountNgn: 750_000,
    description: "For growing businesses with more services, stories and information to share.",
    scope: "Up to 15 pages",
    buttonLabel: "Enquire about Business Pro",
    href: "/enquiry?package=business-pro",
    highlighted: true,
  },
  {
    id: "custom-software",
    index: "03",
    stage: "BUILD TO FIT",
    name: "Custom Software",
    price: "Quoted individually",
    description: "For products, platforms and workflows needing a purpose-built solution.",
    scope: "Bespoke development",
    buttonLabel: "Request a quote",
    href: "/enquiry?package=custom-software",
  },
] as const satisfies readonly PricingPackage[];
