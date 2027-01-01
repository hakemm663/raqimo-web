/**
 * Raqimo marketing + trust-page copy (EN + AR). Single source for all page text.
 * Every sentence maps to a shipped, user-reachable capability
 * (see docs/landing/FEATURE_TRUTH_TABLE.md). Arabic is written natively, not
 * machine-translated. Facts (brand, support, pricing…) come from site.config.
 */
import { site } from "../site.config";

export type Lang = "en" | "ar";
export interface Bi {
  en: string;
  ar: string;
}
const bi = (en: string, ar: string): Bi => ({ en, ar });

export const LANGS: Lang[] = ["en", "ar"];

/** Page keys → clean URL slug (under /en and /ar). "" = index. */
export const PAGES = {
  home: "",
  about: "about",
  contact: "contact",
  help: "help",
  docs: "docs",
  connect: "connect",
  privacy: "privacy",
  terms: "terms",
  refunds: "refunds",
  security: "security",
  deleteAccount: "delete-account",
} as const;
export type PageKey = keyof typeof PAGES;

export const nav = {
  features: bi("Features", "المميزات"),
  pricing: bi("Pricing", "الأسعار"),
  help: bi("Help", "المساعدة"),
  signIn: bi("Sign in", "تسجيل الدخول"),
  startFree: bi("Start free", "ابدأ مجانًا"),
  switchLang: bi("العربية", "English"),
  skipToContent: bi("Skip to content", "تخطَّ إلى المحتوى"),
};

export const footer = {
  tagline: bi(site.taglineEn, site.taglineAr),
  product: bi("Product", "المنتج"),
  company: bi("Company", "الشركة"),
  legal: bi("Legal", "قانوني"),
  contact: bi("Contact", "تواصل"),
  webAppLogin: bi("Web app login", "الدخول إلى لوحة التحكم"),
  rights: bi("All rights reserved.", "جميع الحقوق محفوظة."),
  notFinancial: bi(
    "Raqimo is a record-keeping and insights tool. It does not provide financial, legal, or tax advice, and it does not hold or move money.",
    "رقيمو أداة لحفظ السجلات وفهم أرقامك. لا يقدّم استشارات مالية أو قانونية أو ضريبية، ولا يحتفظ بالأموال أو يحوّلها."
  ),
};

export const links = {
  about: bi("About", "من نحن"),
  contact: bi("Contact", "تواصل معنا"),
  security: bi("Security", "الأمان"),
  privacy: bi("Privacy Policy", "سياسة الخصوصية"),
  terms: bi("Terms of Service", "شروط الخدمة"),
  refunds: bi("Refunds & Cancellation", "الاسترداد والإلغاء"),
  deleteAccount: bi("Delete account", "حذف الحساب"),
  help: bi("Help & FAQ", "المساعدة والأسئلة"),
  features: bi("Features", "المميزات"),
  pricing: bi("Pricing", "الأسعار"),
};

export const home = {
  metaTitle: bi(
    "Raqimo — Invoices, expenses & clear business insights",
    "رقيمو — فواتير ومصروفات ونظرة واضحة على أعمالك"
  ),
  metaDescription: bi(
    "Raqimo helps business owners and freelancers send invoices, record expenses, see who owes them, and understand their numbers in plain language — in Arabic and English, on web and mobile.",
    "رقيمو يساعد أصحاب الأعمال والمستقلين على إرسال الفواتير وتسجيل المصروفات ومعرفة من يدين لهم وفهم أرقامهم بلغة بسيطة — بالعربية والإنجليزية، على الويب والموبايل."
  ),
  eyebrow: bi(
    "On your phone and on your desk — your business in one place",
    "على هاتفك وعلى مكتبك — أعمالك في مكان واحد"
  ),
  h1a: bi("Send invoices, get paid,", "أرسل فواتيرك، حصّل مستحقاتك،"),
  h1b: bi("know your numbers.", "واعرف أرقامك."),
  sub: bi(
    "The simple money app for freelancers, photographers, shops, and small businesses — invoices, expenses, and clear insights, in Arabic and English, on web and mobile.",
    "التطبيق الأبسط لإدارة أموالك — للمستقلين والمصوّرين وأصحاب المحلات والأعمال الصغيرة: فواتير ومصروفات ورؤية واضحة، بالعربية والإنجليزية، على الويب والموبايل."
  ),
  ctaPrimary: bi("Start free", "ابدأ مجانًا"),
  ctaSecondary: bi("See how it works", "شاهد كيف يعمل"),
  heroAlt: bi(
    "Film: how Raqimo brings chats, sales, stock and invoices into one place",
    "فيلم: كيف يجمع رقيمو الرسائل والمبيعات والمخزون والفواتير في مكان واحد"
  ),
  pillars: [
    bi("Web dashboard", "لوحة تحكم على الويب"),
    bi("Mobile app", "تطبيق موبايل"),
    bi("AI business assistant", "مساعد أعمال ذكي"),
  ],

  capabilitiesTitle: bi("What you can do today", "ما يمكنك فعله اليوم"),
  capabilitiesSub: bi(
    "Plain tools for the everyday parts of running a business.",
    "أدوات بسيطة لمهام إدارة أعمالك اليومية."
  ),
  capabilities: [
    {
      icon: "receipt",
      t: bi("Send invoices", "أرسل الفواتير"),
      d: bi(
        "Create an invoice in a minute, download it as a PDF, and share a link so your customer can view it online.",
        "أنشئ فاتورة في دقيقة، ونزّلها كملف PDF، وشارك رابطًا ليطّلع عليها عميلك أونلاين."
      ),
    },
    {
      icon: "wallet",
      t: bi("Record expenses", "سجّل المصروفات"),
      d: bi(
        "Log what you spend, sort it by category, and attach a photo of the receipt — stored privately.",
        "سجّل مصروفاتك وصنّفها حسب النوع، وأرفق صورة الإيصال — محفوظة بشكل خاص."
      ),
    },
    {
      icon: "users",
      t: bi("See who owes you", "اعرف من يدين لك"),
      d: bi(
        "Keep your customers and their balances in one place, and see what's due and what's overdue.",
        "احتفظ بعملائك وأرصدتهم في مكان واحد، واعرف المستحق والمتأخر."
      ),
    },
    {
      icon: "sparkles",
      t: bi("Just say “create an invoice”", "قُل فقط: «اعمل فاتورة»"),
      d: bi(
        "Talk or type to the assistant — it drafts invoices and expenses for you to approve, and answers questions about your money in plain words.",
        "تحدّث أو اكتب للمساعد — يجهّز لك الفواتير والمصروفات لتوافق عليها، ويجيب عن أسئلتك حول أموالك بلغة بسيطة."
      ),
    },
    {
      icon: "bell",
      t: bi("Nudge for payment", "ذكّر بالدفع"),
      d: bi(
        "Open WhatsApp with a polite, ready-written reminder and your payment details — you press send.",
        "افتح واتساب برسالة تذكير مهذبة جاهزة مع بيانات الدفع — وأنت من يضغط إرسال."
      ),
    },
    {
      icon: "globe",
      t: bi("Web + mobile, in sync", "الويب والموبايل، متزامنان"),
      d: bi(
        "Use the same account on web and mobile, in Arabic or English, in light or dark mode.",
        "استخدم نفس الحساب على الويب والموبايل، بالعربية أو الإنجليزية، في الوضع الفاتح أو الداكن."
      ),
    },
  ],

  howTitle: bi("How it works", "كيف يعمل"),
  howSteps: [
    bi("Sign up", "أنشئ حسابك"),
    bi("Add a customer", "أضف عميلًا"),
    bi("Send an invoice", "أرسل فاتورة"),
    bi("Get paid", "احصل على مستحقاتك"),
  ],

  aiTitle: bi("An assistant that knows your numbers", "مساعد يعرف أرقامك"),
  aiSub: bi(
    "Ask in plain words and get answers based on the data in your account.",
    "اسأل بلغة بسيطة واحصل على إجابات مبنية على بيانات حسابك."
  ),
  aiExamples: [
    bi("Who owes me money?", "مين لسه عليه فلوس ليا؟"),
    bi("How much did I make this month?", "كسبت كام الشهر ده؟"),
    bi("What should I focus on?", "أركّز على إيه؟"),
  ],
  aiDisclaimer: bi(
    "The assistant's answers are based on the data you enter and are not professional financial or accounting advice.",
    "إجابات المساعد مبنية على البيانات التي تُدخلها، وليست استشارة مالية أو محاسبية احترافية."
  ),

  platformsTitle: bi("Everywhere you work", "أينما تعمل"),
  platformsSub: bi(
    "Same account, always in sync between web and mobile.",
    "نفس الحساب، متزامن دائمًا بين الويب والموبايل."
  ),

  pricingTitle: bi("Simple, honest pricing", "أسعار بسيطة وواضحة"),
  pricingSub: bi(
    "One plan per business, on the web and in the mobile app. Your business, clearly.",
    "خطة واحدة لكل نشاط، على الويب وفي تطبيق الموبايل. نشاطك، بوضوح."
  ),
  pricingBillingNote: bi(
    `Every new business gets all of Raqimo free for ${site.pricing.trialDays} days — no card needed. Pick a plan when the trial ends and pay by card on Paymob's secure page — your receipt arrives by email.`,
    `كل نشاط جديد يحصل على كل مميزات رقيمو مجانًا لمدة ${site.pricing.trialDays} أيام — بدون بطاقة. اختر خطتك عند انتهاء التجربة وادفع بالبطاقة على صفحة Paymob الآمنة — ويصلك الإيصال بالبريد.`
  ),
  plans: [
    {
      id: "starter",
      name: bi("Starter", "المبتدئ"),
      price: bi(`${site.pricing.starterMonthly.toLocaleString("en-US")} ${site.pricing.currency}`, `${site.pricing.starterMonthly.toLocaleString("en-US")} ${site.pricing.currency}`),
      per: bi("/ month", "/ شهريًا"),
      blurb: bi("For getting the books in order.", "لتنظيم الحسابات من البداية."),
      features: [
        bi(`${site.pricing.starterInvoiceLimit} invoices / month`, `${site.pricing.starterInvoiceLimit} فاتورة / شهريًا`),
        bi("Up to 3 team members", "حتى 3 أعضاء في الفريق"),
        bi("Invoices, expenses, customers & products", "الفواتير والمصروفات والعملاء والمنتجات"),
        bi("Core reports", "التقارير الأساسية"),
        bi("30 Raqimo AI questions a day", "٣٠ سؤالًا يوميًا لرقيمو الذكي"),
      ],
    },
    {
      id: "pro",
      name: bi("Pro", "برو"),
      price: bi(`${site.pricing.proMonthly.toLocaleString("en-US")} ${site.pricing.currency}`, `${site.pricing.proMonthly.toLocaleString("en-US")} ${site.pricing.currency}`),
      per: bi("/ month", "/ شهريًا"),
      blurb: bi("Everything most businesses need.", "كل ما تحتاجه معظم الأعمال."),
      popular: true,
      features: [
        bi("Unlimited invoices", "فواتير غير محدودة"),
        bi("Up to 20 team members", "حتى 20 عضوًا في الفريق"),
        bi("Cashier screen, orders & stock", "شاشة الكاشير والطلبات والمخزون"),
        bi("CRM, proposals, projects & deliveries", "CRM والعروض والمشاريع والتوصيل"),
        bi("Attendance & leave", "الحضور والإجازات"),
        bi("300 Raqimo AI questions a day", "٣٠٠ سؤال يوميًا لرقيمو الذكي"),
      ],
    },
    {
      id: "business",
      name: bi("Business", "أعمال"),
      price: bi(`${site.pricing.businessMonthly.toLocaleString("en-US")} ${site.pricing.currency}`, `${site.pricing.businessMonthly.toLocaleString("en-US")} ${site.pricing.currency}`),
      per: bi("/ month", "/ شهريًا"),
      blurb: bi("For growing teams.", "للفِرق المتنامية."),
      features: [
        bi("Everything in Pro", "كل مميزات برو"),
        bi("Raqimo AI accountant & insights", "محاسب رقيمو الذكي والرؤى"),
        bi("Social inbox & marketing", "صندوق الرسائل الاجتماعي والتسويق"),
        bi("Unlimited team members", "أعضاء فريق بلا حدود"),
        bi("1,000 Raqimo AI questions a day", "١٬٠٠٠ سؤال يوميًا لرقيمو الذكي"),
      ],
    },
  ],

  finalTitle: bi("Ready to get started?", "جاهز للبدء؟"),
  finalSub: bi(
    "Create your business account in minutes — email or Google. No card required.",
    "أنشئ حساب أعمالك في دقائق — بالبريد الإلكتروني أو Google. لا حاجة لبطاقة."
  ),
  createAccount: bi("Create account", "إنشاء حساب"),
};

export const faq: { q: Bi; a: Bi }[] = [
  {
    q: bi("Who makes Raqimo?", "من يقف وراء رقيمو؟"),
    a: bi(
      `Raqimo is built and operated by ${site.legalEntityName}. You can reach us any time at ${site.supportEmail}.`,
      `رقيمو مبنيّ ومُدار بواسطة ${site.legalEntityNameAr}. يمكنك التواصل معنا في أي وقت على ${site.supportEmail}.`
    ),
  },
  {
    q: bi("Where is my data stored and who can see it?", "أين تُخزَّن بياناتي ومن يمكنه رؤيتها؟"),
    a: bi(
      `Your data is stored securely with our hosting provider in the ${site.dataHostingRegion}. Only you and the people you invite to your business can see it. We never sell your data.`,
      `تُخزَّن بياناتك بأمان لدى مزوّد الاستضافة في ${site.dataHostingRegionAr}. لا يراها إلا أنت ومن تدعوهم إلى نشاطك. ولا نبيع بياناتك أبدًا.`
    ),
  },
  {
    q: bi("Does Raqimo hold or move my money?", "هل يحتفظ رقيمو بأموالي أو يحوّلها؟"),
    a: bi(
      "No. Raqimo records your invoices and expenses and helps you request payment. When a customer pays, they use their own payment method — Raqimo never holds or transfers funds.",
      "لا. رقيمو يسجّل فواتيرك ومصروفاتك ويساعدك في طلب الدفع. وعندما يدفع العميل، يستخدم وسيلة الدفع الخاصة به — ورقيمو لا يحتفظ بالأموال ولا يحوّلها."
    ),
  },
  {
    q: bi("Can I export my data or delete my account?", "هل يمكنني تصدير بياناتي أو حذف حسابي؟"),
    a: bi(
      "Yes. You can export your invoices and expenses to a spreadsheet (CSV) at any time, and you can delete your account and its data from the app or via our delete-account page.",
      "نعم. يمكنك تصدير فواتيرك ومصروفاتك إلى ملف (CSV) في أي وقت، ويمكنك حذف حسابك وبياناته من داخل التطبيق أو عبر صفحة حذف الحساب."
    ),
  },
  {
    q: bi("Can I try it for free?", "هل يمكنني التجربة مجانًا؟"),
    a: bi(
      `Yes — every new business gets every Raqimo feature free for ${site.pricing.trialDays} days, no card required. We email you a countdown, and when the trial ends you choose Starter, Pro or Business and pay by card. Your data stays in your account.`,
      `نعم — كل نشاط جديد يحصل على كل مميزات رقيمو مجانًا لمدة ${site.pricing.trialDays} أيام بدون بطاقة. نرسل لك تذكيرًا بالأيام المتبقية، وعند انتهاء التجربة تختار المبتدئ أو برو أو أعمال وتدفع بالبطاقة. وتبقى بياناتك في حسابك.`
    ),
  },
  {
    q: bi("Which businesses is Raqimo for?", "لأي أنشطة يصلح رقيمو؟"),
    a: bi(
      "Freelancers, agencies, service businesses, retail and clothing stores, pharmacies, furniture shops, restaurants and cafés, online stores and more. You pick your type once when you sign up, and Raqimo shows the tools made for it — one account runs one business. To run a second kind of business, open a separate account.",
      "المستقلون والوكالات وشركات الخدمات ومحلات التجزئة والملابس والصيدليات ومعارض الأثاث والمطاعم والكافيهات والمتاجر الإلكترونية وغيرها. تختار نوع نشاطك مرة واحدة عند التسجيل، ويعرض لك رقيمو الأدوات المصممة له — كل حساب يدير نشاطًا واحدًا. ولإدارة نوع نشاط آخر افتح حسابًا منفصلًا."
    ),
  },
  {
    q: bi("Can I sell at the counter with it?", "هل أستطيع البيع على الكاونتر به؟"),
    a: bi(
      "Yes. The cashier screen scans barcodes, handles sizes and colours, cash and card, held sales, returns and shift counts, and prints a receipt with your own footer. Pharmacies also get batches, expiry dates and prescription checks.",
      "نعم. شاشة الكاشير تمسح الباركود وتتعامل مع المقاسات والألوان والنقدي والبطاقة والبيع المعلّق والمرتجعات وجرد الوردية، وتطبع إيصالًا بسطرك الخاص. والصيدليات تحصل أيضًا على التشغيلات وتواريخ الصلاحية وتأكيد الروشتة."
    ),
  },
  {
    q: bi("Does it work in Arabic and English? On which devices?", "هل يعمل بالعربية والإنجليزية؟ وعلى أي أجهزة؟"),
    a: bi(
      "Yes — fully in Arabic and English, with right-to-left support, on the web dashboard and on iOS and Android. Your account stays in sync across all of them.",
      "نعم — بالكامل بالعربية والإنجليزية مع دعم الكتابة من اليمين لليسار، على لوحة التحكم وعلى iOS وAndroid. ويبقى حسابك متزامنًا بينها جميعًا."
    ),
  },
  {
    q: bi("How do I contact support?", "كيف أتواصل مع الدعم؟"),
    a: bi(
      `Email us at ${site.supportEmail} or call ${site.supportPhoneDisplay}. We aim to reply ${site.supportResponseTimeEn}.`,
      `راسلنا على ${site.supportEmail} أو اتصل على ${site.supportPhoneDisplay}. نسعى للرد ${site.supportResponseTimeAr}.`
    ),
  },
];

export const about = {
  metaTitle: bi("About Raqimo", "عن رقيمو"),
  metaDescription: bi(
    "Raqimo is a record-keeping and insights tool that helps business owners and freelancers understand their money — in Arabic and English, on web and mobile.",
    "رقيمو أداة لحفظ السجلات وفهم الأرقام تساعد أصحاب الأعمال والمستقلين على فهم أموالهم — بالعربية والإنجليزية، على الويب والموبايل."
  ),
  title: bi("About Raqimo", "عن رقيمو"),
  body: [
    bi(
      "Raqimo helps business owners and freelancers keep their invoices and expenses in order and understand their numbers — without needing to be an accountant.",
      "يساعد رقيمو أصحاب الأعمال والمستقلين على تنظيم فواتيرهم ومصروفاتهم وفهم أرقامهم — دون الحاجة لأن يكونوا محاسبين."
    ),
    bi(
      "You can sell at the counter, keep your stock and expiry dates right, send invoices, record what you spend, see who owes you, and ask plain-language questions about your money — in Arabic and English, on the web and on your phone, always in sync. Your business, clearly.",
      "يمكنك البيع على الكاونتر وضبط مخزونك وتواريخ الصلاحية وإرسال الفواتير وتسجيل مصروفاتك ومعرفة من يدين لك وطرح أسئلة بلغة بسيطة عن أموالك — بالعربية والإنجليزية، على الويب وعلى هاتفك، وبتزامن دائم. نشاطك، بوضوح."
    ),
    bi(
      "Raqimo is a record-keeping and insights tool. It does not provide financial, legal, or tax advice, and it does not hold or move money — when your customer pays, they use their own payment method.",
      "رقيمو أداة لحفظ السجلات وفهم الأرقام. لا يقدّم استشارات مالية أو قانونية أو ضريبية، ولا يحتفظ بالأموال أو يحوّلها — وعندما يدفع عميلك يستخدم وسيلة الدفع الخاصة به."
    ),
  ],
  madeBy: bi(
    `Raqimo is built and operated by ${site.legalEntityName}.`,
    `رقيمو مبنيّ ومُدار بواسطة ${site.legalEntityNameAr}.`
  ),
};

export const contact = {
  metaTitle: bi("Contact Raqimo", "تواصل مع رقيمو"),
  metaDescription: bi(
    "Get in touch with the Raqimo team — support, sales, or privacy requests.",
    "تواصل مع فريق رقيمو — للدعم أو المبيعات أو طلبات الخصوصية."
  ),
  title: bi("Contact us", "تواصل معنا"),
  intro: bi(
    `We're happy to help. Email or call us, or send a message below. We aim to reply ${site.supportResponseTimeEn}.`,
    `يسعدنا مساعدتك. راسلنا أو اتصل بنا، أو أرسل رسالة بالأسفل. نسعى للرد ${site.supportResponseTimeAr}.`
  ),
  emailLabel: bi("Email", "البريد الإلكتروني"),
  phoneLabel: bi("Phone", "الهاتف"),
  form: {
    name: bi("Your name", "اسمك"),
    email: bi("Your email", "بريدك الإلكتروني"),
    topic: bi("Topic", "الموضوع"),
    topics: [
      bi("Support", "الدعم"),
      bi("Sales", "المبيعات"),
      bi("Privacy request", "طلب خصوصية"),
      bi("Account deletion", "حذف الحساب"),
      bi("Other", "أخرى"),
    ],
    message: bi("Message", "الرسالة"),
    consent: bi(
      "I agree to the Privacy Policy.",
      "أوافق على سياسة الخصوصية."
    ),
    submit: bi("Send message", "إرسال الرسالة"),
    success: bi(
      "Thanks — your message has been sent. We'll get back to you soon.",
      "شكرًا — تم إرسال رسالتك. سنعاود التواصل معك قريبًا."
    ),
    error: bi(
      "Something went wrong sending your message. Please email us directly instead.",
      "حدث خطأ أثناء إرسال رسالتك. يُرجى مراسلتنا مباشرة عبر البريد."
    ),
  },
};

export const help = {
  metaTitle: bi("Help & FAQ — Raqimo", "المساعدة والأسئلة الشائعة — رقيمو"),
  metaDescription: bi(
    "Answers to common questions about invoices, expenses, the assistant, your data, and billing on Raqimo.",
    "إجابات عن الأسئلة الشائعة حول الفواتير والمصروفات والمساعد وبياناتك والاشتراك في رقيمو."
  ),
  title: bi("Help & FAQ", "المساعدة والأسئلة الشائعة"),
  intro: bi(
    "Common questions, answered. For anything else, contact us.",
    "أشهر الأسئلة وإجاباتها. ولأي أمر آخر، تواصل معنا."
  ),
};
