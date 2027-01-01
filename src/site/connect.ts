/** Public page /en/connect and /ar/connect: how Raqimo works inside Claude, ChatGPT, Cursor and VS Code, and its API. */
import { site } from "../site.config";
import type { Bi } from "./content";
const bi = (en: string, ar: string): Bi => ({ en, ar });

export const MCP_URL = "https://api.raqmio.com/mcp";
export const connectPage = {
  metaTitle: bi("Raqimo for Claude, ChatGPT, Cursor and VS Code", "رقيمو مع Claude وChatGPT وCursor وVS Code"),
  metaDescription: bi("Connect Raqimo to your AI app and ask about your invoices, customers, expenses and tasks in plain Arabic or English.", "اربط رقيمو بتطبيقك الذكي واسأل عن فواتيرك وعملائك ومصروفاتك ومهامك بالعربية أو الإنجليزية."),
  title: bi("Use Raqimo inside your AI app", "استخدم رقيمو داخل تطبيقك الذكي"),
  intro: bi("Connect your Raqimo account once, then ask about your business or prepare work from Claude, ChatGPT, Cursor or VS Code.", "اربط حسابك في رقيمو مرة واحدة، ثم اسأل عن نشاطك أو جهّز العمل من Claude أو ChatGPT أو Cursor أو VS Code."),
  address: bi("Server address (MCP)", "عنوان الخادم (MCP)"),
  apps: [
    { id: "claude", name: "Claude", steps: [bi("In Claude open Plugins › Add › Add custom connector.", "في Claude افتح Plugins ثم Add ثم Add custom connector."), bi("Name it Raqimo, paste the server address and press Add.", "اكتب الاسم Raqimo والصق عنوان الخادم واضغط Add."), bi("Press Connect, sign in to Raqimo, choose the business and what Claude may do, and press Allow.", "اضغط Connect وسجّل الدخول إلى رقيمو واختر النشاط والمسموح به ثم اضغط «سماح».")] },
    { id: "chatgpt", name: "ChatGPT", steps: [bi("In ChatGPT open Plugins › + › Add custom MCP server. Your plan and workspace decide whether you see it.", "في ChatGPT افتح Plugins ثم + ثم Add custom MCP server. يعتمد ظهوره على باقتك ومساحة العمل."), bi("Paste the server address and choose OAuth.", "الصق عنوان الخادم واختر OAuth."), bi("Sign in to Raqimo, choose what ChatGPT may do and press Allow.", "سجّل الدخول إلى رقيمو واختر المسموح به ثم اضغط «سماح».")] },
    { id: "cursor", name: "Cursor", steps: [bi("Open Settings › Tools & MCP › New MCP server and add a server named raqimo with the address above as its url.", "افتح Settings ثم Tools & MCP ثم New MCP server وأضف خادمًا باسم raqimo وضع العنوان أعلاه في url."), bi("Press Connect and allow it on the Raqimo page.", "اضغط Connect ثم اسمح به في صفحة رقيمو.")] },
    { id: "vscode", name: "VS Code", steps: [bi("In Raqimo open Integrations and press Connect VS Code, then Install.", "في رقيمو افتح التكاملات واضغط «اربط VS Code» ثم «ثبّت»."), bi("Start the server in VS Code and allow it on the Raqimo page.", "شغّل الخادم في VS Code ثم اسمح به في صفحة رقيمو.")] },
  ] as const,
  tryTitle: bi("Things to ask", "أمثلة على ما تسأله"),
  tries: [
    bi("How much do my customers owe me in Raqimo, and who is most overdue?", "كم لي عند العملاء في رقيمو، ومن الأكثر تأخرًا؟"),
    bi("Compare this month's expenses with last month and tell me what grew.", "قارن مصروفات هذا الشهر بالشهر الماضي وأخبرني ما الذي زاد."),
    bi("Prepare a draft invoice for Mona for 3 chairs at 900 each.", "جهّز مسودة فاتورة لمنى: 3 كراسي بسعر 900 للواحد."),
    bi("Which customers are waiting for an answer, and what should I reply?", "من العملاء الذين ينتظرون ردًا، وبماذا أرد؟"),
    bi("Which products are about to run out?", "ما المنتجات التي أوشكت على النفاد؟"),
  ],
  sections: [
    { h: bi("What it can and cannot do", "ما يمكنه وما لا يمكنه"), list: [
      bi("It reads what you can read in Raqimo: invoices, customers, expenses, products, orders, deals, tasks, posts, ad results and reports, by your role. It does not read salaries or team records.", "يقرأ ما يمكنك قراءته في رقيمو: الفواتير والعملاء والمصروفات والمنتجات والطلبات والصفقات والمهام والمنشورات ونتائج الإعلانات والتقارير، حسب دورك. لا يقرأ الرواتب أو سجلات الفريق."),
      bi("If you choose Read and change, it can also add records such as a customer, an expense, a task, or a draft invoice, offer, order or post, and change details such as a phone number, a price or a deal's stage.", "إذا اخترت «قراءة وتعديل» يمكنه أيضًا إضافة سجلات مثل عميل أو مصروف أو مهمة أو مسودة فاتورة أو عرض سعر أو طلب أو منشور، وتعديل تفاصيل مثل رقم هاتف أو سعر أو مرحلة صفقة."),
      bi("Customer chats and comments are a separate choice, off until you tick it. With Read only it reads them. With Read and change it can also send a reply, close a chat, pause the automatic AI answers, or hide a comment, and your AI app is told to ask you first.", "محادثات العملاء والتعليقات اختيار منفصل لا يعمل حتى تحدده. مع «قراءة فقط» يقرأها، ومع «قراءة وتعديل» يمكنه أيضًا إرسال رد أو إغلاق محادثة أو إيقاف ردود الذكاء الاصطناعي التلقائية أو إخفاء تعليق، ونطلب من تطبيقك الذكي أن يسألك أولًا."),
      bi("It cannot move money, publish posts, delete records, see your password or open another business.", "لا يمكنه تحويل أموال أو نشر منشورات أو حذف سجلات أو رؤية كلمة مرورك أو فتح نشاط آخر."),
    ] },
    { h: bi("Your data and removing access", "بياناتك وإلغاء الوصول"), list: [
      bi("Only the answers to what the app asks are sent to it. What the app does with them follows that company's own privacy policy.", "تُرسل إلى التطبيق فقط إجابات ما يطلبه. وما يفعله بها يخضع لسياسة خصوصية تلك الشركة."),
      bi("Raqimo keeps a list of what each app did and when, without the contents.", "يحتفظ رقيمو بقائمة بما فعله كل تطبيق ومتى، دون المحتوى."),
      bi("Remove an app any time in Raqimo › Integrations. It stops at once.", "أزل أي تطبيق في أي وقت من رقيمو › التكاملات، ويتوقف فورًا."),
    ] },
    { h: bi("API for developers", "واجهة API للمطورين"), list: [
      bi("An owner or admin can create an API key in Raqimo › Integrations, read only or read and add, with an end date.", "يمكن للمالك أو المسؤول إنشاء مفتاح API من رقيمو › التكاملات، للقراءة فقط أو للقراءة والإضافة، وله تاريخ انتهاء."),
      bi("Send it as “Authorization: Bearer” to https://api.raqmio.com/api/v1. The reference is at https://api.raqmio.com/api/v1/docs.", "أرسله في ترويسة “Authorization: Bearer” إلى https://api.raqmio.com/api/v1. والمرجع على https://api.raqmio.com/api/v1/docs."),
    ] },
    { h: bi("Help", "المساعدة"), list: [bi(`Something does not connect? Write to ${site.supportEmail}.`, `لم ينجح الربط؟ راسلنا على ${site.supportEmail}.`)] },
  ],
};
