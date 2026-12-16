/**
 * Ready-made collections per kind of business, offered as one-tap chips in the
 * product form and as till filters. Collections stay free text: a shop can
 * type its own; these are just the usual ones.
 */
export type Preset = [en: string, ar: string];

const PHARMACY: Preset[] = [
  ["Medicines", "أدوية"], ["Skin care", "العناية بالبشرة"], ["Body care", "العناية بالجسم"], ["Hair care", "العناية بالشعر"],
  ["Vitamins & supplements", "فيتامينات ومكملات"], ["Mother & baby", "الأم والطفل"], ["Oral care", "العناية بالفم والأسنان"],
  ["Personal care", "العناية الشخصية"], ["Medical supplies", "مستلزمات طبية"], ["First aid", "إسعافات أولية"],
];
const CLOTHES: Preset[] = [
  ["Men", "رجالي"], ["Women", "حريمي"], ["Kids", "أطفال"], ["Shirts", "قمصان"], ["T-shirts", "تيشيرتات"], ["Trousers", "بناطيل"],
  ["Dresses", "فساتين"], ["Shoes", "أحذية"], ["Bags", "شنط"], ["Accessories", "إكسسوارات"],
];
const CAFE: Preset[] = [
  ["Hot drinks", "مشروبات ساخنة"], ["Cold drinks", "مشروبات باردة"], ["Fresh juice", "عصائر فريش"], ["Breakfast", "فطار"],
  ["Sandwiches", "ساندوتشات"], ["Desserts", "حلويات"], ["Bakery", "مخبوزات"], ["Extras", "إضافات"],
];

export function collectionPresets(businessType: string | null | undefined): Preset[] {
  switch (businessType) {
    case "pharmacy": return PHARMACY;
    case "retail": case "ecommerce": return CLOTHES;
    case "restaurant": return CAFE;
    default: return [];
  }
}

/** Pharmacy products count batches and expiry dates by default. */
export const tracksExpiry = (businessType: string | null | undefined) => businessType === "pharmacy";

/** "Medicines", "أدوية", "Medicine", "Drugs"… — the pharmacy's VAT-exempt shelf. */
const MEDICINE = /^(medicines?|drugs?|pharmaceuticals?|أدوية|ادوية|أدويه|ادويه|دواء|الأدوية|الادوية)$/i;
export const isMedicineCollection = (collection: string | null | undefined) => MEDICINE.test((collection ?? "").trim());

/**
 * The VAT % an item starts with, or null for the business rate. Medicines at
 * a pharmacy are VAT-exempt in Egypt, so they start at 0%; the owner can
 * still type another rate.
 */
export const defaultVatFor = (businessType: string | null | undefined, collection: string | null | undefined): number | null =>
  businessType === "pharmacy" && isMedicineCollection(collection) ? 0 : null;
