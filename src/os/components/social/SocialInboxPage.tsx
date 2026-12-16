import React, { useMemo, useState } from "react";
import {
  MessageSquare,
  Send,
  Sparkles,
  UserPlus,
  CheckSquare,
  ShieldCheck,
  ShieldOff,
  Clock,
  CheckCheck,
  Paperclip,
  StickyNote,
  FileText,
  Search,
  Instagram,
  PhoneCall,
  ShoppingBag,
  Handshake,
  Link2,
  AlertTriangle,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { SocialChannel } from "../../types/social";
import { isWhatsAppFreeformWindowOpen } from "../../services/metaIntegrationContract";
import { findDuplicateContact } from "../../utils/crmMetrics";

export const SocialInboxPage: React.FC = () => {
  const {
    data,
    todayISO,
    language,
    selectedConversationId,
    setSelectedConversationId,
    sendConversationMessage,
    updateConversationStatus,
    assignConversationEmployee,
    linkConversationToContact,
    toggleOptInStatus,
    createLeadFromConversation,
    createTaskFromConversation,
    openEntity,
    formatMoney,
  } = useWorkspace();

  const isAr = language === "ar";
  const [channelFilter, setChannelFilter] = useState<"all" | SocialChannel>("all");
  const [search, setSearch] = useState("");
  const [composerText, setComposerText] = useState("");
  const [internalNoteMode, setInternalNoteMode] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  const filteredConversations = useMemo(() => {
    return data.conversations.filter((c) => {
      if (channelFilter !== "all" && c.channel !== channelFilter) return false;
      if (
        search.trim() &&
        !c.customerName.toLowerCase().includes(search.toLowerCase()) &&
        !c.lastMessagePreview.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [channelFilter, data.conversations, search]);

  const activeConv =
    data.conversations.find((c) => c.id === selectedConversationId) || filteredConversations[0];

  const threadMessages = useMemo(
    () => (activeConv ? data.messages.filter((m) => m.conversationId === activeConv.id) : []),
    [activeConv, data.messages]
  );

  const linkedContact = activeConv?.contactId
    ? data.contacts.find((c) => c.id === activeConv.contactId)
    : undefined;
  const matchedContact = useMemo(() => {
    if (!activeConv || activeConv.contactId) return undefined;
    return (
      findDuplicateContact(
        {
          name: activeConv.customerName,
          email: "",
        },
        data.contacts
      ) ||
      data.contacts.find(
        (c) =>
          c.name.trim().toLowerCase() === activeConv.customerName.trim().toLowerCase() ||
          (c.phone && c.phone.replace(/\s+/g, "") === activeConv.customerHandle.replace(/\s+/g, ""))
      )
    );
  }, [activeConv, data.contacts]);
  const whatsappWindowOpen = activeConv
    ? activeConv.channel !== "whatsapp" || isWhatsAppFreeformWindowOpen(activeConv.whatsappWindowOpenUntil, todayISO)
    : true;
  const linkedDeal = activeConv?.dealId
    ? data.deals.find((d) => d.id === activeConv.dealId)
    : undefined;
  const linkedOrder = activeConv?.orderId
    ? data.orders.find((o) => o.id === activeConv.orderId)
    : undefined;
  const customerInvoices = linkedContact
    ? data.invoices.filter((i) => i.customerId === linkedContact.id)
    : [];

  const handleApplyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = data.whatsappTemplates.find((t) => t.id === tplId);
    if (!tpl || !activeConv) return;
    const unpaid = customerInvoices.find((i) => i.amount > i.paidAmount);
    const filled = tpl.bodyTemplate
      .replace("{{1}}", activeConv.customerName)
      .replace("{{2}}", unpaid?.number || linkedOrder?.orderNumber || "INV-2026-002")
      .replace("{{3}}", unpaid ? formatMoney(unpaid.amount - unpaid.paidAmount) : "Hassan Courier")
      .replace("{{4}}", "TRK-9042");
    setComposerText(filled);
  };

  const handleAIDraftReminder = () => {
    if (!activeConv) return;
    const unpaid = customerInvoices.find((i) => i.amount > i.paidAmount);
    if (unpaid) {
      setComposerText(
        isAr
          ? `أهلاً ${activeConv.customerName}، تذكير لطيف بخصوص الفاتورة ${unpaid.number} بمبلغ متبقٍ ${formatMoney(unpaid.amount - unpaid.paidAmount)}. هل نساعدك بإعادة إرسال رابط السداد؟`
          : `Hi ${activeConv.customerName}, friendly reminder regarding invoice ${unpaid.number} (${formatMoney(unpaid.amount - unpaid.paidAmount)} open). Let us know if you'd like the direct payment link!`
      );
    } else {
      setComposerText(
        isAr
          ? `أهلاً ${activeConv.customerName}، شكراً لتواصلك مع رقيمو! نؤكد متابعة استفسارك الآن وسنشاركك العرض خلال دقائق.`
          : `Hi ${activeConv.customerName}, thanks for reaching out to Raqimo! We are preparing your bundle & delivery details now.`
      );
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !composerText.trim()) return;
    const tpl = data.whatsappTemplates.find((t) => t.id === selectedTemplateId);
    const res = sendConversationMessage(activeConv.id, composerText, {
      isTemplate: Boolean(tpl && !internalNoteMode),
      templateName: tpl?.name,
      internalNote: internalNoteMode,
    });
    if (res.ok) {
      setComposerText("");
      setSelectedTemplateId("");
    }
  };

  const channelBadge = (ch: SocialChannel) => {
    if (ch === "whatsapp") {
      return (
        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10px] font-bold inline-flex items-center gap-1">
          <PhoneCall className="w-3 h-3" /> WhatsApp
        </span>
      );
    }
    if (ch === "instagram") {
      return (
        <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-400 text-[10px] font-bold inline-flex items-center gap-1">
          <Instagram className="w-3 h-3" /> Instagram
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-400 text-[10px] font-bold inline-flex items-center gap-1">
        <MessageSquare className="w-3 h-3" /> Messenger
      </span>
    );
  };

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <PageHeader
        icon={<MessageSquare className="w-5 h-5" />}
        breadcrumb={isAr ? "المبيعات والتواصل / صندوق الرسائل" : "Sales & Social / Social Inbox"}
        title={isAr ? "صندوق الرسائل الاجتماعي الموحد" : "Unified Social Inbox"}
        subtitle={
          isAr
            ? "محادثات WhatsApp Cloud API وInstagram وMessenger مرتبطة مباشرة بـ CRM والفواتير والمهام (محاكاة آمنة)."
            : "WhatsApp Business Cloud API, Instagram Professional & Facebook Messenger threads connected to CRM, Invoices, Orders & Tasks. Connect WhatsApp, Messenger and Instagram in Integrations."
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[600px]">
        {/* Left Column: Conversation List */}
        <div className="lg:col-span-4 rounded-3xl bg-[#0F0F0F] border border-white/5 p-3 flex flex-col space-y-3">
          <div className="flex items-center gap-2 bg-[#0A0A0A] border border-white/10 rounded-xl px-3 py-2">
            <Search className="w-3.5 h-3.5 text-white/50 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? "بحث بالاسم أو الرسالة..." : "Search threads..."}
              className="flex-1 bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
            {(["all", "whatsapp", "instagram", "messenger"] as const).map((ch) => (
              <button
                key={ch}
                onClick={() => setChannelFilter(ch)}
                className={`px-2.5 py-1 rounded-xl font-bold capitalize cursor-pointer shrink-0 ${
                  channelFilter === ch ? "bg-brand-gradient text-white" : "bg-white/5 text-white/60 hover:text-white"
                }`}
              >
                {ch}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto max-h-[500px]">
            {filteredConversations.map((c) => {
              const selected = activeConv?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedConversationId(c.id)}
                  className={`w-full text-start p-3 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                    selected
                      ? "bg-white/10 border-cyan-500/40"
                      : "bg-[#0A0A0A] border-white/5 hover:border-white/15"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{c.customerName}</span>
                    {c.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-cyan-500 text-white text-[10px] font-bold font-mono">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {channelBadge(c.channel)}
                    <span className="text-[10px] text-white/40 font-mono capitalize">{c.status.replace("_", " ")}</span>
                  </div>
                  <p className="text-[11px] text-white/60 line-clamp-2">{c.lastMessagePreview}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Column: Thread & Composer */}
        <div className="lg:col-span-5 rounded-3xl bg-[#0F0F0F] border border-white/5 flex flex-col overflow-hidden">
          {activeConv ? (
            <>
              <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white truncate">{activeConv.customerName}</h3>
                    {channelBadge(activeConv.channel)}
                  </div>
                  <p dir="ltr" className="text-[11px] text-white/50 font-mono w-fit">{activeConv.customerHandle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={isAr ? "تعيين الموظف للمحادثة" : "Assign employee to conversation"}
                    value={activeConv.assignedEmployeeId || ""}
                    onChange={(e) => assignConversationEmployee(activeConv.id, e.target.value)}
                    className="px-2.5 py-1 rounded-xl bg-[#0A0A0A] border border-white/10 text-[11px] text-white focus:outline-none"
                  >
                    <option value="">{isAr ? "غير معين" : "Unassigned"}</option>
                    {data.employees
                      .filter((emp) => emp.employmentStatus !== "Archived")
                      .map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {isAr ? emp.nameAr : emp.name}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label={isAr ? "حالة المحادثة" : "Conversation status"}
                    value={activeConv.status}
                    onChange={(e) => updateConversationStatus(activeConv.id, e.target.value as any)}
                    className="px-2.5 py-1 rounded-xl bg-[#0A0A0A] border border-white/10 text-[11px] text-white focus:outline-none"
                  >
                    <option value="open">{isAr ? "مفتوحة" : "Open"}</option>
                    <option value="waiting_customer">{isAr ? "بانتظار العميل" : "Waiting Customer"}</option>
                    <option value="resolved">{isAr ? "محلولة" : "Resolved"}</option>
                  </select>
                </div>
              </div>

              {/* WhatsApp 24h Window & Opt-in notice */}
              {activeConv.channel === "whatsapp" && (
                <div
                  className={`px-4 py-2 border-b border-white/5 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                    whatsappWindowOpen ? "bg-emerald-500/5" : "bg-amber-500/10"
                  }`}
                >
                  <span className={`flex items-center gap-1.5 ${whatsappWindowOpen ? "text-emerald-400" : "text-amber-400 font-semibold"}`}>
                    {whatsappWindowOpen ? <Clock className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                    {whatsappWindowOpen
                      ? isAr
                        ? "نافذة خدمة الـ 24 ساعة نشطة · قوالب معتمدة متاحة"
                        : "24h Customer Service Window active · Approved templates ready"
                      : isAr
                      ? "انتهت نافذة الـ 24 ساعة — يلزم اختيار قالب معتمد من Meta"
                      : "24h Window Expired — Meta Approved Template Required"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleOptInStatus(activeConv.id)}
                    className={`px-2 py-0.5 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                      activeConv.optInStatus === "opted_in"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-rose-500/15 text-rose-400"
                    }`}
                  >
                    {activeConv.optInStatus === "opted_in" ? (
                      <>
                        <ShieldCheck className="w-3 h-3" /> Opted In
                      </>
                    ) : (
                      <>
                        <ShieldOff className="w-3 h-3" /> Opted Out
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px]">
                {threadMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.internalNote
                        ? "items-center"
                        : m.sender === "agent"
                        ? "items-end"
                        : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs space-y-1 ${
                        m.internalNote
                          ? "bg-amber-500/10 border border-amber-500/30 text-amber-400"
                          : m.sender === "agent"
                          ? "bg-brand-gradient text-white"
                          : "bg-[#0A0A0A] border border-white/10 text-white"
                      }`}
                    >
                      {m.isTemplate && (
                        <div className="text-[10px] font-mono opacity-80 flex items-center gap-1">
                          <FileText className="w-3 h-3" /> Template: {m.templateName}
                        </div>
                      )}
                      {m.internalNote && (
                        <div className="text-[10px] font-bold flex items-center gap-1">
                          <StickyNote className="w-3 h-3" /> {isAr ? "ملاحظة داخلية للفريق" : "Internal Team Note"}
                        </div>
                      )}
                      <p className="leading-relaxed">{m.text}</p>
                      {m.attachment && (
                        <div className="mt-1 px-2 py-1 rounded-lg bg-black/20 text-[10px] flex items-center gap-1">
                          <Paperclip className="w-3 h-3" /> {m.attachment.name} ({m.attachment.sizeLabel})
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-1 text-[9px] opacity-70 font-mono">
                        <span>{m.timestamp.slice(11, 16)}</span>
                        {m.deliveryStatus && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Composer Toolbar & Form */}
              <form onSubmit={handleSend} className="p-3 border-t border-white/10 bg-[#0A0A0A] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => handleApplyTemplate(e.target.value)}
                    className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-xl bg-[#0F0F0F] border border-white/10 text-[11px] text-white focus:outline-none"
                  >
                    <option value="">
                      {isAr ? "اختر قالب واتساب معتمد..." : "Insert Approved Template..."}
                    </option>
                    {data.whatsappTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.status})
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={handleAIDraftReminder}
                    className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isAr ? "مسودة AI" : "AI Draft"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInternalNoteMode((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer border ${
                      internalNoteMode
                        ? "bg-amber-500/20 border-amber-500/40 text-amber-400"
                        : "bg-white/5 border-white/10 text-white/60"
                    }`}
                  >
                    <StickyNote className="w-3 h-3" />
                    <span>{isAr ? "ملاحظة" : "Note"}</span>
                  </button>
                </div>

                {!whatsappWindowOpen && !internalNoteMode && !selectedTemplateId && (
                  <p className="text-[10px] text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>
                      {isAr
                        ? "اختر قالب واتساب معتمد للإرسال خارج نافذة 24 ساعة أو بدّل لوضع الملاحظة الداخلية."
                        : "Select an approved WhatsApp template to reply outside the 24h window, or switch to Note."}
                    </span>
                  </p>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder={
                      internalNoteMode
                        ? isAr
                          ? "اكتب ملاحظة داخلية لا يراها العميل..."
                          : "Write an internal team note..."
                        : isAr
                        ? "اكتب ردك للعميل..."
                        : "Write reply to customer..."
                    }
                    className="flex-1 bg-[#0F0F0F] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      !composerText.trim() ||
                      (!internalNoteMode &&
                        activeConv.channel === "whatsapp" &&
                        (!whatsappWindowOpen && !selectedTemplateId || activeConv.optInStatus === "opted_out"))
                    }
                    className="px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Send className="w-3.5 h-3.5 rtl:rotate-180" />
                    <span>{isAr ? "إرسال" : "Send"}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-white/50 p-8">
              {isAr ? "اختر محادثة من القائمة." : "Select a conversation from the left."}
            </div>
          )}
        </div>

        {/* Right Column: Linked CRM, Invoices, Orders & Quick Actions */}
        <div className="lg:col-span-3 rounded-3xl bg-[#0F0F0F] border border-white/5 p-4 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-white/50">
            {isAr ? "سياق العميل و CRM" : "Customer & CRM Context"}
          </h4>

          {activeConv ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-2">
                <p className="font-bold text-white">{activeConv.customerName}</p>
                <p dir="ltr" className="text-[11px] text-white/50 font-mono w-fit">{activeConv.customerHandle}</p>
                <div className="flex flex-wrap gap-1">
                  {activeConv.tags.map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-lg bg-white/5 text-[10px] text-white/70">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {/* Existing Contact Identification & Linking */}
              {linkedContact ? (
                <button
                  type="button"
                  onClick={() => openEntity("contact", linkedContact.id)}
                  className="w-full p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 hover:border-emerald-500/50 text-start space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Link2 className="w-3 h-3" /> {isAr ? "عميل مرتبط" : "Linked Contact"}
                    </span>
                    <span className="text-[10px] text-white/60">{linkedContact.customerType}</span>
                  </div>
                  <p className="font-bold text-white truncate">{linkedContact.name}</p>
                  <p className="text-[10px] text-white/60 font-mono truncate">{linkedContact.phone || linkedContact.email}</p>
                </button>
              ) : matchedContact ? (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                  <p className="text-[11px] font-bold text-amber-400">
                    {isAr ? "تم اكتشاف جهة اتصال مطابقة:" : "Existing Contact Match Found:"}
                  </p>
                  <p className="text-xs font-bold text-white">{matchedContact.name}</p>
                  <button
                    type="button"
                    onClick={() => linkConversationToContact(activeConv.id, matchedContact.id)}
                    className="w-full py-1.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/30 text-amber-400 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>{isAr ? "ربط جهة الاتصال الحالية" : "Link Existing Contact"}</span>
                  </button>
                </div>
              ) : null}

              {/* Actions connecting Social -> CRM / Tasks */}
              <div className="space-y-2">
                {!activeConv.leadId ? (
                  <button
                    onClick={() => createLeadFromConversation(activeConv.id)}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isAr ? "إنشاء عميل محتمل CRM" : "Create CRM Lead"}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => openEntity("lead", activeConv.leadId!)}
                    className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{isAr ? "فتح سجل العميل المحتمل" : "View Linked Lead"}</span>
                  </button>
                )}

                <button
                  onClick={() => createTaskFromConversation(activeConv.id)}
                  className="w-full py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isAr ? "إنشاء مهمة متابعة" : "Create Follow-up Task"}</span>
                </button>
              </div>

              {linkedDeal && (
                <button
                  onClick={() => openEntity("deal", linkedDeal.id)}
                  className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 hover:border-cyan-500/30 text-start space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] text-white/50">
                    <span className="flex items-center gap-1">
                      <Handshake className="w-3.5 h-3.5 text-cyan-400" /> Deal
                    </span>
                    <span className="text-emerald-400 font-mono font-bold">{formatMoney(linkedDeal.value)}</span>
                  </div>
                  <p className="font-bold text-white truncate">{linkedDeal.title}</p>
                  <p className="text-[10px] text-cyan-400">{linkedDeal.stage}</p>
                </button>
              )}

              {linkedOrder && (
                <button
                  onClick={() => openEntity("order", linkedOrder.id)}
                  className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 hover:border-cyan-500/30 text-start space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] text-white/50">
                    <span className="flex items-center gap-1">
                      <ShoppingBag className="w-3.5 h-3.5 text-amber-400" /> Order
                    </span>
                    <span className="font-mono font-bold text-white">{formatMoney(linkedOrder.totalUSD)}</span>
                  </div>
                  <p className="font-bold text-white">{linkedOrder.orderNumber}</p>
                  <p className="text-[10px] text-amber-400">{linkedOrder.status}</p>
                </button>
              )}

              {customerInvoices.length > 0 && (
                <div className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 space-y-2">
                  <p className="text-[11px] font-bold text-white/60 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-rose-400" />
                    {isAr ? "الفواتير المرتبطة" : "Customer Invoices"}
                  </p>
                  {customerInvoices.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between text-[11px]">
                      <span className="font-mono text-white/80">{inv.number}</span>
                      <span className={inv.amount > inv.paidAmount ? "text-rose-400 font-mono font-bold" : "text-emerald-400 font-mono"}>
                        {inv.amount > inv.paidAmount ? `Due ${formatMoney(inv.amount - inv.paidAmount)}` : "Paid"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
