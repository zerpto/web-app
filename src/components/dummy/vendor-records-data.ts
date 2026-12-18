// The sample vendors as their forms and the list see them, in the partner contract's fields. The
// first is the one with documents; the others only keep the bills still open. No API.

import Decimal from "decimal.js";
import { DOCS, VENDOR } from "./dummy-data";
import { OTHER_VENDOR_DOCS } from "./purchase-records-data";
import type { VendorValues } from "./vendor-schema";
import { VENDOR_FILES, VENDOR_PROFILE } from "./vendor-data";

export const VENDOR_CATEGORIES = [
  "Raw materials",
  "Packaging",
  "Logistics",
  "Equipment",
  "Services",
];
export const VENDOR_ROLES = ["Sales", "Finance", "Delivery"];
export const WITHHOLDING_RATES = ["PPh 23 · 2%", "PPh 4(2) · 10%"];
export const EXPENSE_ACCOUNTS = ["5100 · Raw materials", "5200 · Freight in", "6200 · Supplies"];
export const PAYABLE_ACCOUNTS = ["2100 · Accounts payable", "2110 · Accrued payables"];

type Seed = {
  code: string;
  name: string;
  category: string;
  status?: "archived";
  taxId: string;
  domain: string;
  phone: string;
  contact: string;
  address: Omit<VendorValues["address"], "country" | "line2">;
  paymentTermsDays: number;
  creditLimit: string;
};

const vendor = (seed: Seed): VendorValues => ({
  code: seed.code,
  name: seed.name,
  category: seed.category,
  logo: "",
  email: `sales@${seed.domain}`,
  phone: seed.phone,
  website: seed.domain,
  taxId: seed.taxId,
  vatRegistered: true,
  address: { country: "Indonesia", line2: "", ...seed.address },
  contacts: [
    {
      name: seed.contact,
      role: "Sales",
      email: `${seed.contact.split(" ")[0].toLowerCase()}@${seed.domain}`,
      phone: seed.phone,
      primary: true,
    },
  ],
  paymentTermsDays: seed.paymentTermsDays,
  creditLimit: seed.creditLimit,
  notes: "",
  status: seed.status ?? "active",
  nib: "",
  deliveryTerms: "",
  leadTimeDays: "",
  withholding: "",
  expenseAccount: "",
  payableAccount: PAYABLE_ACCOUNTS[0],
  bankAccounts: [{ bank: "BCA", number: "731-0456-221", holder: seed.name, primary: true }],
  files: [],
});

const SAMPLE_VENDOR: VendorValues = {
  code: VENDOR.code,
  name: VENDOR.name,
  category: VENDOR.category,
  logo: VENDOR.logo,
  email: VENDOR.email,
  phone: VENDOR.phone,
  website: VENDOR_PROFILE.website,
  taxId: VENDOR.taxId,
  vatRegistered: VENDOR_PROFILE.vatRegistered,
  address: VENDOR_PROFILE.address,
  contacts: VENDOR_PROFILE.contacts.map((c) => ({
    name: c.name,
    role: c.role,
    email: c.email ?? "",
    phone: c.phone ?? "",
    primary: c.primary ?? false,
  })),
  paymentTermsDays: VENDOR.paymentTermsDays,
  creditLimit: VENDOR_PROFILE.creditLimit,
  notes: VENDOR_PROFILE.notes.join("\n"),
  status: VENDOR_PROFILE.status,
  nib: VENDOR_PROFILE.nib,
  deliveryTerms: VENDOR_PROFILE.deliveryTerms,
  leadTimeDays: String(VENDOR_PROFILE.leadTimeDays),
  withholding: VENDOR_PROFILE.withholding,
  expenseAccount: VENDOR_PROFILE.expenseAccount,
  payableAccount: VENDOR_PROFILE.payableAccount,
  bankAccounts: VENDOR_PROFILE.bankAccounts.map((a) => ({ ...a })),
  files: VENDOR_FILES.map((file) => ({ ...file, local: false })),
};

export const VENDORS: VendorValues[] = [
  SAMPLE_VENDOR,
  vendor({
    code: "VND-0043",
    name: "CV Karton Jaya Pack",
    category: "Packaging",
    taxId: "02.611.905.4-435.000",
    domain: "kartonjaya.co.id",
    phone: "+62 21 8990 4410",
    contact: "Sari Handayani",
    address: {
      line1: "Jl. Industri Selatan Blok EE No. 8",
      province: "Jawa Barat",
      city: "Kabupaten Bekasi",
      district: "Cikarang Selatan",
      village: "Pasirsari",
      postalCode: "17550",
    },
    paymentTermsDays: 14,
    creditLimit: "40000000",
  }),
  vendor({
    code: "VND-0044",
    name: "PT Lintas Kargo Nusantara",
    category: "Logistics",
    taxId: "03.208.774.1-605.000",
    domain: "lintaskargo.co.id",
    phone: "+62 31 3295 8800",
    contact: "Agus Salim",
    address: {
      line1: "Jl. Perak Timur No. 140",
      province: "Jawa Timur",
      city: "Kota Surabaya",
      district: "Pabean Cantian",
      village: "Perak Timur",
      postalCode: "60164",
    },
    paymentTermsDays: 7,
    creditLimit: "",
  }),
  vendor({
    code: "VND-0045",
    name: "PT Baja Prima Teknik",
    category: "Equipment",
    taxId: "01.774.330.2-402.000",
    domain: "bajaprima.com",
    phone: "+62 21 5591 7020",
    contact: "Lukas Hartono",
    address: {
      line1: "Jl. Daan Mogot KM 19",
      province: "Banten",
      city: "Kota Tangerang",
      district: "Batuceper",
      village: "Poris Gaga",
      postalCode: "15122",
    },
    paymentTermsDays: 30,
    creditLimit: "200000000",
  }),
  vendor({
    code: "VND-0046",
    name: "UD Mitra Kimia",
    category: "Raw materials",
    taxId: "08.912.446.7-424.000",
    domain: "mitrakimia.id",
    phone: "+62 22 540 3320",
    contact: "Dewi Anggraini",
    address: {
      line1: "Jl. Cibaduyut Raya No. 55",
      province: "Jawa Barat",
      city: "Kota Bandung",
      district: "Bojongloa Kidul",
      village: "Mekarwangi",
      postalCode: "40237",
    },
    paymentTermsDays: 30,
    creditLimit: "25000000",
  }),
  vendor({
    code: "VND-0031",
    name: "PT Kemasan Lama Sentosa",
    category: "Packaging",
    status: "archived",
    taxId: "01.340.118.9-007.000",
    domain: "kemasanlama.co.id",
    phone: "+62 21 460 7715",
    contact: "Bambang Wijoyo",
    address: {
      line1: "Jl. Raya Bekasi KM 21",
      province: "DKI Jakarta",
      city: "Kota Jakarta Timur",
      district: "Cakung",
      village: "Jatinegara",
      postalCode: "13930",
    },
    paymentTermsDays: 30,
    creditLimit: "0",
  }),
];

export const VENDOR_BY_CODE = new Map(VENDORS.map((v) => [v.code, v]));

/** The other vendors' open bills. */
export const OTHER_VENDOR_BILLS = OTHER_VENDOR_DOCS.filter((doc) => doc.stage === "bill").map(
  (doc) => ({
    id: doc.id,
    vendor: doc.vendor!,
    due: doc.second ?? doc.date,
    open: doc.facts.find((f) => f.key === "openBalance")?.money ?? "0",
  }),
);

/** Every open bill of every sample vendor. */
const OPEN_BILLS = [
  ...DOCS.filter((doc) => doc.stage === "bill").map((doc) => ({
    vendor: VENDOR.code,
    due: doc.second ?? doc.date,
    open: doc.facts.find((f) => f.key === "openBalance")?.money ?? "0",
  })),
  ...OTHER_VENDOR_BILLS,
];

const sum = (values: string[]) => values.reduce((total, v) => total.plus(v), new Decimal(0));

/** What we owe a vendor, and how much of it is past due on `today`. */
export function vendorBalance(code: string, today: string) {
  const bills = OPEN_BILLS.filter((bill) => bill.vendor === code);
  return {
    outstanding: sum(bills.map((bill) => bill.open)),
    overdue: sum(bills.filter((bill) => bill.due < today).map((bill) => bill.open)),
  };
}
