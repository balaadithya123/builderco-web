/**
 * Single source of truth for claims and labels that must match the Android app.
 * Change a promise like "0% commission" here and it updates everywhere.
 */
export const COPY = {
  /* Claims */
  commission: "0% commission",
  commissionShort: "0% commission",
  payDirect: "Pay directly. No commission.",

  /* Trust + verification */
  verifiedId: "Verified ID",
  verifiedPro: "Verified professional",
  idVerifiedPros: "ID-verified pros",
  callOrWhatsApp: "Call or WhatsApp directly",

  /* Availability */
  availableToday: "Available Today",
  urgentJobs: "Urgent Jobs",
  awayUntil: (date: string) => `Away until ${date}`,

  /* Actions */
  call: "Call",
  whatsapp: "WhatsApp",
  save: "Save",
  share: "Share link",
  seeAll: "See all",
  viewAll: "View all",

  /* Rate */
  rateLabel: "STARTING RATE",
  rateUnitDay: "day",
  rateUnitHour: "hour",
  rateUnitJob: "job",

  /* Profile */
  workPassbook: "Work Passbook",
  passbookSub: "Jobs confirmed by customers.",
  passbookEmpty:
    "No confirmed jobs yet. Confirmed jobs appear here after a customer verifies the work.",
  portfolioEmpty: "No portfolio photos yet.",
  portfolioTitle: "Work Portfolio",
  workExperience: "Work Experience",
  servicesRates: "Services & rates",
  agencyAffiliation: "Agency affiliation",

  /* Home */
  heroEyebrow: "LOCAL HELP, BUILT ON TRUST",
  heroTitle: "Good work starts with the right people.",
  heroAccent: "right people.",
  heroSub: "Find trusted professionals for every job, right around you.",
  searchPlaceholder: "What do you need help with?",
  findHelp: "Find help",
  quickChips: [
    "Electrician near me",
    "AC repair",
    "Deep cleaning",
    "Available today",
  ],
  trustStrip: {
    verifiedPros: "ID-verified pros",
    directContact: "Call or WhatsApp directly",
    commission: "0% commission",
  },
  availableIn: (city: string) => `Available today in ${city}`,
  registeredInArea: "REGISTERED IN YOUR AREA",
  availableRailTitle: "Available today",
  availableRailSub: "Verified pros you can call right now.",
  /* Home v2 (builderco-home-v2.html) */
  boardTitle: "Near you now",
  proTabs: {
    availableToday: "Available today",
    topRated: "Top rated",
    nearest: "Nearest",
  },
  materialsChips: ["Sand", "Cement", "Bricks", "Steel"],
  trustSub: {
    verifiedPros: "Every profile checked",
    directContact: "Talk to the pro directly",
    commission: "Pay the pro directly",
    growing: "Growing every week",
  },
  joinCtaTitle: "Are you a pro, agency or supplier?",
  joinCtaSub: "Get discovered by customers nearby. No commission.",
  joinWorker: "Join as Worker",
  joinAgency: "Join as Agency",
  joinSupplierCta: "Join as Supplier",
  startWithJob: "Start with the job.",
  startWithJobSub: "Pick a trade to see who is available, what they charge and how they work.",
  fromPerDay: (min: number) => `from ₹${min}/day`,
  materialsTitle: "Materials & Suppliers",
  materialsCopy: "Sand, cement, bricks & steel · Direct depot rates",
  materialsCta: "Browse suppliers",
  rateTeaserTitle: "Know what's fair before you call.",
  rateTeaserSub: "Independent rate ranges from local, verified work.",
  rateTypical: "Typical",
  rateRange: "Range",
  howItWorks: "How Builderco works",
  joinPro: "Join as a Verified Pro",
  joinSupplier: "List your supplier business",
  joinBandTitle: "Earn from your skill. Keep every rupee.",
  joinBandSub: "Workers keep 100% of the rate they agree. Suppliers reach customers near their depot.",
  popularLocalities: "Popular localities",
  localities: [
    "Anna Nagar",
    "T. Nagar",
    "Adyar",
    "Velachery",
    "Mylapore",
    "RS Puram",
    "Gandhipuram",
    "Indiranagar",
    "Koramangala",
    "HSR Layout",
  ],
  recentlyViewed: "Recently Viewed Pros",
  savedCircle: "Saved Circle",
  prosInCity: (count: number, city: string) => `${count} pros in ${city}`,

  /** Chicago-style manual how-it-works steps. */
  HOW_IT_WORKS: [
    { title: "Search or tap a trade", body: "Tell us the job or pick a category. We show pros near you." },
    { title: "Check verification, rates and past work", body: "See IDs, starting rates and confirmed jobs before you call." },
    { title: "Call or WhatsApp directly", body: "No middleman, no booking fee. Agree the work and pay the pro." },
  ] as const,

  /* Empty states */
  nearbyEmpty: (city: string) =>
    `No verified professionals listed within 60 km of ${city}. We're onboarding pros nearby, so please check back soon — or choose a nearby area.`,
  noRates: "Rate on request",
} as const;

/** Seed condition/categories used by the homepage tiles. */
export const CATEGORY_TILES = [
  { name: "Electrician", category: "Electrician", note: "Wiring, switchboards & fans" },
  { name: "Plumber", category: "Plumber", note: "Leaks, taps, geysers & motors" },
  { name: "Carpenter", category: "Carpenter", note: "Furniture, locks & woodwork" },
  { name: "Painter", category: "Painting", note: "Interiors, exteriors & damp" },
  { name: "Cleaner", category: "Cleaning", note: "Home, kitchen & deep cleaning" },
  { name: "All Services", category: "All", note: "Every verified specialist" },
] as const;

/** Chicago-style manual how-it-works steps. */
export const HOW_IT_WORKS = [
  { title: "Search or tap a trade", body: "Tell us the job or pick a category. We show pros near you." },
  { title: "Check verification, rates and past work", body: "See IDs, starting rates and confirmed jobs before you call." },
  { title: "Call or WhatsApp directly", body: "No middleman, no booking fee. Agree the work and pay the pro." },
] as const;
