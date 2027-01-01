/**
 * Raqimo legal & trust pages (EN + AR): Privacy, Terms, Refunds, Security,
 * Delete account. Drafts grounded in docs/landing/DATA_INVENTORY.md.
 * NOTE (owner-facing, not shown on the page): these are DRAFTS and must be
 * reviewed by a qualified lawyer before release. Facts come from site.config.
 */
import { site, has } from "../site.config";
import { Bi } from "./content";

const bi = (en: string, ar: string): Bi => ({ en, ar });

export interface LegalSection {
  h: Bi;
  body?: Bi[];
  list?: Bi[];
}
export interface LegalPage {
  metaTitle: Bi;
  metaDescription: Bi;
  title: Bi;
  updated: Bi;
  sections: LegalSection[];
}

const effective = has(site.policyEffectiveDate)
  ? bi(`Effective ${site.policyEffectiveDate}`, `ساري اعتبارًا من ${site.policyEffectiveDate}`)
  : bi("", "");

const controllerLine = bi(
  `Raqimo is operated by ${site.legalEntityName}` +
    (has(site.registeredAddress) ? `, ${site.registeredAddress}` : "") +
    `. You can contact us at ${site.supportEmail}.`,
  `يُشغّل رقيمو ${site.legalEntityNameAr}` +
    (has(site.registeredAddressAr) ? `، ${site.registeredAddressAr}` : "") +
    `. يمكنك التواصل معنا على ${site.supportEmail}.`
);

export const privacy: LegalPage = {
  metaTitle: bi("Privacy Policy — Raqimo", "سياسة الخصوصية — رقيمو"),
  metaDescription: bi(
    "How Raqimo collects, uses, stores, and protects your data, and the rights you have over it.",
    "كيف يجمع رقيمو بياناتك ويستخدمها ويخزّنها ويحميها، وما حقوقك عليها."
  ),
  title: bi("Privacy Policy", "سياسة الخصوصية"),
  updated: bi("Last updated: 1 January 2027", "آخر تحديث: 1 يناير 2027"),
  sections: [
    {
      h: bi("Who we are", "من نحن"),
      body: [controllerLine],
    },
    {
      h: bi("What we collect", "ما الذي نجمعه"),
      body: [
        bi(
          "We collect the information you give us and the information needed to run the service:",
          "نجمع المعلومات التي تزوّدنا بها والمعلومات اللازمة لتشغيل الخدمة:"
        ),
      ],
      list: [
        bi("Account details: your name, email, phone, and language.", "بيانات الحساب: الاسم والبريد الإلكتروني والهاتف واللغة."),
        bi("Business details you enter: business name, address, and payment details you choose to show on invoices.", "بيانات نشاطك التي تُدخلها: اسم النشاط والعنوان وبيانات الدفع التي تختار عرضها على الفواتير."),
        bi("Your records: customers, invoices, payments, expenses, and receipt images you upload.", "سجلاتك: العملاء والفواتير والمدفوعات والمصروفات وصور الإيصالات التي ترفعها."),
        bi("Assistant messages: the questions you ask the assistant and the related account data used to answer them.", "رسائل المساعد: الأسئلة التي تطرحها وبيانات الحساب ذات الصلة المستخدمة للإجابة."),
        bi("Team records: names, contact details, roles, tasks, attendance, and leave of the employees a business adds.", "سجلات الفريق: أسماء الموظفين الذين يضيفهم النشاط وبيانات التواصل معهم وأدوارهم ومهامهم وحضورهم وإجازاتهم."),
        bi("Location, in the mobile app only: read when an employee clocks in, during a delivery they started, and when a manager sets the workplace from where they are. The position is saved with the attendance or delivery record. Never read in the background.", "الموقع، في تطبيق الموبايل فقط: يُقرأ عند تسجيل حضور الموظف، وأثناء توصيلة بدأها، وعندما يحدّد المدير مكان العمل من موقعه الحالي. ويُحفظ الموقع مع سجل الحضور أو التوصيل. لا يُقرأ في الخلفية أبدًا."),
        bi("Customer chats from the WhatsApp, Instagram, and Messenger accounts a business connects.", "محادثات العملاء من حسابات واتساب وإنستجرام وماسنجر التي يربطها النشاط."),
        bi("Photos and files you choose to upload or send, including pictures, documents, sound, and video you add to a chat with the assistant.", "الصور والملفات التي تختار رفعها أو إرسالها، ومنها الصور والمستندات والصوت والفيديو التي تضيفها إلى محادثة المساعد."),
        bi("Connections: the AI apps you connect, what each one asked Raqimo to do and when (not the contents), and the keys of AI accounts or stores you link, kept encrypted.", "الاتصالات: التطبيقات الذكية التي تربطها، وما طلبه كل منها من رقيمو ومتى (دون المحتوى)، ومفاتيح حسابات الذكاء أو المتاجر التي تربطها، وتُحفظ مشفّرة."),
        bi("Store data, if a business connects Shopify: its products, customers, and orders.", "بيانات المتجر، إذا ربط النشاط Shopify: منتجاته وعملاؤه وطلباته."),
        bi("Contacts, on mobile: only the person you pick when you add a customer. We do not upload your contact list.", "جهات الاتصال، على الموبايل: الشخص الذي تختاره فقط عند إضافة عميل. لا نرفع قائمة جهات اتصالك."),
        bi("Voice: your phone or browser turns what you say into text. We do not store the audio.", "الصوت: هاتفك أو متصفحك يحوّل ما تقوله إلى نص، ولا نخزّن التسجيل."),
        bi("Device data: device type, system version, app identifiers, and a notification token.", "بيانات الجهاز: نوع الجهاز وإصدار النظام ومعرّفات التطبيق ورمز الإشعارات."),
        bi("Usage and crash data: how the website and app are used, and technical reports when the app fails.", "بيانات الاستخدام والأعطال: كيفية استخدام الموقع والتطبيق، وتقارير تقنية عند حدوث عطل في التطبيق."),
      ],
    },
    {
      h: bi("Why we use it and our legal basis", "لماذا نستخدمها والأساس القانوني"),
      body: [
        bi(
          "We use your data to provide the service you asked for (create your account, run invoicing, expenses, reports, and the assistant), to keep it secure, and to improve it. The legal basis is performing our contract with you, your consent where relevant (for example location, contacts, microphone, and other optional device permissions, which you can turn off at any time), and our legitimate interest in operating and securing the service.",
          "نستخدم بياناتك لتقديم الخدمة التي طلبتها (إنشاء حسابك وتشغيل الفوترة والمصروفات والتقارير والمساعد)، وللحفاظ على أمانها، ولتحسينها. والأساس القانوني هو تنفيذ عقدنا معك، وموافقتك عند الاقتضاء (مثل الموقع وجهات الاتصال والميكروفون وغيرها من أذونات الجهاز الاختيارية التي يمكنك إيقافها في أي وقت)، ومصلحتنا المشروعة في تشغيل الخدمة وتأمينها."
        ),
      ],
    },
    {
      h: bi("Who we share it with", "مع من نشاركها"),
      body: [
        bi(
          "We do not sell your data or use it for advertising. We share it only with the service providers that help us run Raqimo, and only as needed:",
          "لا نبيع بياناتك ولا نستخدمها في الإعلانات. ونشاركها فقط مع مزوّدي الخدمات الذين يساعدوننا في تشغيل رقيمو، وبالقدر اللازم فقط:"
        ),
      ],
      list: [
        bi("Supabase — hosting, database, authentication, and file storage.", "Supabase — الاستضافة وقاعدة البيانات والمصادقة وتخزين الملفات."),
        bi("Groq — processes your question and the business data it needs to prepare answers. If a business uses AI replies, recent customer messages are processed too.", "Groq — يعالج سؤالك وبيانات النشاط اللازمة لإعداد الإجابة. وإذا استخدم النشاط الردود الذكية، تُعالَج أيضًا رسائل العملاء الأخيرة."),
        bi("Anthropic or OpenAI — only if a business links its own account. They then process the question, the files, and the business data needed when someone chooses their model, and customer messages if the owner chooses it for automatic work.", "Anthropic أو OpenAI — فقط إذا ربط النشاط حسابه الخاص. عندها تعالج السؤال والملفات وبيانات النشاط اللازمة عند اختيار نموذجها، ورسائل العملاء إذا اختارها المالك للعمل التلقائي."),
        bi("AI apps you connect, such as Claude, ChatGPT, Cursor, or VS Code — receive the answers to what they ask on your behalf. They receive customer chats and comments only if you tick that choice when you connect them. Their own privacy policy applies to what they receive. You can remove them at any time.", "التطبيقات الذكية التي تربطها مثل Claude وChatGPT وCursor وVS Code — تستلم إجابات ما تطلبه نيابة عنك. ولا تستلم محادثات العملاء والتعليقات إلا إذا حددت هذا الاختيار عند الربط. وتسري سياسة خصوصيتها على ما تستلمه. ويمكنك إزالتها في أي وقت."),
        bi("Shopify and Google Sheets — only if a business connects them. Raqimo reads the store and changes nothing in it. In Google Drive, Raqimo can open only the files it created itself.", "Shopify وGoogle Sheets — فقط إذا ربطهما النشاط. يقرأ رقيمو المتجر ولا يغيّر فيه شيئًا. وفي Google Drive لا يمكنه فتح إلا الملفات التي أنشأها بنفسه."),
        bi("Google (Firebase) — push notifications, usage analytics, and crash reports from the app.", "Google (Firebase) — الإشعارات وتحليلات الاستخدام وتقارير أعطال التطبيق."),
        bi("Meta — delivers WhatsApp, Instagram, and Messenger chats when a business connects them.", "Meta — توصل محادثات واتساب وإنستجرام وماسنجر عندما يربطها النشاط."),
        bi("OpenStreetMap and OpenFreeMap — address search and maps.", "OpenStreetMap وOpenFreeMap — البحث عن العناوين والخرائط."),
        bi("Google and Apple — sign-in, if you choose it.", "Google وApple — تسجيل الدخول، إذا اخترته."),
        bi("Vercel — hosts the website and provides analytics.", "Vercel — يستضيف الموقع ويوفّر التحليلات."),
        bi("Paymob — processes subscription payments when you choose to subscribe.", "Paymob — يعالج مدفوعات الاشتراك عند اختيارك الاشتراك."),
      ],
    },
    {
      h: bi("Who sees team and delivery data", "من يرى بيانات الفريق والتوصيل"),
      body: [
        bi(
          "Inside a business, owners and managers can see the records of their team, including attendance and delivery location. A customer who opens a delivery link sees the driver's position only while that delivery is on the way.",
          "داخل النشاط، يمكن للمالك والمديرين رؤية سجلات فريقهم، ومنها الحضور وموقع التوصيل. والعميل الذي يفتح رابط التوصيل يرى موقع المندوب فقط أثناء توجّه التوصيلة إليه."
        ),
      ],
    },
    {
      h: bi("Where your data is stored", "أين تُخزَّن بياناتك"),
      body: [
        bi(
          `Your data is hosted in the ${site.dataHostingRegion}. If you use Raqimo from outside that region, your data is transferred there to provide the service.`,
          `تُستضاف بياناتك في ${site.dataHostingRegionAr}. وإذا استخدمت رقيمو من خارج تلك المنطقة، تُنقل بياناتك إليها لتقديم الخدمة.`
        ),
      ],
    },
    {
      h: bi("How long we keep it", "مدة الاحتفاظ بها"),
      body: [
        bi(
          "We keep your data for as long as your account is active. When you delete your account, we delete your personal data and business records, except where we must keep limited information to meet a legal obligation or resolve disputes. Uploaded files, such as receipt photos, are removed too. Backups are removed on our regular backup cycle. If you are an employee, the work records belong to the business you work for; ask the business to correct or delete them.",
          "نحتفظ ببياناتك طالما ظل حسابك نشطًا. وعند حذف حسابك نحذف بياناتك الشخصية وسجلات نشاطك، إلا ما يلزمنا الاحتفاظ به من معلومات محدودة للوفاء بالتزام قانوني أو لحلّ النزاعات. وتُحذف أيضًا الملفات المرفوعة مثل صور الإيصالات. وتُزال النسخ الاحتياطية ضمن دورة النسخ المعتادة. وإذا كنت موظفًا، فسجلات العمل تخص النشاط الذي تعمل لديه؛ اطلب منه تصحيحها أو حذفها."
        ),
      ],
    },
    {
      h: bi("Connected apps and chat files", "التطبيقات المتصلة وملفات المحادثة"),
      body: [
        bi("A connected app works with your own rights in one business, and stops as soon as you remove it in Integrations. When you unlink an AI account or a store, its key is deleted. A file you add to an assistant chat is deleted when you delete that chat; a file you upload and never send is deleted within two days. We do not use your data to train AI models.",
          "يعمل التطبيق المتصل بصلاحياتك داخل نشاط واحد، ويتوقف فور إزالته من التكاملات. وعند إلغاء ربط حساب ذكاء أو متجر يُحذف مفتاحه. ويُحذف الملف الذي تضيفه إلى محادثة المساعد عند حذف المحادثة، ويُحذف الملف الذي ترفعه ولا ترسله خلال يومين. ولا نستخدم بياناتك لتدريب نماذج الذكاء الاصطناعي."),
        bi("Raqimo's use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.",
          "يلتزم رقيمو في استخدام المعلومات الواردة من واجهات Google بسياسة بيانات المستخدم لخدمات Google API، بما فيها متطلبات الاستخدام المحدود."),
      ],
    },
    {
      h: bi("Your rights", "حقوقك"),
      body: [
        bi("You can:", "يمكنك:"),
      ],
      list: [
        bi("Access the data we hold about you and get a copy.", "الاطلاع على بياناتك لدينا والحصول على نسخة منها."),
        bi("Correct data that is wrong.", "تصحيح البيانات غير الصحيحة."),
        bi("Delete your account and data.", "حذف حسابك وبياناتك."),
        bi("Object to or restrict certain processing, and withdraw consent.", "الاعتراض على معالجة معيّنة أو تقييدها، وسحب الموافقة."),
        bi("Complain to a data protection authority.", "تقديم شكوى إلى جهة حماية البيانات."),
        bi(`To exercise any of these, email ${site.supportEmail} or use our contact form.`, `لممارسة أيٍّ من ذلك، راسلنا على ${site.supportEmail} أو استخدم نموذج التواصل.`),
      ],
    },
    {
      h: bi("Security", "الأمان"),
      body: [
        bi(
          "We protect your data with encryption in transit (HTTPS/TLS), authenticated access, and access controls that keep each business's data separate. See our Security page for details.",
          "نحمي بياناتك بالتشفير أثناء النقل (HTTPS/TLS)، والوصول المصادَق عليه، وضوابط تفصل بيانات كل نشاط عن الآخر. راجع صفحة الأمان للتفاصيل."
        ),
      ],
    },
    {
      h: bi("Children", "الأطفال"),
      body: [
        bi(
          "Raqimo is a tool for businesses and is not directed at anyone under 18.",
          "رقيمو أداة موجّهة للأعمال وليست موجّهة لمن هم دون الثامنة عشرة."
        ),
      ],
    },
    {
      h: bi("Changes to this policy", "التغييرات على هذه السياسة"),
      body: [
        bi(
          "If we make material changes, we'll update this page and, where appropriate, notify you in the app.",
          "إذا أجرينا تغييرات جوهرية، فسنحدّث هذه الصفحة، وسنخطرك داخل التطبيق عند الاقتضاء."
        ),
      ],
    },
    {
      h: bi("Contact", "التواصل"),
      body: [
        bi(`Questions about privacy? Email ${site.supportEmail}.`, `أسئلة حول الخصوصية؟ راسلنا على ${site.supportEmail}.`),
      ],
    },
  ],
};

export const terms: LegalPage = {
  metaTitle: bi("Terms of Service — Raqimo", "شروط الخدمة — رقيمو"),
  metaDescription: bi(
    "The terms that govern your use of Raqimo.",
    "الشروط التي تحكم استخدامك لرقيمو."
  ),
  title: bi("Terms of Service", "شروط الخدمة"),
  updated: effective,
  sections: [
    {
      h: bi("Agreement", "الاتفاق"),
      body: [
        bi(
          `These terms are between you and ${site.legalEntityName} ("Raqimo", "we"). By creating an account or using Raqimo, you agree to them.`,
          `هذه الشروط بينك وبين ${site.legalEntityNameAr} ("رقيمو"، "نحن"). وبإنشائك حسابًا أو باستخدامك رقيمو فإنك توافق عليها.`
        ),
      ],
    },
    {
      h: bi("Your account", "حسابك"),
      body: [
        bi(
          "You are responsible for keeping your login secure and for the activity in your account. Give us accurate information and keep it up to date.",
          "أنت مسؤول عن الحفاظ على أمان بيانات دخولك وعن النشاط في حسابك. زوّدنا بمعلومات دقيقة وحافظ على تحديثها."
        ),
      ],
    },
    {
      h: bi("Acceptable use", "الاستخدام المقبول"),
      body: [
        bi(
          "Use Raqimo lawfully. Don't misuse it, attempt to break its security, disrupt it, or use it to send unlawful or deceptive messages to your customers.",
          "استخدم رقيمو بشكل قانوني. لا تُسِئ استخدامه أو تحاول اختراق أمانه أو تعطيله أو استخدامه لإرسال رسائل غير قانونية أو مضلّلة لعملائك."
        ),
      ],
    },
    {
      h: bi("Not financial, legal, or tax advice", "ليست استشارة مالية أو قانونية أو ضريبية"),
      body: [
        bi(
          "Raqimo is a record-keeping and insights tool. It does not provide financial, legal, or tax advice, and it does not hold, receive, or transfer money on your behalf. When a customer pays you, they use their own payment method. You are responsible for your own tax and legal obligations.",
          "رقيمو أداة لحفظ السجلات وفهم الأرقام. لا يقدّم استشارات مالية أو قانونية أو ضريبية، ولا يحتفظ بالأموال أو يستلمها أو يحوّلها نيابةً عنك. وعندما يدفع لك العميل يستخدم وسيلته الخاصة. وأنت مسؤول عن التزاماتك الضريبية والقانونية."
        ),
      ],
    },
    {
      h: bi("Assistant output", "مخرجات المساعد"),
      body: [
        bi(
          "The assistant generates answers from the data in your account and can make mistakes. Review its output before relying on it; it is not professional advice.",
          "يولّد المساعد إجابات من بيانات حسابك وقد يقع في أخطاء. راجع مخرجاته قبل الاعتماد عليها؛ فهي ليست استشارة احترافية."
        ),
      ],
    },
    {
      h: bi("Connected apps, AI accounts, and API keys", "التطبيقات المتصلة وحسابات الذكاء ومفاتيح API"),
      body: [
        bi("When you connect an AI app or create an API key, it acts for you with your rights, and you are responsible for what it does. Keep keys secret and remove any you no longer use. Connect only accounts and stores you are allowed to connect. If you link your own AI account, its provider charges you under its own terms. Connected services are run by other companies; Raqimo is not part of them, and they may change or stop.",
          "عند ربط تطبيق ذكي أو إنشاء مفتاح API فإنه يعمل نيابة عنك وبصلاحياتك، وأنت مسؤول عما يفعله. حافظ على سرية المفاتيح وأزل ما لا تستخدمه. اربط فقط الحسابات والمتاجر المسموح لك بربطها. وإذا ربطت حساب ذكاء خاصًا بك فسيحاسبك مزوّده وفق شروطه. الخدمات المتصلة تديرها شركات أخرى، ورقيمو ليس جزءًا منها، وقد تتغير أو تتوقف."),
      ],
    },
    {
      h: bi("Subscriptions & billing", "الاشتراكات والفوترة"),
      body: [
        bi(
          "Raqimo offers a free plan and paid plans. Paid features and prices are shown before you subscribe. Paid plans renew for the period you choose unless cancelled. Taxes may apply.",
          "يوفّر رقيمو خطة مجانية وخططًا مدفوعة. وتُعرض المميزات والأسعار المدفوعة قبل الاشتراك. وتتجدّد الخطط المدفوعة للمدة التي تختارها ما لم تُلغَ. وقد تُطبَّق الضرائب."
        ),
      ],
    },
    {
      h: bi("Your data", "بياناتك"),
      body: [
        bi(
          "You own the data you put into Raqimo. You can export it and delete it. We handle it as described in our Privacy Policy.",
          "أنت تملك البيانات التي تُدخلها في رقيمو. يمكنك تصديرها وحذفها. ونتعامل معها كما هو موضّح في سياسة الخصوصية."
        ),
      ],
    },
    {
      h: bi("Availability & liability", "التوافر والمسؤولية"),
      body: [
        bi(
          "We work to keep Raqimo available and accurate, but we provide it “as is” without warranties. To the extent allowed by law, we are not liable for indirect or consequential losses, and our total liability is limited to what you paid us in the 12 months before the claim.",
          "نعمل على إبقاء رقيمو متاحًا ودقيقًا، لكننا نقدّمه “كما هو” دون ضمانات. وبالقدر الذي يسمح به القانون، لسنا مسؤولين عن الخسائر غير المباشرة أو التبعية، وتقتصر مسؤوليتنا الإجمالية على ما دفعته لنا خلال الاثني عشر شهرًا السابقة للمطالبة."
        ),
      ],
    },
    {
      h: bi("Termination", "الإنهاء"),
      body: [
        bi(
          "You can stop using Raqimo and delete your account at any time. We may suspend or end access if these terms are broken.",
          "يمكنك التوقّف عن استخدام رقيمو وحذف حسابك في أي وقت. ويجوز لنا تعليق الوصول أو إنهاؤه عند مخالفة هذه الشروط."
        ),
      ],
    },
    {
      h: bi("Governing law", "القانون الحاكم"),
      body: [
        has(site.governingLaw)
          ? bi(
              `These terms are governed by the laws of ${site.governingLaw}.`,
              `تخضع هذه الشروط لقوانين ${site.governingLawAr}.`
            )
          : bi("", ""),
      ],
    },
    {
      h: bi("Contact", "التواصل"),
      body: [bi(`Questions? Email ${site.supportEmail}.`, `أسئلة؟ راسلنا على ${site.supportEmail}.`)],
    },
  ],
};

export const refunds: LegalPage = {
  metaTitle: bi("Refunds & Cancellation — Raqimo", "الاسترداد والإلغاء — رقيمو"),
  metaDescription: bi(
    "How to cancel your Raqimo subscription and what happens to your data.",
    "كيفية إلغاء اشتراكك في رقيمو وما يحدث لبياناتك."
  ),
  title: bi("Refunds & Cancellation", "الاسترداد والإلغاء"),
  updated: effective,
  sections: [
    {
      h: bi("Cancelling your subscription", "إلغاء اشتراكك"),
      body: [
        bi(
          "You can cancel a paid plan at any time. When you cancel, your plan stays active until the end of the current billing period, then returns to the Free plan. Your data stays in your account.",
          "يمكنك إلغاء أي خطة مدفوعة في أي وقت. وعند الإلغاء تظل خطتك نشطة حتى نهاية فترة الفوترة الحالية، ثم تعود إلى الخطة المجانية. وتبقى بياناتك في حسابك."
        ),
      ],
    },
    {
      h: bi("On web", "على الويب"),
      body: [
        bi(
          "Cancel from your account settings in the web dashboard, or email us to cancel for you.",
          "ألغِ من إعدادات حسابك في لوحة التحكم، أو راسلنا لنلغي نيابةً عنك."
        ),
      ],
    },
    {
      h: bi("On Google Play and the App Store", "على Google Play و App Store"),
      body: [
        bi(
          "If you subscribed through a mobile app store, manage or cancel the subscription in that store's account settings — store subscriptions can only be cancelled in the store.",
          "إذا اشتركت عبر متجر تطبيقات، فأدر الاشتراك أو ألغِه من إعدادات حسابك في ذلك المتجر — اشتراكات المتاجر لا تُلغى إلا من داخل المتجر."
        ),
      ],
    },
    {
      h: bi("Refunds", "الاسترداد"),
      body: [
        bi(
          "If something went wrong with a charge, contact us and we'll look into it. Refunds for store purchases are handled under that store's refund policy.",
          "إذا حدث خطأ في عملية دفع، تواصل معنا وسننظر في الأمر. وتُعالَج عمليات استرداد مشتريات المتاجر وفق سياسة الاسترداد الخاصة بكل متجر."
        ),
      ],
    },
    {
      h: bi("Your data after cancellation", "بياناتك بعد الإلغاء"),
      body: [
        bi(
          "Cancelling does not delete your data. To remove it, delete your account — see the Delete account page.",
          "الإلغاء لا يحذف بياناتك. ولإزالتها، احذف حسابك — راجع صفحة حذف الحساب."
        ),
      ],
    },
  ],
};

export const security: LegalPage = {
  metaTitle: bi("Security — Raqimo", "الأمان — رقيمو"),
  metaDescription: bi(
    "How Raqimo keeps your account and data secure.",
    "كيف يحافظ رقيمو على أمان حسابك وبياناتك."
  ),
  title: bi("Security", "الأمان"),
  updated: bi("", ""),
  sections: [
    {
      h: bi("Encryption in transit", "التشفير أثناء النقل"),
      body: [
        bi(
          "All traffic between your device and Raqimo is encrypted with HTTPS/TLS.",
          "جميع البيانات المتبادلة بين جهازك ورقيمو مشفّرة عبر HTTPS/TLS."
        ),
      ],
    },
    {
      h: bi("Authentication", "المصادقة"),
      body: [
        bi(
          "Sign in with email or Google. Passwords must include upper- and lower-case letters, a number, and a symbol. Sessions use signed tokens.",
          "سجّل الدخول بالبريد الإلكتروني أو Google. ويجب أن تتضمّن كلمة المرور حروفًا كبيرة وصغيرة ورقمًا ورمزًا. وتستخدم الجلسات رموزًا موقّعة."
        ),
      ],
    },
    {
      h: bi("Access control", "التحكم في الوصول"),
      body: [
        bi(
          "Each business's data is isolated, and requests are checked against your session and your business. Uploaded receipts are stored privately and served through short-lived, signed links.",
          "بيانات كل نشاط معزولة، وتُفحَص الطلبات مقابل جلستك ونشاطك. وتُخزَّن الإيصالات المرفوعة بشكل خاص وتُقدَّم عبر روابط موقّعة قصيرة الأجل."
        ),
      ],
    },
    {
      h: bi("Where data is hosted", "أين تُستضاف البيانات"),
      body: [
        bi(
          `Data is hosted with Supabase in the ${site.dataHostingRegion}.`,
          `تُستضاف البيانات لدى Supabase في ${site.dataHostingRegionAr}.`
        ),
      ],
    },
    {
      h: bi("Secrets", "المفاتيح السرية"),
      body: [
        bi(
          "Sensitive keys are kept on our servers only and are never shipped in the website or app.",
          "تُحفَظ المفاتيح الحسّاسة على خوادمنا فقط ولا تُضمَّن أبدًا في الموقع أو التطبيق."
        ),
      ],
    },
    {
      h: bi("Reporting a vulnerability", "الإبلاغ عن ثغرة"),
      body: [
        bi(
          `Found a security issue? Please email ${site.securityContactEmail}. Don't post it publicly — we'll acknowledge your report.`,
          `اكتشفت مشكلة أمنية؟ يُرجى مراسلة ${site.securityContactEmail}. لا تنشرها علنًا — وسنؤكّد استلام بلاغك.`
        ),
      ],
    },
  ],
};

export const deleteAccount: LegalPage = {
  metaTitle: bi("Delete your account — Raqimo", "حذف حسابك — رقيمو"),
  metaDescription: bi(
    "How to delete your Raqimo account and data, what gets removed, and how long it takes.",
    "كيفية حذف حساب رقيمو وبياناتك، وما الذي يُزال، والمدة اللازمة."
  ),
  title: bi("Delete your account", "حذف حسابك"),
  updated: bi("", ""),
  sections: [
    {
      h: bi("Delete from the app", "الحذف من التطبيق"),
      body: [
        bi(
          "The quickest way: open Settings in the web dashboard, or Settings and then My details in the mobile app, and choose Delete account. This permanently removes your account and the businesses you own.",
          "أسرع طريقة: افتح الإعدادات في لوحة التحكم، أو الإعدادات ثم بياناتي في تطبيق الموبايل، واختر حذف الحساب. سيؤدي ذلك إلى إزالة حسابك والأنشطة التي تملكها نهائيًا."
        ),
      ],
    },
    {
      h: bi("Request deletion without the app", "طلب الحذف دون التطبيق"),
      body: [
        bi(
          `If you can't sign in, email ${site.supportEmail} from your account's email address, or use the contact form and choose “Account deletion”. For your safety, we verify the request comes from you before deleting anything.`,
          `إذا تعذّر عليك تسجيل الدخول، راسلنا على ${site.supportEmail} من بريد حسابك، أو استخدم نموذج التواصل واختر “حذف الحساب”. ولحمايتك، نتحقّق من أن الطلب صادر منك قبل حذف أي شيء.`
        ),
      ],
    },
    {
      h: bi("What gets deleted", "ما الذي يُحذف"),
      list: [
        bi("Your profile and login.", "ملفك الشخصي وبيانات الدخول."),
        bi("The businesses you own and their customers, invoices, expenses, and other records.", "الأنشطة التي تملكها وعملاؤها وفواتيرها ومصروفاتها وسجلاتها الأخرى."),
        bi("Files uploaded to those businesses: receipts, product photos, documents, chat files, videos and logos.", "الملفات المرفوعة لتلك الأنشطة: الإيصالات وصور المنتجات والمستندات وملفات المحادثات والفيديوهات والشعارات."),
        bi("If you only work for a business, your account is removed and the business keeps its own records.", "إذا كنت موظفًا فقط، يُحذف حسابك ويحتفظ النشاط بسجلاته."),
      ],
    },
    {
      h: bi("What we may keep", "ما قد نحتفظ به"),
      body: [
        bi(
          "We keep a short record that the deletion was done: your email address, the date and the address the request came from. We may keep other limited records where the law requires it. Copies in our database backups disappear when those backups are replaced on our regular backup cycle.",
          "نحتفظ بسجل قصير يثبت إتمام الحذف: بريدك الإلكتروني والتاريخ وعنوان الإنترنت الذي جاء منه الطلب. وقد نحتفظ بسجلات محدودة أخرى حيثما يتطلّب القانون ذلك. أما النسخ الموجودة في النسخ الاحتياطية لقاعدة البيانات فتختفي عند استبدال تلك النسخ ضمن دورتها المعتادة."
        ),
      ],
    },
    {
      h: bi("How long it takes", "المدة اللازمة"),
      body: [
        bi(
          "Deletion from the app is immediate. Emailed requests are handled after we verify your identity, and we'll confirm by email when it's done.",
          "الحذف من التطبيق فوري. وتُعالَج الطلبات عبر البريد بعد التحقّق من هويتك، وسنؤكّد لك بالبريد عند اكتمالها."
        ),
      ],
    },
  ],
};

export const legalPages = { privacy, terms, refunds, security, deleteAccount };
