/**
 * Raqimo v2 marketing site: header, home page, public docs and site search.
 * Static HTML only (prerendered) — the tiny inline script handles theme,
 * menu, search dialog, reveal and the live client counter.
 */
import { site } from "../site.config";
import { Lang, Bi, PAGES, PageKey, nav, faq, home as liveHome } from "./content";

const bi = (en: string, ar: string): Bi => ({ en, ar });
const t = (b: Bi, lang: Lang) => b[lang];
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const path = (page: PageKey, lang: Lang) => (PAGES[page] ? `/${lang}/${PAGES[page]}` : `/${lang}`);

// ── Icons (Lucide paths, currentColor) ───────────────────────────────────────
const P: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  handshake: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
  chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5"/><path d="M16 13h.01"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  tasks: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4M13 6h8M13 12h8M13 18h8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 3v4M21 5h-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
  laptop: '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4M2 7h20M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  pill: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7ZM8.5 8.5l7 7"/>',
  sofa: '<path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3"/><path d="M2 16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0zM4 18v2M20 18v2"/>',
  shirt: '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
};
P.volume = '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>';
P.mute = '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>';
P.play = '<path d="m7 4 13 8-13 8z"/>';
P.pause = '<path d="M8 5v14M16 5v14"/>';
export const ic = (name: string, cls = "ic") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ""}</svg>`;

// ── Content ──────────────────────────────────────────────────────────────────
export const v2 = {
  metaTitle: bi(
    "Raqimo — Run your whole business in one app | CRM, invoices, stock, team & AI",
    "رقيمو — أدِر نشاطك كله من تطبيق واحد | عملاء وفواتير ومخزون وفريق وذكاء اصطناعي"
  ),
  metaDescription: bi(
    "Raqimo is the business operating system for shops, pharmacies, cafés, agencies and freelancers: a cashier screen, stock with batches and expiry, invoices and payments, customers and a social inbox, deliveries, team and tasks, with an AI assistant — in Arabic and English, on web and mobile.",
    "رقيمو هو نظام تشغيل الأعمال للمحلات والصيدليات والكافيهات والوكالات والمستقلين: شاشة كاشير، مخزون بالتشغيلات وتواريخ الصلاحية، فواتير ومدفوعات، عملاء وصندوق رسائل موحّد، توصيل، فريق ومهام، مع مساعد ذكي — بالعربية والإنجليزية على الويب والموبايل."
  ),
  eyebrow: bi("New: cashier screen, pharmacy stock & 9 business types", "جديد: شاشة الكاشير ومخزون الصيدليات و٩ أنواع نشاط"),
  h1a: bi("Run your whole business", "أدِر نشاطك كله"),
  h1b: bi("from one simple app.", "من تطبيق واحد بسيط."),
  sub: bi(
    "Sell at the counter or online, keep stock right to the expiry date, invoice and get paid, answer every customer and lead your team. Raqimo connects it all and tells you what to do next. Your business, clearly.",
    "بِع على الكاشير أو أونلاين، واضبط مخزونك حتى تاريخ الصلاحية، وأصدر فواتيرك وحصّل، ورُدّ على كل عميل وقُد فريقك. رقيمو يربط كل ذلك ويخبرك بخطوتك التالية. نشاطك، بوضوح."
  ),
  ctaPrimary: bi("Start free", "ابدأ مجانًا"),
  ctaSecondary: bi("See how it works", "شاهد كيف يعمل"),
  counter: bi("businesses already run on Raqimo", "نشاط تجاري يعمل بالفعل على رقيمو"),
  film: {
    sound: bi("Watch with sound", "شاهد بالصوت"),
    mute: bi("Mute", "كتم الصوت"),
    captions: bi("Captions", "الترجمة"),
    play: bi("Play video", "تشغيل الفيديو"),
    pause: bi("Pause video", "إيقاف الفيديو"),
  },
  marqueeTitle: bi("Everything your business runs on", "كل ما يقوم عليه نشاطك"),
  marquee: [
    ["store", bi("Cashier screen", "شاشة الكاشير")],
    ["scan", bi("Barcode scanning", "قراءة الباركود")],
    ["pill", bi("Batches & expiry", "التشغيلات والصلاحية")],
    ["userPlus", bi("Leads", "العملاء المحتملون")],
    ["handshake", bi("Deals pipeline", "مراحل الصفقات")],
    ["chat", bi("WhatsApp · Instagram · Messenger", "واتساب · إنستجرام · ماسنجر")],
    ["receipt", bi("Invoices", "الفواتير")],
    ["wallet", bi("Payments & expenses", "المدفوعات والمصروفات")],
    ["box", bi("Stock & warehouses", "المخزون والمستودعات")],
    ["bag", bi("Orders", "الطلبات")],
    ["truck", bi("Delivery tracking", "تتبع التوصيل")],
    ["tasks", bi("Tasks & projects", "المهام والمشاريع")],
    ["users", bi("Team & roles", "الفريق والأدوار")],
    ["clock", bi("Attendance & leave", "الحضور والإجازات")],
    ["megaphone", bi("Posts & campaigns", "المنشورات والحملات")],
    ["chart", bi("Reports", "التقارير")],
    ["sparkles", bi("Raqimo AI", "ذكاء رقيمو")],
  ] as [string, Bi][],
  howTitle: bi("How Raqimo works", "كيف يعمل رقيمو"),
  howSub: bi("From the first message to money in the bank — connected.", "من أول رسالة حتى وصول المال — كل شيء مترابط."),
  how: [
    { t: bi("Tell Raqimo your business", "عرّف رقيمو بنشاطك"), d: bi("Pick your business type when you sign up — shop, pharmacy, café, agency, freelancer and more. Raqimo turns on the tools you need, in your words, and hides the rest.", "اختر نوع نشاطك عند التسجيل — محل أو صيدلية أو كافيه أو وكالة أو مستقل وغيرها. يفعّل رقيمو الأدوات التي تحتاجها بلغة نشاطك ويخفي الباقي.") },
    { t: bi("Capture every customer", "التقط كل عميل"), d: bi("Messages, website forms and referrals become leads automatically. Follow up on time and move deals to won.", "الرسائل ونماذج موقعك والترشيحات تتحول تلقائيًا إلى عملاء محتملين. تابع في الوقت المناسب وحرّك الصفقات حتى الفوز.") },
    { t: bi("Sell, deliver and get paid", "بِع وسلّم وحصّل"), d: bi("Ring up sales at the cashier screen, turn deals and orders into invoices, keep stock right and share a delivery tracking link with your customer.", "سجّل المبيعات على شاشة الكاشير، وحوّل الصفقات والطلبات إلى فواتير، وحافظ على دقة المخزون، وشارك رابط تتبع التوصيل مع عميلك.") },
    { t: bi("Understand and act", "افهم وتصرّف"), d: bi("Raqimo shows what needs you today and explains your numbers in plain words. Every AI action waits for your approval.", "يعرض رقيمو ما يحتاجك اليوم ويشرح أرقامك بكلمات بسيطة. وكل إجراء من الذكاء الاصطناعي ينتظر موافقتك.") },
  ],
  modulesTitle: bi("One workspace. Every part of your business.", "مساحة عمل واحدة. كل أجزاء نشاطك."),
  modulesSub: bi("Use what you need today, add more as you grow.", "استخدم ما تحتاجه اليوم، وأضف المزيد كلما كبرت."),
  modules: [
    { i: "userPlus", t: bi("CRM & leads", "إدارة العملاء والعملاء المحتملين"), d: bi("Leads, contacts, companies, a drag-and-drop deals pipeline and follow-ups that never slip.", "العملاء المحتملون وجهات الاتصال والشركات ومراحل صفقات بالسحب والإفلات ومتابعات لا تُنسى.") },
    { i: "store", t: bi("Cashier screen", "شاشة الكاشير"), d: bi("Scan a barcode or tap a product photo, pick the size and colour, add a discount and take cash or card. Shifts, returns, exchanges and printed receipts with your own footer.", "امسح الباركود أو اضغط صورة المنتج، واختر المقاس واللون، وأضف خصمًا واقبض نقدًا أو بالبطاقة. ورديات ومرتجعات واستبدال وإيصالات مطبوعة بسطرك الخاص.") },
    { i: "chat", t: bi("Social inbox + AI replies", "صندوق رسائل موحّد + ردود ذكية"), d: bi("WhatsApp, Instagram and Messenger in one inbox, linked to customers and orders.", "واتساب وإنستجرام وماسنجر في صندوق واحد مرتبط بالعملاء والطلبات.") },
    { i: "receipt", t: bi("Invoices & payments", "الفواتير والمدفوعات"), d: bi("Invoices in seconds with VAT per item, shareable links and PDFs, payment tracking and reminders.", "فواتير في ثوانٍ بضريبة لكل صنف، وروابط وملفات PDF، ومتابعة المدفوعات والتذكيرات.") },
    { i: "box", t: bi("Products & stock", "المنتجات والمخزون"), d: bi("Import your catalog from Excel with photos, sizes and colours. Stock moves with every sale and warns you when it runs low.", "استورد منتجاتك من Excel بالصور والمقاسات والألوان. يتحرك المخزون مع كل بيع وينبهك عند اقتراب نفاده.") },
    { i: "pill", t: bi("Batches & expiry", "التشغيلات والصلاحية"), d: bi("Receive by batch and expiry date, sell the earliest expiry first, see what expires soon and flag prescription medicines.", "استلم بالتشغيلة وتاريخ الصلاحية، وبِع الأقرب انتهاءً أولًا، واعرف ما سينتهي قريبًا، وميّز أدوية الروشتة.") },
    { i: "truck", t: bi("Orders & deliveries", "الطلبات والتوصيل"), d: bi("From confirmed order to delivered, with a live tracking page for your customer.", "من تأكيد الطلب حتى التسليم، مع صفحة تتبع مباشرة لعميلك.") },
    { i: "users", t: bi("Team & HR", "الفريق والموارد البشرية"), d: bi("Employee accounts with roles, shifts, location check-in and leave approvals.", "حسابات للموظفين بأدوار وورديات وتسجيل حضور بالموقع واعتماد إجازات.") },
    { i: "tasks", t: bi("Tasks & projects", "المهام والمشاريع"), d: bi("Boards, calendar and timeline, linked to the customers they serve.", "لوحات وتقويم وخط زمني، مرتبطة بالعملاء.") },
    { i: "sparkles", t: bi("Raqimo AI", "ذكاء رقيمو"), d: bi("Ask about your business in Arabic or English and get clear answers and next steps.", "اسأل عن نشاطك بالعربية أو الإنجليزية واحصل على إجابات واضحة وخطوات تالية.") },
  ],
  typesTitle: bi("Built for how you work", "مصمم لطريقة عملك"),
  typesSub: bi("Pick your type when you sign up and Raqimo shapes the menu, words and first steps around it. One account runs one business.", "اختر نوع نشاطك عند التسجيل، ويشكّل رقيمو القائمة والمصطلحات والخطوات الأولى حوله. كل حساب يدير نشاطًا واحدًا."),
  types: [
    ["user", bi("Freelancers", "المستقلون")],
    ["briefcase", bi("Agencies & studios", "الوكالات والاستوديوهات")],
    ["handshake", bi("Service businesses", "شركات الخدمات")],
    ["shirt", bi("Retail & clothing stores", "محلات التجزئة والملابس")],
    ["pill", bi("Pharmacies", "الصيدليات")],
    ["sofa", bi("Furniture & home", "الأثاث والمنزل")],
    ["utensils", bi("Restaurants & cafés", "المطاعم والكافيهات")],
    ["bag", bi("Online stores", "المتاجر الإلكترونية")],
    ["grid", bi("Any other business", "أي نشاط آخر")],
  ] as [string, Bi][],
  platformsTitle: bi("On your desk and in your pocket", "على مكتبك وفي جيبك"),
  platformsSub: bi(
    "The web workspace for deep work, the mobile app for the day — same data, always in sync.",
    "مساحة العمل على الويب للعمل المتعمق، وتطبيق الموبايل لليوم — نفس البيانات ومتزامنة دائمًا."
  ),
  platforms: [
    ["laptop", bi("Web workspace", "مساحة العمل على الويب"), bi("Dashboards, CRM, stock, team and reports.", "لوحات تحكم وعملاء ومخزون وفريق وتقارير.")],
    ["phone", bi("iOS & Android app", "تطبيق iOS وأندرويد"), bi("Invoices, payments, approvals and alerts on the go.", "فواتير ومدفوعات واعتمادات وتنبيهات أينما كنت.")],
    ["shield", bi("Secure & private", "آمن وخاص"), bi("Each business has its own account and data, isolated and protected on our servers.", "لكل نشاط حسابه وبياناته، معزولة ومحمية على خوادمنا.")],
  ] as [string, Bi, Bi][],
};

// ── Docs ────────────────────────────────────────────────────────────────────
export interface DocArticle {
  id: string;
  cat: string;
  title: Bi;
  summary: Bi;
  steps: Bi[];
}
export const DOC_CATS: [string, Bi][] = [
  ["start", bi("Get started", "البداية")],
  ["sales", bi("Sales & customers", "المبيعات والعملاء")],
  ["work", bi("Work & team", "العمل والفريق")],
  ["store", bi("Cashier, stock & delivery", "الكاشير والمخزون والتوصيل")],
  ["money", bi("Money", "الأموال")],
  ["ai", bi("Raqimo AI", "ذكاء رقيمو")],
  ["account", bi("Account, plan & security", "الحساب والخطة والأمان")],
];
export const DOCS: DocArticle[] = [
  { id: "create-account", cat: "start", title: bi("Create your account", "إنشاء حسابك"), summary: bi("Sign up with email or Google, pick your business type and you're ready in a few minutes.", "سجّل بالبريد الإلكتروني أو جوجل، واختر نوع نشاطك، وابدأ خلال دقائق."), steps: [bi("Choose Start free and sign up with email (we send a code) or Google.", "اختر «ابدأ مجانًا» وسجّل بالبريد (نرسل لك رمزًا) أو بجوجل."), bi("Pick what kind of business you run, then add your business details.", "اختر نوع نشاطك ثم أضف بيانات نشاطك."), bi("Choose the tools to switch on, and follow the first steps Raqimo suggests for your type.", "اختر الأدوات التي تريد تفعيلها، وتابع الخطوات الأولى التي يقترحها رقيمو لنوع نشاطك."), bi("Every new business gets all of Raqimo free for 7 days, no card needed.", "كل نشاط جديد يحصل على كل مميزات رقيمو مجانًا لمدة ٧ أيام بدون بطاقة.")] },
  { id: "business-type", cat: "start", title: bi("Your business type", "نوع نشاطك"), summary: bi("One account runs one kind of business, with the tools made for it.", "كل حساب يدير نوع نشاط واحدًا، بالأدوات المصممة له."), steps: [bi("You choose the type once, when you sign up: freelancer, agency, service business, retail store, pharmacy, furniture, restaurant or café, online store, or other.", "تختار النوع مرة واحدة عند التسجيل: مستقل، وكالة، شركة خدمات، محل تجزئة، صيدلية، أثاث، مطعم أو كافيه، متجر إلكتروني، أو نشاط آخر."), bi("Raqimo shapes the sidebar, the words and the first steps around it — a pharmacy sees Medicines & items, a café sees its menu.", "يشكّل رقيمو الشريط الجانبي والمصطلحات والخطوات الأولى حوله — الصيدلية ترى «الأدوية والأصناف» والكافيه يرى قائمته."), bi("From your profile menu, Business type & setup lets you switch tools on or off at any time.", "من قائمة ملفك، يتيح لك «نوع النشاط والإعداد» تفعيل الأدوات أو إيقافها في أي وقت."), bi("To run a different kind of business, create a separate Raqimo account for it — its data and plan stay apart.", "لإدارة نوع نشاط مختلف، أنشئ حسابًا منفصلًا في رقيمو — تبقى بياناته وخطته مستقلة.")] },
  { id: "workspace", cat: "start", title: bi("Find your way around", "تعرّف على مساحة العمل"), summary: bi("The sidebar holds your tools; the header gives search, quick create, language and theme.", "الشريط الجانبي يجمع أدواتك، والرأس يوفر البحث والإنشاء السريع واللغة والمظهر."), steps: [bi("The sidebar follows your business type — for example a pharmacy has Overview, Cashier screen, Sales, Medicines & items, Stock and Customers.", "الشريط الجانبي يتبع نوع نشاطك — مثلًا الصيدلية فيها نظرة عامة وشاشة الكاشير والمبيعات والأدوية والأصناف والمخزون والعملاء."), bi("Press ⌘K / Ctrl K to search or jump anywhere.", "اضغط ⌘K / Ctrl K للبحث أو الانتقال لأي مكان."), bi("Use + New to create an invoice, customer, task or sale from any page.", "استخدم «+ جديد» لإنشاء فاتورة أو عميل أو مهمة أو بيع من أي صفحة."), bi("Replay the intro tour from your profile menu.", "أعد تشغيل الجولة التعريفية من قائمة ملفك الشخصي.")] },
  { id: "command-center", cat: "start", title: bi("Command Center", "مركز القيادة"), summary: bi("Your daily overview: money, pipeline, orders, inbox, team and tasks.", "نظرتك اليومية: الأموال ومراحل البيع والطلبات والرسائل والفريق والمهام."), steps: [bi("Pick a period (Today, 7 days, 30 days, Quarter).", "اختر الفترة (اليوم، ٧ أيام، ٣٠ يومًا، ربع سنة)."), bi("Open any card to see the records behind the number.", "افتح أي بطاقة لترى السجلات خلف الرقم.")] },
  { id: "leads", cat: "sales", title: bi("Leads", "العملاء المحتملون"), summary: bi("Track people who may buy from you and turn them into customers.", "تابع من قد يشتري منك وحوّلهم إلى عملاء."), steps: [bi("Add a lead with + New or from a chat in the inbox.", "أضف عميلاً محتملاً من «+ جديد» أو من محادثة في صندوق الرسائل."), bi("Filter by status, source and score; save your favourite views.", "صفِّ حسب الحالة والمصدر والتقييم، واحفظ عروضك المفضلة."), bi("Use Convert to create the customer, a deal and a follow-up in one step.", "استخدم «تحويل» لإنشاء العميل وصفقة ومتابعة في خطوة واحدة.")] },
  { id: "contacts", cat: "sales", title: bi("Contacts & companies", "جهات الاتصال والشركات"), summary: bi("Contacts are your customers — one record per person, with invoices and history.", "جهات الاتصال هي عملاؤك — سجل واحد لكل شخص مع فواتيره وتاريخه."), steps: [bi("Open a contact to see invoices, balance, deals, tasks and activity.", "افتح جهة اتصال لترى الفواتير والرصيد والصفقات والمهام والنشاط."), bi("Link contacts to a company to see the company's total business.", "اربط جهات الاتصال بشركة لترى إجمالي تعاملاتها.")] },
  { id: "deals", cat: "sales", title: bi("Deals & pipeline", "الصفقات ومراحل البيع"), summary: bi("Move opportunities through stages and invoice them when won.", "حرّك الفرص عبر المراحل وأصدر فاتورتها عند الفوز."), steps: [bi("Drag a deal card to its new stage.", "اسحب بطاقة الصفقة إلى مرحلتها الجديدة."), bi("Mark it Won, then choose Create invoice — the invoice form opens pre-filled.", "اجعلها «فوز» ثم اختر «إنشاء فاتورة» — يُفتح نموذج الفاتورة معبأً.")] },
  { id: "inbox", cat: "sales", title: bi("Social inbox", "صندوق الرسائل"), summary: bi("Answer WhatsApp, Instagram and Messenger from one place.", "رُدّ على واتساب وإنستجرام وماسنجر من مكان واحد."), steps: [bi("Connect your channels in Integrations.", "اربط قنواتك من صفحة التكاملات."), bi("Assign a chat, link it to a customer or order, or create a lead from it.", "عيّن المحادثة لموظف أو اربطها بعميل أو طلب أو أنشئ منها عميلاً محتملاً."), bi("Outside the 24-hour window, WhatsApp only allows approved templates.", "خارج نافذة الـ٢٤ ساعة يسمح واتساب بالقوالب المعتمدة فقط.")] },
  { id: "follow-ups", cat: "sales", title: bi("Activities & follow-ups", "الأنشطة والمتابعات"), summary: bi("Log calls, meetings and notes; never miss a follow-up.", "سجّل المكالمات والاجتماعات والملاحظات؛ ولا تفوّت أي متابعة."), steps: [bi("See Today, Upcoming and Overdue follow-ups.", "اعرض متابعات اليوم والقادمة والمتأخرة."), bi("Completing a follow-up updates its task everywhere.", "إكمال المتابعة يحدّث مهمتها في كل مكان.")] },
  { id: "tasks", cat: "work", title: bi("Tasks & projects", "المهام والمشاريع"), summary: bi("Plan work with boards, calendar and timeline.", "خطط للعمل بلوحات وتقويم وخط زمني."), steps: [bi("Create a project from a template or from a won deal.", "أنشئ مشروعًا من قالب أو من صفقة فائزة."), bi("Add subtasks, dependencies, comments and attachments.", "أضف مهامًا فرعية وتبعيات وتعليقات ومرفقات."), bi("Check Workload to balance your team.", "راجع «عبء العمل» لتوزيع المهام على الفريق.")] },
  { id: "team", cat: "work", title: bi("Employees & roles", "الموظفون والأدوار"), summary: bi("Add your team and decide what each role can see and do.", "أضف فريقك وحدد ما يمكن لكل دور رؤيته وفعله."), steps: [bi("Add an employee in Team → Employees.", "أضف موظفًا من الفريق ← الموظفون."), bi("Choose a role such as manager, sales, cashier, warehouse or courier.", "اختر دورًا مثل مدير أو مبيعات أو كاشير أو مخزن أو مندوب."), bi("Adjust permissions in Roles & Permissions.", "عدّل الصلاحيات من الأدوار والصلاحيات.")] },
  { id: "attendance", cat: "work", title: bi("Shifts, attendance & leave", "الورديات والحضور والإجازات"), summary: bi("Schedule shifts, verify check-ins by location and approve leave.", "جدول الورديات وتحقق من الحضور بالموقع واعتمد الإجازات."), steps: [bi("Set your location and allowed radius.", "حدد موقعك ونطاق المسافة المسموح."), bi("Assign shift templates to employees.", "عيّن قوالب الورديات للموظفين."), bi("Approve or reject leave requests; balances update automatically.", "اعتمد طلبات الإجازة أو ارفضها؛ وتتحدث الأرصدة تلقائيًا.")] },
  { id: "cashier", cat: "store", title: bi("Cashier screen", "شاشة الكاشير"), summary: bi("Sell at the counter: scan, tap, take payment, print the receipt.", "بِع على الكاونتر: امسح، اضغط، اقبض، واطبع الإيصال."), steps: [bi("Open a shift and count the cash in the drawer.", "افتح وردية واعدد النقدية في الدرج."), bi("Scan a barcode or tap a product photo; choose the size or colour if it has them.", "امسح الباركود أو اضغط صورة المنتج، واختر المقاس أو اللون إن وُجد."), bi("Add a customer or a discount if you need to, then take cash (Raqimo shows the change) or card.", "أضف عميلًا أو خصمًا عند الحاجة، ثم اقبض نقدًا (ويعرض رقيمو الباقي) أو بالبطاقة."), bi("Print the receipt. Need to serve someone else first? Hold the sale and pick it up later.", "اطبع الإيصال. تحتاج لخدمة عميل آخر أولًا؟ علّق البيع وأكمله لاحقًا."), bi("At the end of the day, close the shift and count the drawer; Raqimo shows any difference.", "في نهاية اليوم، أغلق الوردية واعدد الدرج؛ ويعرض رقيمو أي فرق.")] },
  { id: "returns", cat: "store", title: bi("Returns & exchanges", "المرتجعات والاستبدال"), summary: bi("Take items back against the original sale and refund or exchange.", "استرجع الأصناف على البيع الأصلي ثم رُدّ المبلغ أو استبدل."), steps: [bi("Open Returns at the cashier screen and enter the invoice or order number from the receipt.", "افتح المرتجعات من شاشة الكاشير وأدخل رقم الفاتورة أو الطلب من الإيصال."), bi("Choose the items and how many come back.", "اختر الأصناف والكمية المرتجعة."), bi("Give the money back, or exchange: the value becomes credit for the new items.", "رُدّ المبلغ، أو استبدل: تتحول القيمة إلى رصيد للأصناف الجديدة."), bi("A return receipt prints and the stock goes back on the shelf.", "يُطبع إيصال المرتجع ويعود المخزون إلى الرف.")] },
  { id: "import", cat: "store", title: bi("Import products from Excel", "استيراد المنتجات من Excel"), summary: bi("Bring your whole catalog in at once, with photos.", "أدخل كل منتجاتك دفعة واحدة، بالصور."), steps: [bi("In Products, choose Import from Excel and download the template for your business type.", "من المنتجات اختر «استيراد من Excel» ونزّل القالب الخاص بنوع نشاطك."), bi("Fill one row per product: name, price, barcode, collection, stock, size and colour; pharmacies also add batch, expiry, prescription and VAT.", "املأ صفًا لكل منتج: الاسم والسعر والباركود والمجموعة والكمية والمقاس واللون؛ والصيدليات تضيف التشغيلة والصلاحية والروشتة والضريبة."), bi("Photos: place a picture on the row, pick photo files named in the photo column, or paste a link.", "الصور: ضع صورة على الصف، أو اختر ملفات صور بأسمائها في عمود الصورة، أو الصق رابطًا."), bi("Check the preview: rows with a problem are listed with the reason, and the rest are added.", "راجع المعاينة: الصفوف التي بها مشكلة تظهر مع السبب، ويُضاف الباقي.")] },
  { id: "variants", cat: "store", title: bi("Sizes & colours", "المقاسات والألوان"), summary: bi("One style, many sizes and colours, each with its own stock and barcode.", "موديل واحد بمقاسات وألوان متعددة، لكلٍّ مخزونه وباركوده."), steps: [bi("Add a product and its sizes and colours.", "أضف المنتج ومقاساته وألوانه."), bi("Each one keeps its own stock and barcode.", "لكل مقاس أو لون مخزونه وباركوده."), bi("At the cashier screen, tapping the style asks which size and colour.", "في شاشة الكاشير، الضغط على الموديل يسألك عن المقاس واللون.")] },
  { id: "pharmacy", cat: "store", title: bi("Batches & expiry dates", "التشغيلات وتواريخ الصلاحية"), summary: bi("For pharmacies: know what expires, sell the oldest first, never sell expired stock.", "للصيدليات: اعرف ما سينتهي، وبِع الأقدم أولًا، ولا تبِع منتهي الصلاحية أبدًا."), steps: [bi("In Stock, receive a delivery with each batch number and expiry date.", "من المخزون استلم التوريد برقم كل تشغيلة وتاريخ صلاحيتها."), bi("Sales take the earliest expiry first; expired units can't be sold.", "المبيعات تأخذ الأقرب انتهاءً أولًا؛ ولا يمكن بيع الوحدات منتهية الصلاحية."), bi("The expiry dashboard shows what's expired, what expires in 30 days and in 31–90 days.", "تعرض لوحة الصلاحية ما انتهى وما ينتهي خلال ٣٠ يومًا وخلال ٣١–٩٠ يومًا."), bi("Write off expired stock in one tap. Prescription (Rx) items ask the cashier to confirm.", "أعدم المخزون المنتهي بضغطة. وأصناف الروشتة (Rx) تطلب من الكاشير التأكيد.")] },
  { id: "products", cat: "store", title: bi("Products & services", "المنتجات والخدمات"), summary: bi("Keep one catalog for invoices, orders and stock.", "احتفظ بكتالوج واحد للفواتير والطلبات والمخزون."), steps: [bi("Add products or services with price and unit.", "أضف المنتجات أو الخدمات بالسعر والوحدة."), bi("Raqimo learns which items sell best from your invoices.", "يتعلم رقيمو أكثر الأصناف مبيعًا من فواتيرك.")] },
  { id: "inventory", cat: "store", title: bi("Inventory & warehouses", "المخزون والمستودعات"), summary: bi("See on-hand, reserved and available stock per location.", "اعرف المخزون الفعلي والمحجوز والمتاح لكل موقع."), steps: [bi("Record purchase receipts, adjustments and transfers.", "سجّل استلام المشتريات والتسويات والتحويلات."), bi("Every movement is kept in the audit ledger.", "كل حركة محفوظة في سجل الحركات.")] },
  { id: "orders", cat: "store", title: bi("Orders & fulfillment", "الطلبات والتجهيز"), summary: bi("Take an order from confirmed to delivered.", "انقل الطلب من التأكيد حتى التسليم."), steps: [bi("Confirming an order reserves its stock.", "تأكيد الطلب يحجز مخزونه."), bi("Pick, pack and dispatch from Fulfillment.", "جهّز وغلّف واشحن من صفحة التجهيز.")] },
  { id: "delivery", cat: "store", title: bi("Deliveries & customer tracking", "التوصيل وتتبع العميل"), summary: bi("Assign couriers and share a tracking page with your customer.", "عيّن المندوبين وشارك صفحة تتبع مع عميلك."), steps: [bi("Assign a courier to a dispatched order.", "عيّن مندوبًا لطلب تم شحنه."), bi("Share the tracking link — the customer sees the order steps without internal costs or notes.", "شارك رابط التتبع — يرى العميل خطوات الطلب دون التكاليف أو الملاحظات الداخلية.")] },
  { id: "invoices", cat: "money", title: bi("Invoices", "الفواتير"), summary: bi("Create, send and track invoices.", "أنشئ الفواتير وأرسلها وتابعها."), steps: [bi("Create an invoice, add items, discount and tax if it applies.", "أنشئ فاتورة وأضف الأصناف والخصم والضريبة إن وُجدت."), bi("Share by link, PDF or WhatsApp — Raqimo shows when it was opened.", "شاركها برابط أو PDF أو واتساب — ويعرض رقيمو متى فُتحت."), bi("Record payments; the status updates to partial or paid.", "سجّل المدفوعات؛ فتتحدث الحالة إلى مدفوعة جزئيًا أو بالكامل.")] },
  { id: "vat", cat: "money", title: bi("VAT per item", "الضريبة لكل صنف"), summary: bi("One default rate for the business, and a different rate where an item needs it.", "نسبة افتراضية للنشاط، ونسبة مختلفة للصنف الذي يحتاجها."), steps: [bi("Set your default VAT in Settings → Business profile.", "اضبط نسبة الضريبة الافتراضية من الإعدادات ← ملف المنشأة."), bi("Give a product its own rate when it differs — for example medicines at 0%.", "حدد للمنتج نسبته الخاصة إن اختلفت — مثل الأدوية بنسبة ٠٪."), bi("Each line is taxed at its own rate at the till and on invoices; a bill with mixed rates shows the VAT total.", "تُحسب ضريبة كل سطر بنسبته على الكاشير وفي الفواتير؛ والفاتورة متعددة النسب تعرض إجمالي الضريبة.")] },
  { id: "receipt-footer", cat: "money", title: bi("Your receipt footer", "سطر أسفل الإيصال"), summary: bi("Add your return policy or a thank-you line to every receipt.", "أضف سياسة الاسترجاع أو كلمة شكر إلى كل إيصال."), steps: [bi("Go to Settings → Business profile → Receipt footer.", "اذهب إلى الإعدادات ← ملف المنشأة ← سطر أسفل الإيصال."), bi("Write up to 300 characters, e.g. “Exchanges within 14 days with this receipt”.", "اكتب حتى ٣٠٠ حرف، مثل «الاستبدال خلال ١٤ يومًا مع الإيصال»."), bi("It prints at the bottom of sale and return receipts.", "يُطبع أسفل إيصالات البيع والمرتجع.")] },
  { id: "expenses", cat: "money", title: bi("Expenses", "المصروفات"), summary: bi("Record spending in seconds, with a photo of the receipt.", "سجّل مصروفاتك في ثوانٍ مع صورة الإيصال."), steps: [bi("Add an expense with category, date and amount.", "أضف مصروفًا بالفئة والتاريخ والمبلغ."), bi("Attach or scan the receipt.", "أرفق الإيصال أو امسحه.")] },
  { id: "reports", cat: "money", title: bi("Reports", "التقارير"), summary: bi("Sales, money received, who owes you and where money goes.", "المبيعات والأموال المحصّلة ومن يدين لك وأين تذهب أموالك."), steps: [bi("Pick a period and compare it with the previous one.", "اختر فترة وقارنها بالسابقة."), bi("Net cash = money received − expenses, in your business currency.", "صافي النقد = الأموال المحصّلة − المصروفات، بعملة نشاطك.")] },
  { id: "ai", cat: "ai", title: bi("Ask Raqimo AI", "اسأل ذكاء رقيمو"), summary: bi("Plain-language answers from your real data.", "إجابات بلغة بسيطة من بياناتك الحقيقية."), steps: [bi("Ask “How much am I waiting to collect?” or “What were my biggest expenses this month?”.", "اسأل «كم المبلغ الذي أنتظر تحصيله؟» أو «ما أكبر مصروفاتي هذا الشهر؟»."), bi("Actions it proposes, like drafting an invoice, wait for your approval.", "الإجراءات التي يقترحها، مثل إعداد فاتورة، تنتظر موافقتك.")] },
  { id: "subscription", cat: "account", title: bi("Your plan & subscription", "خطتك واشتراكك"), summary: bi("Choose Starter, Pro or Business and pay by card through Paymob.", "اختر المبتدئ أو برو أو أعمال وادفع بالبطاقة عبر Paymob."), steps: [bi("Open Subscription & plan from the sidebar or the Plans button.", "افتح «الاشتراك والخطة» من الشريط الجانبي أو زر «الخطط»."), bi("Choose a plan, review it, then pay on Paymob's secure page — Raqimo never sees your card number.", "اختر خطة وراجعها، ثم ادفع على صفحة Paymob الآمنة — لا يرى رقيمو رقم بطاقتك."), bi("When Paymob confirms, your plan switches on and we email your receipt.", "عند تأكيد Paymob تُفعَّل خطتك ونرسل لك الإيصال بالبريد."), bi("The plan renews monthly. Stop the renewal any time from the same page; you keep the plan until the period ends.", "تتجدد الخطة شهريًا. أوقف التجديد متى شئت من نفس الصفحة، وتبقى خطتك حتى نهاية الفترة.")] },
  { id: "language-theme", cat: "account", title: bi("Language & theme", "اللغة والمظهر"), summary: bi("Use Raqimo in Arabic or English, dark or light.", "استخدم رقيمو بالعربية أو الإنجليزية، داكنًا أو فاتحًا."), steps: [bi("Use the language button in the header; the layout switches direction too.", "استخدم زر اللغة في الرأس؛ ويتغير اتجاه الصفحة أيضًا."), bi("Use the sun/moon button to switch theme.", "استخدم زر الشمس/القمر لتبديل المظهر.")] },
  { id: "security", cat: "account", title: bi("Security & deleting your account", "الأمان وحذف الحساب"), summary: bi("How your data is protected and how to delete it.", "كيف تُحمى بياناتك وكيف تحذفها."), steps: [bi("Your business data is isolated and only your team can access it.", "بيانات نشاطك معزولة ولا يصل إليها إلا فريقك."), bi("Delete your account from Settings or the Delete account page.", "احذف حسابك من الإعدادات أو صفحة حذف الحساب.")] },
];

// ── Header (Makkook-style floating glass bar + full-screen menu) ─────────────
export function headerV2(page: PageKey, lang: Lang, logo: string, brand: string, brandAr: string): string {
  const o: Lang = lang === "en" ? "ar" : "en";
  const L = (en: string, ar: string) => (lang === "ar" ? ar : en);
  const h = path("home", lang);
  const docs = path("docs" as PageKey, lang);
  const links: [string, string, string][] = [
    [`${h}#features`, L("Features", "المميزات"), "01"],
    [`${h}#how`, L("How it works", "كيف يعمل"), "02"],
    [`${h}#types`, L("Business types", "أنواع الأنشطة"), "03"],
    ...(site.pricing.published ? ([[`${h}#pricing`, L("Pricing", "الأسعار"), "04"]] as [string, string, string][]) : []),
    [docs, L("Raqimo Docs", "دليل رقيمو"), "05"],
    [path("help", lang), L("Help & FAQ", "المساعدة"), "06"],
    [path("contact", lang), L("Contact", "تواصل معنا"), "07"],
  ];
  return `<a class="skip" href="#main">${esc(t(nav.skipToContent, lang))}</a>
<div class="scroll-progress" aria-hidden="true"><span data-progress></span></div>
<header class="v2-header">
  <div class="v2-bar">
    <a class="brand" href="${h}" aria-label="${esc(brand)}">${logo}<span class="brand-text"><b>${esc(brand)}</b><span class="brand-tag">${L("Your business, clearly.", "أعمالك بوضوح.")}</span></span></a>
    <nav class="v2-nav" aria-label="${L("Primary", "القائمة الرئيسية")}">
      ${links.slice(0, 4).map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}
      <a href="${docs}">${L("Docs", "الدليل")}</a>
    </nav>
    <div class="v2-actions">
      <button class="v2-icon" type="button" data-search-open aria-label="${L("Search Raqimo", "ابحث في رقيمو")}" title="${L("Search (Ctrl K)", "بحث (Ctrl K)")}">${ic("search")}</button>
      <a class="v2-icon v2-hide-md" href="${docs}" aria-label="${L("Raqimo Docs", "دليل رقيمو")}" title="${L("Raqimo Docs", "دليل رقيمو")}">${ic("book")}</a>
      <a class="v2-icon v2-lang v2-hide-xs" href="${path(page, o)}" hreflang="${o}" lang="${o}" aria-label="${L("العربية — Switch to Arabic", "English — التبديل إلى الإنجليزية")}">${ic("globe")}<span>${o === "ar" ? "AR" : "EN"}</span></a>
      <button class="v2-icon v2-hide-xs" type="button" data-theme-toggle aria-label="${L("Switch dark or light theme", "تبديل المظهر الداكن أو الفاتح")}">${ic("sun", "ic ic-sun")}${ic("moon", "ic ic-moon")}</button>
      <a class="btn btn-ghost v2-hide-sm" href="/auth">${esc(t(nav.signIn, lang))}</a>
      <a class="btn btn-grad v2-hide-xs" href="/auth?mode=signup">${esc(t(nav.startFree, lang))}</a>
      <button class="v2-icon v2-burger" type="button" aria-controls="v2-menu" aria-expanded="false" data-menu aria-label="${L("Open menu", "فتح القائمة")}"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>
<div class="v2-menu" id="v2-menu" data-menu-panel hidden>
  <div class="v2-menu-inner">
    <nav aria-label="${L("Menu", "القائمة")}"><ol>${links
      .map(([href, label, n]) => `<li><a href="${href}" data-menu-link><span class="mn">${n}</span><span>${label}</span>${ic("arrow", "ic ic-dir")}</a></li>`)
      .join("")}</ol></nav>
    <div class="v2-menu-side glass">
      <p class="v2-menu-k">${L("Get started", "ابدأ الآن")}</p>
      <a class="btn btn-grad block" href="/auth?mode=signup">${esc(t(nav.startFree, lang))}</a>
      <a class="btn btn-ghost block" href="/auth">${esc(t(nav.signIn, lang))}</a>
      <div class="v2-menu-row">
        <a class="v2-icon v2-lang" href="${path(page, o)}" hreflang="${o}" lang="${o}">${ic("globe")}<span>${o === "ar" ? "العربية" : "English"}</span></a>
        <button class="v2-icon" type="button" data-theme-toggle aria-label="${L("Switch dark or light theme", "تبديل المظهر الداكن أو الفاتح")}">${ic("sun", "ic ic-sun")}${ic("moon", "ic ic-moon")}</button>
      </div>
      <p class="v2-menu-mail"><a href="mailto:${site.supportEmail}">${site.supportEmail}</a></p>
    </div>
  </div>
</div>
<button class="to-top" type="button" data-to-top aria-label="${L("Back to top", "العودة للأعلى")}" hidden>
  <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" class="tt-track"/><circle cx="24" cy="24" r="21" class="tt-bar" data-tt-bar/></svg>
  ${ic("arrow", "ic tt-arrow")}
</button>`;
}

/** Cinematic brand intro ("boot sequence") — plays on every home visit; skippable, Esc, reduced-motion safe. */
export function introV2(lang: Lang): string {
  const ar = lang === "ar";
  const C = 200;
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i * 5 * Math.PI) / 180;
    const r1 = i % 6 ? 150 : 140;
    const r2 = 160;
    const f = (r: number, fn: (x: number) => number) => (C + r * fn(a)).toFixed(1);
    return `<line x1="${f(r1, Math.sin)}" y1="${f(r1, (x) => -Math.cos(x))}" x2="${f(r2, Math.sin)}" y2="${f(r2, (x) => -Math.cos(x))}"/>`;
  }).join("");
  const word = (w: string, d0: number) =>
    Array.from(w)
      .map((ch, i) => (ch === " " ? " " : `<span style="animation-delay:${(d0 + i * 0.05).toFixed(2)}s">${ch}</span>`))
      .join("");
  const t1 = ar ? "أهلاً بك في" : "WELCOME TO";
  const t2 = ar ? "رقيمو" : "RAQIMO";
  const st = ar
    ? ["تجهيز مساحة عملك", "مزامنة الفواتير والعملاء", "تشغيل رقيمو AI"]
    : ["INITIALIZING YOUR WORKSPACE", "SYNCING INVOICES &amp; CUSTOMERS", "WAKING RAQIMO AI"];
  return `<div class="rq-intro${ar ? " ar" : ""}" data-intro role="presentation" aria-hidden="true">
  <div class="rqi-grid"></div><div class="rqi-beam"></div>
  <div class="rqi-orbit o1"></div><div class="rqi-orbit o2"></div>
  <span class="rqi-corner tl"></span><span class="rqi-corner tr"></span><span class="rqi-corner bl"></span><span class="rqi-corner br"></span>
  <p class="rqi-hud tl" dir="ltr">RAQIMO <i>//</i> BUSINESS OS</p>
  <p class="rqi-hud tr" dir="ltr">CAIRO 30.04°N <i>//</i> WORKSPACE CONTROL</p>
  <div class="rqi-core">
    <div class="rqi-dial">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <defs><linearGradient id="rqiG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2680eb"/><stop offset=".55" stop-color="#1fa6c9"/><stop offset="1" stop-color="#10b981"/></linearGradient></defs>
        <g class="rqi-ticks">${ticks}</g>
        <circle class="rqi-ring" cx="200" cy="200" r="128"/>
        <circle class="rqi-arc" cx="200" cy="200" r="104"/>
        <circle class="rqi-ring faint" cx="200" cy="200" r="78"/>
        <path class="rqi-cross" d="M40 200H140M260 200H360M200 40V140M200 260V360"/>
      </svg>
      <img src="/raqimo-mark.webp" alt="" width="96" height="96">
    </div>
    <p class="rqi-kicker" dir="ltr">RAQIMO <i>//</i> BOOT SEQUENCE</p>
    <p class="rqi-title"><span class="w1">${word(t1, 1.2)}</span> <span class="w2">${word(t2, 1.2 + t1.length * 0.05 + 0.1)}</span></p>
    <div class="rqi-bar"><span></span></div>
    <p class="rqi-status">${st.map((x, i) => `<span class="s${i}">${x}</span>`).join("")}</p>
  </div>
  <p class="rqi-hud bc" dir="ltr">SYNC 100% <i>//</i> ALL SYSTEMS NOMINAL</p>
  <button class="rqi-skip" type="button" data-intro-skip tabindex="-1" dir="ltr">SKIP INTRO <kbd>ESC</kbd></button>
</div>`;
}

// ── Home ─────────────────────────────────────────────────────────────────────
/** "See it for real" — product windows built from the app's own UI patterns. */
function glimpsesV2(lang: Lang): string {
  const ar = lang === "ar";
  const T = (en: string, a: string) => (ar ? a : en);
  const win = (title: string, body: string, cls = "") =>
    `<figure class="gl-win reveal ${cls}"><div class="gl-bar"><span></span><span></span><span></span><b>${title}</b></div><div class="gl-body">${body}</div></figure>`;
  const invoice = win(T("Invoice INV-0142", "فاتورة INV-0142"), `
    <div class="gl-row"><span class="gl-k">${T("Customer", "العميل")}</span><b>${T("Nile Studio", "استوديو النيل")}</b></div>
    <div class="gl-kpis"><div><small>${T("Total", "الإجمالي")}</small><b>EGP 12,400</b></div><div><small>${T("Paid", "المدفوع")}</small><b class="ok">EGP 8,000</b></div><div class="warn"><small>${T("Still due", "المتبقي")}</small><b>EGP 4,400</b></div></div>
    <ol class="gl-tl"><li class="done">${T("Sent", "أُرسلت")}<i>09:12</i></li><li class="done">${T("Opened by customer", "فتحها العميل")}<i>09:40</i></li><li class="done">${T("Partly paid", "دُفعت جزئياً")}<i>11:05</i></li><li>${T("Reminder scheduled", "تذكير مجدول")}<i>${T("Thu", "الخميس")}</i></li></ol>`, "gl-a");
  const ai = win("Raqimo AI", `
    <p class="gl-user">${T("How much am I waiting to collect?", "كم لي عند العملاء؟")}</p>
    <div class="gl-bot"><span class="gl-orb"></span><p>${T("<b>EGP 38,900</b> across 6 invoices. Nile Studio owes the most and is 9 days late — want me to prepare a WhatsApp reminder?", "<b>38,900 ج.م</b> على 6 فواتير. استوديو النيل عليه الأكبر ومتأخر 9 أيام — أجهّز تذكير واتساب؟")}</p></div>
    <div class="gl-propose"><b>${T("Reminder ready", "التذكير جاهز")}</b><span>${T("Confirm & send", "تأكيد وإرسال")}</span></div>`, "gl-b");
  const pins = [[22, 38, "ok"], [58, 30, "ok"], [70, 64, "late"], [38, 70, "ok"]]
    .map(([x, y, k]) => `<i class="pin ${k}" style="left:${x}%;top:${y}%"></i>`).join("");
  const map = win(T("Deliveries · live", "التوصيل · مباشر"), `
    <div class="gl-map"><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40 C20 30 30 50 50 36 S80 20 100 28" /><path d="M10 0 C20 20 40 25 45 60" /><path d="M60 0 C62 20 75 35 100 45" /></svg><i class="pin hub" style="left:46%;top:46%"></i>${pins}</div>
    <div class="gl-row"><span class="gl-dot ok"></span>${T("3 on the way · 1 delayed", "3 في الطريق · 1 متأخر")}<span class="gl-chip">${T("Share tracking link", "شارك رابط التتبع")}</span></div>`, "gl-c");
  const cols = [
    [T("New", "جديد"), [T("Website redesign", "إعادة تصميم موقع"), T("Wedding shoot", "تصوير زفاف")]],
    [T("Proposal", "عرض"), [T("Monthly hosting", "استضافة شهرية")]],
    [T("Won", "مكسب"), [T("Brand kit", "هوية بصرية")]],
  ] as [string, string[]][];
  const deals = win(T("Deals pipeline", "مسار الصفقات"), `<div class="gl-cols">${cols
    .map(([h, cards]) => `<div><small>${h}</small>${cards.map((c) => `<p>${c}</p>`).join("")}</div>`).join("")}</div>`, "gl-d");
  return `<section class="section v2-sec gl-sec" aria-labelledby="gl-title">
  <div class="wrap"><div class="v2-head reveal"><h2 id="gl-title" class="v2-title">${T("See it working", "شاهده وهو يعمل")}</h2><p class="v2-sub">${T("The same screens you get on day one — on web and mobile.", "نفس الشاشات التي تحصل عليها من أول يوم — على الويب والموبايل.")}</p></div>
  <div class="gl-grid">${invoice}${ai}${map}${deals}</div></div>
</section>`;
}

/**
 * Hero film: plays muted while on screen (browsers block sound until a tap);
 * "Watch with sound" restarts it from the first line. Never auto-plays for
 * people who prefer reduced motion. Without JS the native controls stay.
 */
function filmScript(lang: Lang): string {
  const F = v2.film;
  const S = {
    ar: lang === "ar",
    on: t(F.sound, lang), off: t(F.mute, lang), play: t(F.play, lang), pause: t(F.pause, lang),
    iOn: ic("volume"), iOff: ic("mute"), iPlay: ic("play"), iPause: ic("pause"),
  };
  return `(function(){var S=${JSON.stringify(S).replace(/</g, "\\u003c")},r=document.querySelector("[data-film]");if(!r)return;
var v=r.querySelector("video"),q=function(n){return r.querySelector("[data-film-"+n+"]")},snd=q("sound"),pl=q("play"),cc=q("cc"),held=false,heard=false;
v.controls=false;v.muted=true;q("bar").hidden=false;
function go(){var p=v.play();if(p&&p.catch)p.catch(function(){paint()})}
function paint(){pl.innerHTML=v.paused?S.iPlay:S.iPause;pl.setAttribute("aria-label",v.paused?S.play:S.pause);snd.innerHTML=(v.muted?S.iOn:S.iOff)+"<span>"+(v.muted?S.on:S.off)+"</span>"}
function cap(on){for(var i=0;i<v.textTracks.length;i++){var k=v.textTracks[i];k.mode=on&&k.language===(S.ar?"ar":"en")?"showing":"disabled"}cc.setAttribute("aria-pressed",String(on))}
function toggle(){if(v.paused){held=false;go()}else{held=true;v.pause()}}
snd.addEventListener("click",function(){if(v.muted){v.muted=false;if(!heard){heard=true;v.currentTime=0}held=false;go()}else v.muted=true;paint()});
pl.addEventListener("click",toggle);v.addEventListener("click",toggle);
cc.addEventListener("click",function(){cap(cc.getAttribute("aria-pressed")!=="true")});
["play","pause","volumechange"].forEach(function(e){v.addEventListener(e,paint)});
cap(S.ar);paint();var net=navigator.connection||{};held=matchMedia("(prefers-reduced-motion: reduce)").matches||net.saveData===true||/2g|3g/.test(net.effectiveType||"");
if("IntersectionObserver" in window)new IntersectionObserver(function(e){if(e[e.length-1].isIntersecting){if(!held&&v.paused)go()}else if(!v.paused){v.pause()}},{threshold:.35}).observe(r);})();`;
}

export function homeV2(lang: Lang, pricingHtml: string, faqHtml: string): string {
  const c = v2;
  const L = (b: Bi) => esc(t(b, lang));
  const chip = ([i, label]: [string, Bi]) => `<li class="mq-chip">${ic(i)}<span>${L(label)}</span></li>`;
  const row = c.marquee.map(chip).join("");
  const steps = c.how
    .map(
      (s, i) => `<li class="step reveal"><span class="step-dot" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
      <div class="glass step-card"><p class="step-k">${lang === "ar" ? "الخطوة" : "Step"} ${String(i + 1).padStart(2, "0")}</p><h3>${L(s.t)}</h3><p>${L(s.d)}</p></div></li>`
    )
    .join("");
  const mods = c.modules
    .map(
      (m, i) => `<article class="glass mod reveal${i < 2 ? " mod-wide" : ""}"><span class="mod-ic">${ic(m.i)}</span><h3>${L(m.t)}</h3><p>${L(m.d)}</p></article>`
    )
    .join("");
  const types = c.types.map(([i, l]) => `<li class="glass type reveal">${ic(i)}<span>${L(l)}</span></li>`).join("");
  const plats = c.platforms
    .map(([i, tt, d]) => `<article class="glass plat reveal"><span class="mod-ic">${ic(i)}</span><h3>${L(tt)}</h3><p>${L(d)}</p></article>`)
    .join("");
  const ai = liveHome.aiExamples.map((e) => `<li class="glass ai-q">${ic("sparkles")}<span>${L(e)}</span></li>`).join("");

  return `<section class="v2-hero" aria-labelledby="hero-title">
  <div class="orb orb-a" aria-hidden="true"></div><span class="shooting" aria-hidden="true"></span><span class="shooting s2" aria-hidden="true"></span><div class="orb orb-b" aria-hidden="true"></div><div class="grid-bg" aria-hidden="true"></div>
  <div class="wrap v2-hero-inner">
    <p class="eyebrow-pill"><span class="pulse" aria-hidden="true"></span>${L(c.eyebrow)}</p>
    <h1 id="hero-title" class="v2-title">${L(c.h1a)} <span class="grad">${L(c.h1b)}</span></h1>
    <p class="v2-lead">${L(c.sub)}</p>
    <div class="hero-cta">
      <a class="btn btn-grad btn-lg" href="/auth?mode=signup">${L(c.ctaPrimary)}${ic("arrow", "ic ic-dir")}</a>
      <a class="btn btn-ghost btn-lg" href="#how">${L(c.ctaSecondary)}</a>
    </div>
    <p class="counter" data-counter hidden><b data-count>0</b>+ <span>${L(c.counter)}</span></p>
    <div class="stage film-stage">
      <div class="stage-frame glass film" data-film>
        <video class="film-video" poster="/media/raqimo-film-poster.webp" width="1920" height="1080" muted loop playsinline controls preload="none" aria-label="${esc(t(liveHome.heroAlt, lang))}">
          <source src="/media/raqimo-film-720.mp4" type="video/mp4" media="(max-width: 720px)">
          <source src="/media/raqimo-film.mp4" type="video/mp4">
          <track kind="captions" srclang="en" label="English" src="/media/raqimo-film.en.vtt">
          <track kind="subtitles" srclang="ar" label="العربية" src="/media/raqimo-film.ar.vtt">
        </video>
        <div class="film-bar" data-film-bar hidden>
          <button type="button" class="film-btn film-sound" data-film-sound>${ic("volume")}<span>${L(c.film.sound)}</span></button>
          <span class="film-gap"></span>
          <button type="button" class="film-btn film-ic" data-film-cc aria-pressed="false" aria-label="${L(c.film.captions)}">CC</button>
          <button type="button" class="film-btn film-ic" data-film-play aria-label="${L(c.film.pause)}">${ic("pause")}</button>
        </div>
      </div>
    </div>
  </div>
  <script>${filmScript(lang)}</script>
</section>

<section class="mq-section" aria-label="${L(c.marqueeTitle)}">
  <p class="mq-title">${L(c.marqueeTitle)}</p>
  <div class="mq" dir="ltr"><ul class="mq-track">${row}</ul><ul class="mq-track" aria-hidden="true">${row}</ul></div>
</section>

<section id="how" class="section v2-sec" aria-labelledby="how-title">
  <div class="wrap">
    <h2 id="how-title" class="v2-h2">${L(c.howTitle)}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    <p class="sec-sub">${L(c.howSub)}</p>
    <ol class="timeline">${steps}</ol>
  </div>
</section>

${glimpsesV2(lang)}
<section id="features" class="section v2-sec" aria-labelledby="mods-title">
  <div class="wrap">
    <h2 id="mods-title" class="v2-h2">${L(c.modulesTitle)}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    <p class="sec-sub">${L(c.modulesSub)}</p>
    <div class="bento">${mods}</div>
  </div>
</section>

<section id="types" class="section v2-sec" aria-labelledby="types-title">
  <div class="wrap">
    <h2 id="types-title" class="v2-h2">${L(c.typesTitle)}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    <p class="sec-sub">${L(c.typesSub)}</p>
    <ul class="types">${types}</ul>
  </div>
</section>

<section class="section v2-sec" aria-labelledby="ai-title">
  <div class="wrap">
    <h2 id="ai-title" class="v2-h2">${L(liveHome.aiTitle)}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    <p class="sec-sub">${L(liveHome.aiSub)}</p>
    <ul class="ai-qs">${ai}</ul>
    <p class="fine">${L(liveHome.aiDisclaimer)}</p>
  </div>
</section>

<section class="section v2-sec" aria-labelledby="plat-title">
  <div class="wrap">
    <h2 id="plat-title" class="v2-h2">${L(c.platformsTitle)}</h2>
    <span class="v2-rule" aria-hidden="true"></span>
    <p class="sec-sub">${L(c.platformsSub)}</p>
    <div class="plats">${plats}</div>
  </div>
</section>

${pricingHtml}
${faqHtml}

<section class="section v2-final">
  <div class="wrap glass final-card">
    <h2 class="v2-h2">${L(liveHome.finalTitle)}</h2>
    <p class="sec-sub">${L(liveHome.finalSub)}</p>
    <div class="hero-cta center">
      <a class="btn btn-grad btn-lg" href="/auth?mode=signup">${L(liveHome.createAccount)}</a>
      <a class="btn btn-ghost btn-lg" href="/auth">${esc(t(nav.signIn, lang))}</a>
    </div>
  </div>
</section>`;
}

// ── Docs page ────────────────────────────────────────────────────────────────
export const docsMeta = {
  title: bi("Raqimo Docs — guides for every feature", "دليل رقيمو — شرح لكل ميزة"),
  desc: bi(
    "Step-by-step guides for Raqimo: getting started, leads and deals, the social inbox, tasks, team, products, orders, deliveries, invoices, reports and Raqimo AI.",
    "أدلة خطوة بخطوة لرقيمو: البداية، العملاء المحتملون والصفقات، صندوق الرسائل، المهام، الفريق، المنتجات، الطلبات، التوصيل، الفواتير، التقارير وذكاء رقيمو."
  ),
  h1: bi("Raqimo Docs", "دليل رقيمو"),
  sub: bi("Everything you need to run your business on Raqimo.", "كل ما تحتاجه لإدارة نشاطك على رقيمو."),
};

export function docsV2(lang: Lang): string {
  const L = (b: Bi) => esc(t(b, lang));
  const toc = DOC_CATS.map(
    ([k, label]) => `<li><p class="toc-h">${L(label)}</p><ul>${DOCS.filter((d) => d.cat === k)
      .map((d) => `<li><a href="#${d.id}">${L(d.title)}</a></li>`)
      .join("")}</ul></li>`
  ).join("");
  const body = DOC_CATS.map(
    ([k, label]) => `<section class="doc-cat" aria-labelledby="cat-${k}"><h2 id="cat-${k}">${L(label)}</h2>${DOCS.filter((d) => d.cat === k)
      .map(
        (d) => `<article id="${d.id}" class="glass doc"><h3>${L(d.title)}</h3><p class="doc-sum">${L(d.summary)}</p><ol>${d.steps
          .map((s) => `<li>${L(s)}</li>`)
          .join("")}</ol></article>`
      )
      .join("")}</section>`
  ).join("");
  return `<section class="v2-docs-hero"><div class="wrap"><p class="eyebrow-pill">${ic("book")}${L(docsMeta.h1)}</p><h1 class="v2-title sm">${L(docsMeta.sub)}</h1>
  <button class="btn btn-ghost docs-search" type="button" data-search-open>${ic("search")}<span>${lang === "ar" ? "ابحث في الدليل…" : "Search the docs…"}</span><kbd>Ctrl K</kbd></button></div></section>
<section class="section"><div class="wrap docs-layout"><nav class="docs-toc" aria-label="${lang === "ar" ? "محتويات الدليل" : "Docs contents"}"><ul>${toc}</ul></nav><div class="docs-body">${body}</div></div></section>`;
}

// ── Search ───────────────────────────────────────────────────────────────────
export function searchIndex(lang: Lang): { t: string; d: string; h: string; k: string }[] {
  const h = path("home", lang);
  const docs = path("docs" as PageKey, lang);
  const kind = (en: string, ar: string) => (lang === "ar" ? ar : en);
  return [
    ...v2.modules.map((m) => ({ t: t(m.t, lang), d: t(m.d, lang), h: `${h}#features`, k: kind("Feature", "ميزة") })),
    ...v2.how.map((s) => ({ t: t(s.t, lang), d: t(s.d, lang), h: `${h}#how`, k: kind("How it works", "كيف يعمل") })),
    ...v2.types.map(([, l]) => ({ t: t(l, lang), d: t(v2.typesSub, lang), h: `${h}#types`, k: kind("Business type", "نوع النشاط") })),
    ...DOCS.map((d) => ({ t: t(d.title, lang), d: t(d.summary, lang), h: `${docs}#${d.id}`, k: kind("Docs", "الدليل") })),
    ...faq.map((q, i) => ({ t: t(q.q, lang), d: t(q.a, lang), h: `${path("help", lang)}#q${i}`, k: kind("FAQ", "سؤال شائع") })),
    { t: kind("Pricing", "الأسعار"), d: t(liveHome.pricingSub, lang), h: `${h}#pricing`, k: kind("Page", "صفحة") },
    { t: kind("Contact us", "تواصل معنا"), d: site.supportEmail, h: path("contact", lang), k: kind("Page", "صفحة") },
    { t: kind("Privacy Policy", "سياسة الخصوصية"), d: "", h: path("privacy", lang), k: kind("Page", "صفحة") },
    { t: kind("Delete account", "حذف الحساب"), d: "", h: path("deleteAccount", lang), k: kind("Page", "صفحة") },
  ];
}

export function searchDialog(lang: Lang): string {
  const ar = lang === "ar";
  const data = JSON.stringify(searchIndex(lang)).replace(/</g, "\\u003c");
  return `<dialog class="v2-search glass" aria-label="${ar ? "البحث في رقيمو" : "Search Raqimo"}" data-search>
  <form method="dialog" class="v2-search-bar">${ic("search")}<label class="sr-only" for="rq-q">${ar ? "ابحث" : "Search"}</label>
    <input id="rq-q" type="search" autocomplete="off" placeholder="${ar ? "ابحث عن ميزة أو سؤال أو دليل…" : "Search features, questions and docs…"}" data-search-input>
    <button class="v2-icon" value="close" aria-label="${ar ? "إغلاق" : "Close"}">${ic("x")}</button></form>
  <ul class="v2-results" role="listbox" data-search-results></ul>
  <p class="v2-search-empty" data-search-empty hidden>${ar ? "لا توجد نتائج." : "No results."}</p>
</dialog>
<script type="application/json" id="rq-search-data">${data}</script>`;
}

/** Inline behaviour shared by every marketing page. */
export const SITE_SCRIPT = `<script>(function(){var d=document,de=d.documentElement;
try{d.querySelectorAll("[data-theme-toggle]").forEach(function(b){b.addEventListener("click",function(){var cur=de.getAttribute("data-theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var n=cur==="light"?"dark":"light";de.setAttribute("data-theme",n);try{localStorage.setItem("raqimo_theme",n);}catch(e){}});});}catch(e){}
try{var mb=d.querySelector("[data-menu]"),mp=d.querySelector("[data-menu-panel]");if(mb&&mp){var setM=function(o){mp.hidden=!o;de.classList.toggle("menu-open",o);mb.setAttribute("aria-expanded",o?"true":"false");if(o){var f=mp.querySelector("a");f&&f.focus();}};mb.addEventListener("click",function(){setM(mp.hidden);});mp.querySelectorAll("[data-menu-link]").forEach(function(a){a.addEventListener("click",function(){setM(false);});});addEventListener("keydown",function(e){if(e.key==="Escape"&&!mp.hidden){setM(false);mb.focus();}});}}catch(e){}
try{var pb=d.querySelector("[data-progress]"),tt=d.querySelector("[data-to-top]"),tb=d.querySelector("[data-tt-bar]"),C=2*Math.PI*21,tk=false;if(tb)tb.style.strokeDasharray=C;var upd=function(){tk=false;var h=de.scrollHeight-innerHeight,p=h>0?Math.min(1,scrollY/h):0;if(pb)pb.style.transform="scaleX("+p+")";if(tb)tb.style.strokeDashoffset=C*(1-p);if(tt)tt.hidden=scrollY<500;};addEventListener("scroll",function(){if(!tk){tk=true;requestAnimationFrame(upd);}},{passive:true});upd();if(tt)tt.addEventListener("click",function(){scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});});}catch(e){}
try{var it=d.querySelector("[data-intro]");if(it){var done=function(){if(!it.parentNode)return;it.classList.add("out");setTimeout(function(){it.remove();de.classList.remove("intro-on");},500);};if(matchMedia("(prefers-reduced-motion: reduce)").matches){it.remove();}else{de.classList.add("intro-on");var sk=it.querySelector("[data-intro-skip]");sk&&sk.addEventListener("click",done);it.addEventListener("click",done);addEventListener("keydown",function k(){done();removeEventListener("keydown",k);});setTimeout(done,4400);}}}catch(e){}
try{var hd=d.querySelector(".v2-header");if(hd){var on=function(){hd.classList.toggle("scrolled",scrollY>8);};on();addEventListener("scroll",on,{passive:true});}}catch(e){}
try{var els=d.querySelectorAll(".reveal");if(de.classList.contains("js-reveal")&&"IntersectionObserver" in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});},{rootMargin:"0px 0px -8% 0px",threshold:.05});els.forEach(function(el){io.observe(el);});}else{els.forEach(function(el){el.classList.add("in");});}}catch(e){}
try{var plans=d.querySelectorAll(".plan");plans.forEach(function(p){p.addEventListener("click",function(e){if(e.target.closest("a"))return;plans.forEach(function(x){x.classList.remove("selected");});p.classList.add("selected");});});}catch(e){}
try{var dlg=d.querySelector("[data-search]"),inp=d.querySelector("[data-search-input]"),res=d.querySelector("[data-search-results]"),emp=d.querySelector("[data-search-empty]"),src=d.getElementById("rq-search-data");if(dlg&&src){var idx=JSON.parse(src.textContent||"[]");var norm=function(s){return(s||"").toLowerCase().replace(/[\\u064B-\\u0652]/g,"");};var draw=function(q){q=norm(q.trim());var out=(q?idx.filter(function(x){return norm(x.t+" "+x.d+" "+x.k).indexOf(q)>-1;}):idx.slice(0,8)).slice(0,12);res.innerHTML="";out.forEach(function(x){var li=d.createElement("li"),a=d.createElement("a");a.href=x.h;a.className="v2-res";var k=d.createElement("span");k.className="v2-res-k";k.textContent=x.k;var tt=d.createElement("b");tt.textContent=x.t;var dd=d.createElement("span");dd.className="v2-res-d";dd.textContent=x.d;a.appendChild(k);a.appendChild(tt);a.appendChild(dd);a.addEventListener("click",function(){dlg.close();});li.appendChild(a);res.appendChild(li);});emp.hidden=out.length>0;};var open=function(){if(!dlg.open){dlg.showModal();inp.value="";draw("");setTimeout(function(){inp.focus();},10);}};d.querySelectorAll("[data-search-open]").forEach(function(b){b.addEventListener("click",open);});inp.addEventListener("input",function(){draw(inp.value);});addEventListener("keydown",function(e){var tag=(e.target&&e.target.tagName)||"";if((e.key==="k"&&(e.metaKey||e.ctrlKey))||(e.key==="/"&&tag!=="INPUT"&&tag!=="TEXTAREA")){e.preventDefault();open();}});dlg.addEventListener("click",function(e){if(e.target===dlg)dlg.close();});}}catch(e){}
try{var c=d.querySelector("[data-counter]");if(c&&window.fetch){fetch("/api/public/stats",{headers:{accept:"application/json"}}).then(function(r){return r.ok?r.json():null;}).then(function(j){var n=j&&(j.clients||j.businesses);if(!n||n<1)return;var el=c.querySelector("[data-count]");c.hidden=false;var fmt=new Intl.NumberFormat(de.lang==="ar"?"ar-EG":"en-US");if(matchMedia("(prefers-reduced-motion: reduce)").matches){el.textContent=fmt.format(n);return;}var s=performance.now(),D=1400;var step=function(t){var p=Math.min(1,(t-s)/D),v=Math.round(n*(1-Math.pow(1-p,3)));el.textContent=fmt.format(v);if(p<1)requestAnimationFrame(step);};requestAnimationFrame(step);}).catch(function(){});}}catch(e){}
})();</script>`;
