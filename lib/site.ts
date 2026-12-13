export const site = {
  name: "OKIKE Studio",
  email: "studio@okikeenterprises.com",
  navigation: [
    { label: "Work", href: "/work" },
    { label: "Services", href: "/services" },
    { label: "Studio", href: "/studio" },
    { label: "Portal", href: "/portal" },
  ],
  enquiryHref: "/enquiry",
} as const;

export type SiteNavigationItem = (typeof site.navigation)[number];
