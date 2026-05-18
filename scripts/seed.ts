import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import { documents, settings } from "../src/lib/db/schema";

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgres://dms:changeme@localhost:5432/dms";

const pg = postgres(DATABASE_URL, { max: 1 });
const db = drizzle(pg);

const today = new Date();
today.setHours(0, 0, 0, 0);

const isoDay = (offsetDays: number): string => {
  const d = new Date(today);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

const randInt = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[randInt(0, arr.length - 1)];
const pickMany = <T>(arr: readonly T[], n: number): T[] => {
  const copy = [...arr];
  const out: T[] = [];
  for (let i = 0; i < n && copy.length; i++) {
    const idx = randInt(0, copy.length - 1);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
};

const ALPH = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_";
const fakeDriveId = () => {
  let s = "1";
  for (let i = 0; i < 19; i++) s += ALPH[randInt(0, ALPH.length - 1)];
  return s;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);

type Spec = {
  doc_name: string;
  doc_type: string[];
  owner: string[];
  category: string;
  subcategory: string;
  vendor: string;
  doc_number?: string;
  amount?: number;
  tags: string[];
  has_expiry: boolean;
  expiry_kind?: "expired" | "expiring" | "current";
  doc_date_offset: [number, number];
  expiry_offset?: [number, number];
};

const TEMPLATES: Spec[] = [
  // Identity
  { doc_name: "Australian Passport — Sam", doc_type: ["Certificate"], owner: ["Sam"], category: "Identity", subcategory: "Passport", vendor: "Department of Foreign Affairs and Trade", doc_number: "PA1234567", tags: ["important", "id", "travel"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-1600, -1200], expiry_offset: [600, 800] },
  { doc_name: "Australian Passport — Sarah", doc_type: ["Certificate"], owner: ["Sarah"], category: "Identity", subcategory: "Passport", vendor: "Department of Foreign Affairs and Trade", doc_number: "PB9876543", tags: ["important", "id", "travel"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-2400, -1800], expiry_offset: [200, 450] },
  { doc_name: "WA Driver's Licence — Sam", doc_type: ["Licence", "Card"], owner: ["Sam"], category: "Identity", subcategory: "Driver's Licence", vendor: "Department of Transport WA", doc_number: "12345678", tags: ["id"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-900, -600], expiry_offset: [180, 365] },
  { doc_name: "WA Driver's Licence — Sarah", doc_type: ["Licence", "Card"], owner: ["Sarah"], category: "Identity", subcategory: "Driver's Licence", vendor: "Department of Transport WA", doc_number: "87654321", tags: ["id"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-1200, -900], expiry_offset: [10, 45] },
  { doc_name: "Medicare Card — Family", doc_type: ["Card"], owner: ["Family"], category: "Identity", subcategory: "Medicare", vendor: "Services Australia", doc_number: "2345 67890 1", tags: ["id", "health"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-800, -500], expiry_offset: [400, 700] },
  { doc_name: "Birth Certificate — Eli", doc_type: ["Certificate"], owner: ["Eli"], category: "Identity", subcategory: "Birth Certificate", vendor: "Registry of Births Deaths and Marriages WA", tags: ["id", "kids"], has_expiry: false, doc_date_offset: [-2700, -2500] },
  { doc_name: "Birth Certificate — Mia", doc_type: ["Certificate"], owner: ["Mia"], category: "Identity", subcategory: "Birth Certificate", vendor: "Registry of Births Deaths and Marriages WA", tags: ["id", "kids"], has_expiry: false, doc_date_offset: [-2200, -2000] },
  { doc_name: "Working with Children Check — Sam", doc_type: ["Certificate", "Card"], owner: ["Sam"], category: "Identity", subcategory: "Working with Children", vendor: "WA Department of Communities", doc_number: "WWC-0998123", tags: ["id", "compliance"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-900, -600], expiry_offset: [800, 1100] },

  // Financial
  { doc_name: "ATO Notice of Assessment 2024", doc_type: ["Notice"], owner: ["Sam"], category: "Financial", subcategory: "Tax Return", vendor: "Australian Taxation Office", doc_number: "NA-2024-882211", amount: -4321.55, tags: ["ato", "tax", "annual"], has_expiry: false, doc_date_offset: [-200, -120] },
  { doc_name: "ATO Notice of Assessment 2025", doc_type: ["Notice"], owner: ["Sam"], category: "Financial", subcategory: "Tax Return", vendor: "Australian Taxation Office", doc_number: "NA-2025-117732", amount: 1820.00, tags: ["ato", "tax", "annual"], has_expiry: false, doc_date_offset: [-60, -30] },
  { doc_name: "CommBank Statement May 2026", doc_type: ["Statement"], owner: ["Sam"], category: "Financial", subcategory: "Bank Statement", vendor: "Commonwealth Bank", tags: ["banking", "monthly"], has_expiry: false, doc_date_offset: [-22, -15] },
  { doc_name: "CommBank Statement April 2026", doc_type: ["Statement"], owner: ["Sam"], category: "Financial", subcategory: "Bank Statement", vendor: "Commonwealth Bank", tags: ["banking", "monthly"], has_expiry: false, doc_date_offset: [-50, -45] },
  { doc_name: "Westpac Statement May 2026", doc_type: ["Statement"], owner: ["Sarah"], category: "Financial", subcategory: "Bank Statement", vendor: "Westpac Banking Corporation", tags: ["banking", "monthly"], has_expiry: false, doc_date_offset: [-25, -18] },
  { doc_name: "AustralianSuper Annual Statement", doc_type: ["Statement"], owner: ["Sam"], category: "Financial", subcategory: "Superannuation", vendor: "AustralianSuper", doc_number: "AS-882-7711", amount: 158420.66, tags: ["super", "annual"], has_expiry: false, doc_date_offset: [-260, -200] },
  { doc_name: "REST Super Statement — Sarah", doc_type: ["Statement"], owner: ["Sarah"], category: "Financial", subcategory: "Superannuation", vendor: "REST Super", amount: 94120.50, tags: ["super", "annual"], has_expiry: false, doc_date_offset: [-280, -220] },
  { doc_name: "CommSec Tax Statement 2024", doc_type: ["Statement"], owner: ["Sam"], category: "Financial", subcategory: "Investment", vendor: "CommSec", tags: ["investment", "annual"], has_expiry: false, doc_date_offset: [-300, -240] },
  { doc_name: "Vanguard Annual Statement 2024", doc_type: ["Statement"], owner: ["Sam"], category: "Financial", subcategory: "Investment", vendor: "Vanguard Investments Australia", tags: ["investment", "etf"], has_expiry: false, doc_date_offset: [-200, -150] },
  { doc_name: "ANZ Home Loan Statement Q1", doc_type: ["Statement"], owner: ["Sam", "Sarah"], category: "Financial", subcategory: "Loan", vendor: "ANZ", doc_number: "HL-22-5512", amount: 412800.00, tags: ["mortgage", "quarterly"], has_expiry: false, doc_date_offset: [-90, -75] },

  // Insurance
  { doc_name: "HBF Health Insurance Policy", doc_type: ["Policy"], owner: ["Family"], category: "Insurance", subcategory: "Health", vendor: "HBF Health", doc_number: "HBF-99012", amount: 4280.00, tags: ["health", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-200, -120], expiry_offset: [150, 230] },
  { doc_name: "Medibank Top Extras Policy", doc_type: ["Policy"], owner: ["Sam"], category: "Insurance", subcategory: "Health", vendor: "Medibank", doc_number: "MB-44128", tags: ["health"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-150, -100], expiry_offset: [200, 320] },
  { doc_name: "AAMI Vehicle Insurance — Toyota Hilux", doc_type: ["Policy"], owner: ["Sam"], category: "Insurance", subcategory: "Vehicle", vendor: "AAMI", doc_number: "AAMI-VL-7712", amount: 1180.50, tags: ["car", "annual"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-340, -300], expiry_offset: [15, 55] },
  { doc_name: "Budget Direct Vehicle Insurance — Subaru", doc_type: ["Policy"], owner: ["Sarah"], category: "Insurance", subcategory: "Vehicle", vendor: "Budget Direct", doc_number: "BD-VL-9921", amount: 890.00, tags: ["car"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-100, -60], expiry_offset: [250, 320] },
  { doc_name: "RAC Home & Contents Insurance", doc_type: ["Policy"], owner: ["Sam", "Sarah"], category: "Insurance", subcategory: "Home & Contents", vendor: "RAC Insurance", doc_number: "RAC-HC-22113", amount: 1640.00, tags: ["home", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-280, -250], expiry_offset: [80, 110] },
  { doc_name: "TAL Life Insurance — Sam", doc_type: ["Policy"], owner: ["Sam"], category: "Insurance", subcategory: "Life", vendor: "TAL", tags: ["life", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-300, -200], expiry_offset: [60, 90] },
  { doc_name: "BizCover Public Liability — OPCC", doc_type: ["Policy"], owner: ["Office PC Cleaning"], category: "Insurance", subcategory: "Business", vendor: "BizCover", doc_number: "BC-OPCC-001", amount: 760.00, tags: ["business", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-300, -240], expiry_offset: [60, 120] },

  // Property
  { doc_name: "City of Canning Council Rates 2025", doc_type: ["Notice", "Invoice"], owner: ["Sam"], category: "Property", subcategory: "Council Rates", vendor: "City of Canning", doc_number: "RATES-2025-771", amount: 2240.00, tags: ["property", "annual"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-45, -35], expiry_offset: [18, 30] },
  { doc_name: "Synergy Electricity Bill — May", doc_type: ["Invoice"], owner: ["Family"], category: "Property", subcategory: "Utility Bill", vendor: "Synergy", doc_number: "SYN-558821", amount: 412.55, tags: ["utility", "quarterly"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-22, -18], expiry_offset: [2, 5] },
  { doc_name: "Synergy Electricity Bill — Feb", doc_type: ["Invoice"], owner: ["Family"], category: "Property", subcategory: "Utility Bill", vendor: "Synergy", doc_number: "SYN-553301", amount: 398.10, tags: ["utility", "quarterly"], has_expiry: false, doc_date_offset: [-120, -100] },
  { doc_name: "Water Corporation Bill — Q1", doc_type: ["Invoice"], owner: ["Family"], category: "Property", subcategory: "Utility Bill", vendor: "Water Corporation", amount: 218.40, tags: ["utility", "quarterly"], has_expiry: false, doc_date_offset: [-80, -70] },
  { doc_name: "ATCO Gas Bill — March", doc_type: ["Invoice"], owner: ["Family"], category: "Property", subcategory: "Utility Bill", vendor: "ATCO Gas", amount: 84.20, tags: ["utility", "monthly"], has_expiry: false, doc_date_offset: [-60, -50] },
  { doc_name: "Pendragon Lease — Office Storage", doc_type: ["Contract"], owner: ["Office PC Cleaning"], category: "Property", subcategory: "Lease", vendor: "Pendragon Property Group", doc_number: "LEASE-OPCC-0024", amount: 18200.00, tags: ["business", "monthly", "storage"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-200, -150], expiry_offset: [130, 180] },
  { doc_name: "Strata Levy Notice — Q2", doc_type: ["Notice"], owner: ["Sam"], category: "Property", subcategory: "Strata", vendor: "Whelans Strata Management", amount: 845.00, tags: ["property", "quarterly"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-40, -30], expiry_offset: [60, 90] },
  { doc_name: "ANZ Mortgage Annual Statement", doc_type: ["Statement"], owner: ["Sam", "Sarah"], category: "Property", subcategory: "Mortgage", vendor: "ANZ", doc_number: "ML-22-5512", amount: 412800.00, tags: ["mortgage", "annual"], has_expiry: false, doc_date_offset: [-250, -200] },

  // Vehicle
  { doc_name: "Toyota Hilux — Rego Renewal", doc_type: ["Notice"], owner: ["Sam"], category: "Vehicle", subcategory: "Registration", vendor: "Department of Transport WA", doc_number: "REG-1AAB-122", amount: 798.65, tags: ["car", "annual"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-15, -10], expiry_offset: [8, 18] },
  { doc_name: "Subaru Forester — Rego Renewal", doc_type: ["Notice"], owner: ["Sarah"], category: "Vehicle", subcategory: "Registration", vendor: "Department of Transport WA", doc_number: "REG-2BCD-987", amount: 712.20, tags: ["car", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-100, -80], expiry_offset: [240, 280] },
  { doc_name: "Toyota Service — 60,000km", doc_type: ["Tax Invoice"], owner: ["Sam"], category: "Vehicle", subcategory: "Service", vendor: "John Hughes Toyota", doc_number: "SVC-8821", amount: 612.00, tags: ["car", "service"], has_expiry: false, doc_date_offset: [-200, -180] },
  { doc_name: "Subaru Service — Yearly", doc_type: ["Tax Invoice"], owner: ["Sarah"], category: "Vehicle", subcategory: "Service", vendor: "Premier Subaru Osborne Park", doc_number: "SVC-44178", amount: 488.50, tags: ["car", "service"], has_expiry: false, doc_date_offset: [-90, -75] },
  { doc_name: "Main Roads Toll Statement", doc_type: ["Statement"], owner: ["Sam"], category: "Vehicle", subcategory: "Toll Account", vendor: "Main Roads WA", amount: 24.80, tags: ["car", "toll"], has_expiry: false, doc_date_offset: [-30, -20] },

  // Business — Office PC Cleaning
  { doc_name: "Bunnings — drill bits & screws", doc_type: ["Tax Invoice", "Receipt"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Receipt", vendor: "Bunnings Warehouse", doc_number: "BW-771922", amount: 87.40, tags: ["hardware", "tools"], has_expiry: false, doc_date_offset: [-9, -5] },
  { doc_name: "Bunnings — cleaning supplies bulk", doc_type: ["Tax Invoice", "Receipt"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Receipt", vendor: "Bunnings Warehouse", doc_number: "BW-998112", amount: 312.85, tags: ["cleaning", "supplies"], has_expiry: false, doc_date_offset: [-40, -35] },
  { doc_name: "Officeworks — printer ink & paper", doc_type: ["Tax Invoice"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Receipt", vendor: "Officeworks", amount: 124.50, tags: ["office", "consumables"], has_expiry: false, doc_date_offset: [-15, -10] },
  { doc_name: "Coles — kitchen supplies", doc_type: ["Receipt"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Receipt", vendor: "Coles", amount: 64.20, tags: ["supplies"], has_expiry: false, doc_date_offset: [-12, -8] },
  { doc_name: "Telstra Business Mobile Bill", doc_type: ["Invoice"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Invoice", vendor: "Telstra", amount: 89.95, tags: ["business", "monthly"], has_expiry: false, doc_date_offset: [-35, -25] },
  { doc_name: "ABN Registration — Office PC Cleaning", doc_type: ["Certificate"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "ABN/ASIC", vendor: "Australian Business Register", doc_number: "ABN 99 123 456 789", tags: ["business", "compliance"], has_expiry: false, doc_date_offset: [-2500, -2200] },
  { doc_name: "ASIC Annual Statement", doc_type: ["Notice"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Compliance", vendor: "ASIC", amount: 290.00, tags: ["business", "annual"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-200, -150], expiry_offset: [90, 130] },
  { doc_name: "Subcontractor Agreement — Dave Mason", doc_type: ["Contract"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Contract", vendor: "Office PC Cleaning", tags: ["business", "subcontractor"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-300, -250], expiry_offset: [120, 180] },
  { doc_name: "Payslip — Sam — May Wk2", doc_type: ["Other"], owner: ["Office PC Cleaning", "Sam"], category: "Business", subcategory: "Payroll", vendor: "Office PC Cleaning", amount: 2240.00, tags: ["payroll"], has_expiry: false, doc_date_offset: [-14, -10] },
  { doc_name: "Payslip — Sam — May Wk1", doc_type: ["Other"], owner: ["Office PC Cleaning", "Sam"], category: "Business", subcategory: "Payroll", vendor: "Office PC Cleaning", amount: 2240.00, tags: ["payroll"], has_expiry: false, doc_date_offset: [-21, -18] },
  { doc_name: "Invoice — Cleaning Services — Aurum Corp", doc_type: ["Tax Invoice", "Invoice"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Invoice", vendor: "Aurum Corp", doc_number: "INV-2026-0142", amount: 1820.00, tags: ["client", "monthly"], has_expiry: false, doc_date_offset: [-30, -20] },
  { doc_name: "Invoice — Cleaning Services — Westgate Health", doc_type: ["Tax Invoice", "Invoice"], owner: ["Office PC Cleaning"], category: "Business", subcategory: "Invoice", vendor: "Westgate Health", doc_number: "INV-2026-0143", amount: 980.00, tags: ["client", "monthly"], has_expiry: false, doc_date_offset: [-28, -22] },

  // Medical
  { doc_name: "Eli — Vaccination Record", doc_type: ["Letter"], owner: ["Eli"], category: "Medical", subcategory: "Vaccination", vendor: "Cannington Family Practice", tags: ["health", "kids"], has_expiry: false, doc_date_offset: [-180, -120] },
  { doc_name: "Mia — Vaccination Record", doc_type: ["Letter"], owner: ["Mia"], category: "Medical", subcategory: "Vaccination", vendor: "Cannington Family Practice", tags: ["health", "kids"], has_expiry: false, doc_date_offset: [-100, -80] },
  { doc_name: "Sam — Blood Test Report", doc_type: ["Letter"], owner: ["Sam"], category: "Medical", subcategory: "Report", vendor: "Western Diagnostic Pathology", tags: ["health"], has_expiry: false, doc_date_offset: [-220, -180] },
  { doc_name: "Sarah — Specialist Report", doc_type: ["Letter"], owner: ["Sarah"], category: "Medical", subcategory: "Report", vendor: "Perth Specialist Clinic", tags: ["health"], has_expiry: false, doc_date_offset: [-150, -120] },
  { doc_name: "Family — Prescription Renewal", doc_type: ["Letter"], owner: ["Family"], category: "Medical", subcategory: "Prescription", vendor: "Chemist Warehouse", tags: ["health"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-90, -60], expiry_offset: [180, 270] },

  // Education
  { doc_name: "Eli — Year 3 Report (Term 1)", doc_type: ["Letter"], owner: ["Eli"], category: "Education", subcategory: "Report Card", vendor: "Wilson Primary School", tags: ["school", "kids"], has_expiry: false, doc_date_offset: [-90, -70] },
  { doc_name: "Eli — Year 3 Report (Term 2)", doc_type: ["Letter"], owner: ["Eli"], category: "Education", subcategory: "Report Card", vendor: "Wilson Primary School", tags: ["school", "kids"], has_expiry: false, doc_date_offset: [-260, -240] },
  { doc_name: "Mia — Kindy Report", doc_type: ["Letter"], owner: ["Mia"], category: "Education", subcategory: "Report Card", vendor: "Wilson Primary School", tags: ["school", "kids"], has_expiry: false, doc_date_offset: [-80, -60] },
  { doc_name: "School Enrolment — Mia", doc_type: ["Certificate"], owner: ["Mia"], category: "Education", subcategory: "Enrolment", vendor: "Wilson Primary School", tags: ["school", "kids"], has_expiry: false, doc_date_offset: [-400, -360] },
  { doc_name: "Cert IV in Cleaning Management — Sam", doc_type: ["Certificate"], owner: ["Sam"], category: "Education", subcategory: "Certificate", vendor: "TAFE WA", tags: ["education", "business"], has_expiry: false, doc_date_offset: [-1800, -1600] },

  // Warranty
  { doc_name: "Bosch Dishwasher Warranty", doc_type: ["Certificate"], owner: ["Family"], category: "Warranty", subcategory: "Appliance", vendor: "Bosch Australia", doc_number: "WAR-BSH-99281", tags: ["appliance"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-450, -400], expiry_offset: [400, 500] },
  { doc_name: "LG Fridge Warranty", doc_type: ["Certificate"], owner: ["Family"], category: "Warranty", subcategory: "Appliance", vendor: "LG Electronics Australia", tags: ["appliance"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-700, -600], expiry_offset: [60, 150] },
  { doc_name: "Apple MacBook Pro AppleCare", doc_type: ["Certificate"], owner: ["Sam"], category: "Warranty", subcategory: "Electronics", vendor: "Apple Australia", doc_number: "AC-882-7711", tags: ["electronics"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-300, -250], expiry_offset: [300, 400] },
  { doc_name: "Samsung TV Extended Warranty", doc_type: ["Certificate"], owner: ["Family"], category: "Warranty", subcategory: "Electronics", vendor: "JB Hi-Fi", tags: ["electronics"], has_expiry: true, expiry_kind: "expiring", doc_date_offset: [-1300, -1200], expiry_offset: [20, 50] },
  { doc_name: "Makita Drill Warranty", doc_type: ["Certificate"], owner: ["Office PC Cleaning"], category: "Warranty", subcategory: "Tools", vendor: "Bunnings Warehouse", tags: ["tools"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-200, -150], expiry_offset: [400, 500] },

  // Low-confidence kid/family scans
  { doc_name: "Eli — Camp Permission Slip", doc_type: ["Letter"], owner: ["Eli"], category: "Education", subcategory: "Enrolment", vendor: "Wilson Primary School", tags: ["school", "kids"], has_expiry: false, doc_date_offset: [-50, -30] },
  { doc_name: "Pendragon Lease — Variation", doc_type: ["Contract"], owner: ["Office PC Cleaning"], category: "Property", subcategory: "Lease", vendor: "Pendragon Property Group", tags: ["business", "legal"], has_expiry: true, expiry_kind: "current", doc_date_offset: [-100, -80], expiry_offset: [400, 500] },

  // Expired set
  { doc_name: "AAMI Vehicle Insurance — old policy", doc_type: ["Policy"], owner: ["Sam"], category: "Vehicle", subcategory: "Insurance", vendor: "AAMI", tags: ["car"], has_expiry: true, expiry_kind: "expired", doc_date_offset: [-700, -600], expiry_offset: [-60, -30] },
  { doc_name: "RAC Vehicle Insurance — old policy", doc_type: ["Policy"], owner: ["Sarah"], category: "Vehicle", subcategory: "Insurance", vendor: "RAC Insurance", tags: ["car"], has_expiry: true, expiry_kind: "expired", doc_date_offset: [-600, -500], expiry_offset: [-120, -90] },
  { doc_name: "Passport — Sam — old", doc_type: ["Certificate"], owner: ["Sam"], category: "Identity", subcategory: "Passport", vendor: "Department of Foreign Affairs and Trade", tags: ["id", "travel"], has_expiry: true, expiry_kind: "expired", doc_date_offset: [-3600, -3300], expiry_offset: [-400, -300] },
];

const seed = async () => {
  console.log("Seeding documents...");

  await db.execute(sql`TRUNCATE TABLE documents RESTART IDENTITY;`);
  await db
    .insert(settings)
    .values({ id: 1 } as never)
    .onConflictDoNothing();

  const rows: any[] = [];
  let used = 0;
  for (const t of TEMPLATES) {
    rows.push(buildRow(t));
    used++;
  }

  while (rows.length < 100) {
    const t = TEMPLATES[used % TEMPLATES.length];
    used++;
    const tweaked: Spec = {
      ...t,
      doc_name: `${t.doc_name} (${used})`,
      doc_date_offset: [t.doc_date_offset[0] - used * 4, t.doc_date_offset[1] - used * 4],
    };
    rows.push(buildRow(tweaked));
  }

  for (const r of rows) {
    await db.insert(documents).values(r);
  }

  console.log(`Inserted ${rows.length} documents.`);
  await pg.end();
};

function buildRow(t: Spec): any {
  const docDate = isoDay(randInt(t.doc_date_offset[0], t.doc_date_offset[1]));

  let expiry: string | null = null;
  if (t.has_expiry) {
    if (t.expiry_offset) {
      expiry = isoDay(randInt(t.expiry_offset[0], t.expiry_offset[1]));
    } else {
      expiry = isoDay(randInt(60, 730));
    }
  }

  const confRoll = Math.random();
  const confidence =
    confRoll < 0.1
      ? +(0.55 + Math.random() * 0.24).toFixed(2)
      : confRoll < 0.4
        ? +(0.8 + Math.random() * 0.09).toFixed(2)
        : +(0.9 + Math.random() * 0.09).toFixed(2);

  const driveId = fakeDriveId();
  const ext = pick(["pdf", "pdf", "pdf", "jpg", "png"]);
  const slug = slugify(t.doc_name).slice(0, 40) || "document";
  const newFilename = `${docDate}-${slug}.${ext}`;

  return {
    drive_file_id: driveId,
    drive_link: `https://drive.google.com/file/d/${driveId}/view`,
    original_filename: `${slug.replace(/-/g, "_")}_${randInt(10000, 99999)}.${ext}`,
    new_filename: newFilename,
    confidence: confidence.toFixed(2),
    extracted_text: `${t.vendor} — ${t.doc_name}. ${t.doc_number ? `Ref: ${t.doc_number}. ` : ""}${
      t.amount ? `Amount AUD ${t.amount.toFixed(2)}. ` : ""
    }Issued ${docDate}.${expiry ? ` Valid until ${expiry}.` : ""}`,
    extraction_provider: "gemini",
    extraction_model: "gemini-2.5-flash-lite",
    doc_name: t.doc_name,
    doc_type: t.doc_type,
    owner: t.owner,
    category: t.category,
    subcategory: t.subcategory,
    vendor_issuer: t.vendor,
    doc_number: t.doc_number ?? null,
    amount: t.amount !== undefined ? t.amount.toFixed(2) : null,
    currency: "AUD",
    tags: t.tags,
    notes: null,
    document_date: docDate,
    expiry_date: expiry,
    upload_date: isoDay(randInt(-5, 0)),
    reminder_days: [60, 14],
    expired_at: t.expiry_kind === "expired" ? new Date() : null,
  };
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
