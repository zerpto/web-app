// A small slice of the region tree, enough for the address dropdowns of the sample parties:
// province → city → district → villages. No API.

import type { RegionTree } from "./region-address-fields";

export const HOME_COUNTRY = "Indonesia";
export const COUNTRIES = [HOME_COUNTRY, "China", "Japan", "Malaysia", "Singapore"];

export const REGIONS: RegionTree = {
  Banten: {
    "Kota Tangerang": {
      Batuceper: ["Batujaya", "Poris Gaga"],
      Jatiuwung: ["Keroncong", "Pasir Jaya"],
    },
  },
  "DKI Jakarta": {
    "Kota Jakarta Pusat": {
      Gambir: ["Cideng", "Gambir"],
      Menteng: ["Kebon Sirih", "Menteng"],
    },
    "Kota Jakarta Selatan": {
      "Mampang Prapatan": ["Bangka", "Kuningan Barat"],
      Setiabudi: ["Karet", "Kuningan Timur"],
    },
    "Kota Jakarta Timur": {
      Cakung: ["Jatinegara", "Pulo Gebang"],
      Pulogadung: ["Jati", "Rawamangun"],
    },
  },
  "Jawa Barat": {
    "Kabupaten Bekasi": {
      "Cikarang Selatan": ["Pasirsari", "Sukaresmi"],
    },
    "Kota Bandung": {
      "Bojongloa Kidul": ["Kebon Lega", "Mekarwangi"],
      Kiaracondong: ["Babakan Sari", "Sukapura"],
    },
    "Kota Bogor": {
      "Bogor Tengah": ["Paledang", "Sempur"],
      "Bogor Timur": ["Baranangsiang", "Sukasari"],
    },
  },
  "Jawa Timur": {
    "Kota Surabaya": {
      "Pabean Cantian": ["Perak Timur", "Perak Utara"],
      Rungkut: ["Kali Rungkut", "Rungkut Menanggal"],
    },
  },
};
