// The sample vendor's profile, beyond what its documents show: the vendor record as the partner
// service would keep it (the contract's code, name, contact, NPWP, address and terms, plus the
// fields this design adds), and the history and files of the record itself. No API.

import { DOCS, type Doc, VENDOR, VENDOR_ACCOUNT } from "./dummy-data";

export type VendorContact = {
  name: string;
  /** What they do for us: "Sales", "Finance". */
  role: string;
  email?: string;
  phone?: string;
  primary?: boolean;
};

export type VendorFileKind =
  "taxRegistration" | "businessLicense" | "bankLetter" | "contract" | "priceList" | "other";

export type VendorFile = {
  id: string;
  kind: VendorFileKind;
  name: string;
  size: number;
  mime: string;
  url: string;
  by: string;
  at: string;
};

export type VendorEventKind =
  | "created"
  | "termsChanged"
  | "bankAdded"
  | "contactAdded"
  | "fileAdded"
  | "creditChanged"
  | "orderSent"
  | "billOverdue";

export type VendorEvent = {
  id: string;
  at: string;
  kind: VendorEventKind;
  actor?: string;
  /** A document number, file name or person, by kind. */
  detail?: string;
  changes?: { field: "paymentTerms" | "creditLimit"; from: string; to: string }[];
};

/**
 * The vendor record. From the contract: `code`, `name`, `email`, `phone`, `tax_id`, `address`,
 * `payment_terms_days`, `status`. Added here: category, website, NIB, tax status, credit limit,
 * currency, default accounts, withholding, contacts, bank accounts, notes and files.
 */
export const VENDOR_PROFILE = {
  status: "active" as "active" | "archived",
  website: "sumbermakmur.co.id",
  nib: "9120001234567",
  /** Registered for VAT (PKP), so its bills carry a tax invoice (faktur pajak). */
  vatRegistered: true,
  /** PPh 23 withheld on services it bills (2%). Goods are not withheld. */
  withholding: "PPh 23 · 2%",
  since: "2024-03-04",
  creditLimit: "150000000",
  expenseAccount: "5100 · Raw materials",
  payableAccount: "2100 · Accounts payable",
  deliveryTerms: "DAP Cikarang",
  leadTimeDays: 7,
  address: {
    line1: "Jl. Gatot Subroto No. 12",
    line2: "Gedung Graha Makmur, Lantai 5",
    village: "Kuningan Barat",
    district: "Mampang Prapatan",
    city: "Kota Jakarta Selatan",
    province: "DKI Jakarta",
    postalCode: "12930",
    country: "Indonesia",
  },
  bankAccounts: [
    { ...VENDOR_ACCOUNT, primary: true },
    { bank: "Mandiri", number: "124-00-0987654-3", holder: VENDOR_ACCOUNT.holder, primary: false },
  ],
  contacts: [
    {
      name: VENDOR.contactPerson,
      role: "Sales",
      email: VENDOR.email,
      phone: VENDOR.phone,
      primary: true,
    },
    {
      name: "Rina Wulandari",
      role: "Finance",
      email: "ar@sumbermakmur.co.id",
      phone: "+62 21 5550 1240",
    },
    { name: "Joko Prasetyo", role: "Delivery", phone: "+62 812 8890 4410" },
  ] satisfies VendorContact[],
  notes: [
    "Framework agreement for 2026: prices fixed per quarter, 2% discount above Rp 250 million a quarter.",
    "Send purchase orders to purchasing@; bills and remittances go to ar@.",
  ],
};

/** Billed and paid per month this year, in rupiah (the chart). */
export const VENDOR_MONTHLY: { month: string; billed: number; paid: number }[] = [
  { month: "2026-01", billed: 38_400_000, paid: 41_200_000 },
  { month: "2026-02", billed: 52_100_000, paid: 38_400_000 },
  { month: "2026-03", billed: 47_800_000, paid: 52_100_000 },
  { month: "2026-04", billed: 29_600_000, paid: 47_800_000 },
  { month: "2026-05", billed: 61_300_000, paid: 29_600_000 },
  { month: "2026-06", billed: 55_900_000, paid: 61_300_000 },
  { month: "2026-07", billed: 43_200_000, paid: 55_900_000 },
  { month: "2026-08", billed: 68_700_000, paid: 43_200_000 },
  { month: "2026-09", billed: 49_500_000, paid: 68_700_000 },
  { month: "2026-10", billed: 57_800_000, paid: 49_500_000 },
  { month: "2026-11", billed: 16_516_800, paid: 57_800_000 },
  { month: "2026-12", billed: 106_759_800, paid: 91_642_500 },
];

const SAMPLE = "/dummy/attachments";

export const VENDOR_FILES: VendorFile[] = [
  {
    id: "v1",
    kind: "contract",
    name: "Framework-agreement-2026-SMA.pdf",
    size: 4348,
    mime: "application/pdf",
    url: `${SAMPLE}/Framework-agreement-2026-SMA.pdf`,
    by: "Hendra Kurniawan",
    at: "2026-01-06",
  },
  {
    id: "v2",
    kind: "priceList",
    name: "Price-list-SMA-Dec-2026.pdf",
    size: 3190,
    mime: "application/pdf",
    url: `${SAMPLE}/Price-list-SMA-Dec-2026.pdf`,
    by: "Andi Wijaya",
    at: "2026-12-01",
  },
];

/** The kinds of file a vendor keeps, and how much each is needed (a workspace setting). */
export const VENDOR_FILE_RULES: {
  kind: VendorFileKind;
  need: "required" | "recommended" | "optional";
}[] = [
  { kind: "taxRegistration", need: "required" },
  { kind: "businessLicense", need: "recommended" },
  { kind: "bankLetter", need: "recommended" },
  { kind: "contract", need: "optional" },
  { kind: "priceList", need: "optional" },
  { kind: "other", need: "optional" },
];

export const VENDOR_EVENTS: VendorEvent[] = [
  { id: "e1", at: "2024-03-04T10:15:00+07:00", kind: "created", actor: "Maya Putri" },
  {
    id: "e2",
    at: "2024-03-04T10:22:00+07:00",
    kind: "bankAdded",
    actor: "Maya Putri",
    detail: `${VENDOR_ACCOUNT.bank} ${VENDOR_ACCOUNT.number}`,
  },
  {
    id: "e3",
    at: "2025-08-12T14:05:00+07:00",
    kind: "termsChanged",
    actor: "Hendra Kurniawan",
    changes: [{ field: "paymentTerms", from: "14", to: "30" }],
  },
  {
    id: "e4",
    at: "2026-01-06T09:40:00+07:00",
    kind: "fileAdded",
    actor: "Hendra Kurniawan",
    detail: "Framework-agreement-2026-SMA.pdf",
  },
  {
    id: "e5",
    at: "2026-01-06T09:44:00+07:00",
    kind: "creditChanged",
    actor: "Hendra Kurniawan",
    changes: [{ field: "creditLimit", from: "100000000", to: "150000000" }],
  },
  {
    id: "e6",
    at: "2026-07-21T11:30:00+07:00",
    kind: "contactAdded",
    actor: "Andi Wijaya",
    detail: "Joko Prasetyo",
  },
  {
    id: "e7",
    at: "2026-12-01T08:55:00+07:00",
    kind: "fileAdded",
    actor: "Andi Wijaya",
    detail: "Price-list-SMA-Dec-2026.pdf",
  },
  { id: "e8", at: "2026-12-06T00:05:00+07:00", kind: "billOverdue", detail: "BIL-2026-0131" },
  {
    id: "e9",
    at: "2026-12-08T15:10:00+07:00",
    kind: "orderSent",
    actor: "Andi Wijaya",
    detail: "PO-2026-0270",
  },
];

/** The vendor's documents of one stage, newest first. */
export const docsOf = (stage: Doc["stage"]) =>
  DOCS.filter((doc) => doc.stage === stage).sort((a, b) => b.date.localeCompare(a.date));
