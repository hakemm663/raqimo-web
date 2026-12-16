/**
 * When a product has no photo (or its photo fails to load), the till and the
 * catalogue show a picture made from what the product is: a shirt for
 * clothes, a pill for medicine, a cup for drinks… chosen from its name and
 * collection in English or Arabic, on a colour fixed by its name so the same
 * product always looks the same.
 */

export type Glyph =
  | "shirt" | "shoe" | "bag" | "watch" | "glasses" | "jewel" | "baby" | "pill" | "syringe" | "drop" | "bandage"
  | "coffee" | "drink" | "cake" | "sandwich" | "croissant" | "icecream" | "cookie" | "pizza" | "salad" | "soup" | "milk"
  | "beauty" | "package";

const RULES: [Glyph, RegExp][] = [
  ["syringe", /syringe|injection|vaccine|insulin|حقن|حقنة|سرنجة|انسولين|أنسولين/i],
  ["pill", /medicine|medication|tablet|capsule|pill|\bmg\b|antibiotic|panadol|paracetamol|vitamin|supplement|medicine|drug|pharma|اقراص|أقراص|كبسول|برشام|دواء|ادوية|أدوية|فيتامين|مسكن|مضاد/i],
  ["drop", /syrup|drops|spray|solution|serum|شراب|نقط|قطرة|بخاخ|محلول|سيروم/i],
  ["bandage", /bandage|plaster|gauze|first aid|medical suppl|مستلزمات طبية|اسعافات|إسعافات|شاش|بلاستر|ضماد|لصقة/i],
  ["icecream", /ice ?cream|gelato|sundae|ايس كريم|آيس كريم|جيلاتو/i],
  ["beauty", /cream|perfume|makeup|lipstick|shampoo|conditioner|soap|skin ?care|body ?care|body ?wash|lotion|hair|deodorant|sunscreen|sunblock|toothpaste|tooth|dental|oral|mouthwash|cosmetic|كريم|عطر|برفان|مكياج|روج|شامبو|بلسم|صابون|بشرة|جسم|شعر|مزيل|واقي شمس|معجون|أسنان|اسنان|غسول|تجميل/i],
  ["baby", /baby|diaper|infant|kids?\b|اطفال|أطفال|بيبي|حفاض|حفاضات|رضيع/i],
  ["shoe", /shoe|sneaker|boot|sandal|slipper|heel|loafer|trainer|حذاء|احذية|أحذية|كوتشي|صندل|شبشب|بوت/i],
  ["bag", /bag|backpack|wallet|purse|tote|clutch|شنطة|شنط|حقيبة|محفظة/i],
  ["watch", /watch|ساعة|ساعات/i],
  ["glasses", /glasses|sunglass|eyewear|نظارة|نظارات/i],
  ["jewel", /\bring|necklace|bracelet|earring|jewel|gold|silver|خاتم|سلسلة|انسيال|أنسيال|حلق|مجوهرات|ذهب|فضة|اكسسوار|إكسسوار/i],
  ["shirt", /shirt|\btees?\b|polo|blouse|\btops?\b|hoodie|sweat|jacket|coat|dress|skirt|pant|trouser|jean|\bshorts?\b|\bsuits?\b|abaya|hijab|scarf|sock|cloth|wear|apparel|قميص|تيشيرت|تي شيرت|بلوزة|هودي|جاكيت|جاكت|معطف|بالطو|فستان|جيبة|تنورة|بنطلون|بنطال|جينز|شورت|بدلة|عباية|حجاب|طرحة|ايشارب|إيشارب|شراب قطن|جوارب|ملابس|لبس/i],
  ["coffee", /coffee|espresso|latte|cappuccino|americano|mocha|macchiato|flat white|\btea\b|قهوة|اسبريسو|إسبريسو|لاتيه|كابتشينو|موكا|شاي/i],
  ["milk", /milk|milkshake|yogurt|حليب|لبن|ميلك شيك|زبادي/i],
  ["drink", /juice|soda|cola|water|smoothie|lemonade|mojito|frappe|drink|beverage|عصير|صودا|كولا|مياه|مياة|سموذي|ليمون|موهيتو|فرابيه|مشروب|مشروبات/i],
  ["cake", /cake|cheesecake|brownie|muffin|dessert|sweet|كيك|كيكة|تشيز|براوني|مافن|حلويات|حلو/i],
  ["croissant", /croissant|pastry|danish|bakery|bread|كرواسون|معجنات|مخبوزات|عيش|خبز/i],
  ["cookie", /cookie|biscuit|donut|doughnut|waffle|pancake|كوكيز|بسكويت|دونات|وافل|بان ?كيك/i],
  ["pizza", /pizza|بيتزا/i],
  ["sandwich", /sandwich|burger|\bwrap\b|panini|toast|ساندوتش|سندويتش|برجر|بيرجر|راب|توست/i],
  ["salad", /salad|\bbowl|سلطة|بول/i],
  ["soup", /soup|شوربة/i],
];

export function productGlyph(name: string, collection?: string | null): Glyph {
  for (const text of [name, collection ?? ""]) {
    if (!text) continue;
    for (const [g, re] of RULES) if (re.test(text)) return g;
  }
  return "package";
}

/** Same name → same colour, from a small calm palette that reads in light and dark. */
const HUES = [198, 168, 262, 24, 336, 142, 46, 222];
export function glyphHue(name: string): number {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}
