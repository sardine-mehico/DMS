export const OWNERS = [
  "Sam",
  "Sarah",
  "Eli",
  "Mia",
  "Family",
  "Office PC Cleaning",
] as const;

export type Owner = (typeof OWNERS)[number];

export const DOC_TYPES = [
  "Receipt",
  "Tax Invoice",
  "Invoice",
  "Statement",
  "Certificate",
  "Card",
  "Licence",
  "Policy",
  "Contract",
  "Notice",
  "Letter",
  "Other",
] as const;

export type DocType = (typeof DOC_TYPES)[number];

export const CATEGORIES: Record<string, string[]> = {
  Identity: [
    "Passport",
    "Birth Certificate",
    "Driver's Licence",
    "Medicare",
    "Working with Children",
  ],
  Financial: [
    "Tax Return",
    "Bank Statement",
    "Investment",
    "Superannuation",
    "Loan",
  ],
  Insurance: ["Health", "Vehicle", "Home & Contents", "Business", "Life"],
  Property: ["Mortgage", "Council Rates", "Utility Bill", "Lease", "Strata"],
  Vehicle: ["Registration", "Service", "Insurance", "Toll Account"],
  Business: [
    "ABN/ASIC",
    "Compliance",
    "Contract",
    "Receipt",
    "Invoice",
    "Payroll",
  ],
  Medical: ["Prescription", "Report", "Vaccination"],
  Education: ["Report Card", "Certificate", "Enrolment"],
  Warranty: ["Appliance", "Electronics", "Tools"],
  Other: ["General"],
};

export const CATEGORY_NAMES = Object.keys(CATEGORIES);

export const STATUS_OPTIONS = ["current", "expiring", "expired", "none"] as const;
export type StatusValue = (typeof STATUS_OPTIONS)[number];

export const FALLBACK_TRIGGERS = [
  "rate_limit",
  "server_error",
  "timeout",
  "safety_block",
  "low_confidence",
] as const;
