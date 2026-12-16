import { WorkspaceSnapshot } from "../services/workspaceSeed";
import { AIAgent, ProposedAgentAction, ToolDefinition } from "../types/intelligence";
import { ActionPermission, ModuleKey, RoleDefinition } from "../types/hr";
import { NavSectionId } from "../types/shared";
import { hasRolePermission } from "./hrMetrics";
import { getProductAvailableStock } from "./operationsMetrics";

export const TOOL_REGISTRY: ToolDefinition[] = [
  {
    id: "crm_find_stale_leads",
    module: "crm",
    nameEn: "Identify High-Potential Inactive Leads",
    nameAr: "تحديد العملاء المحتملين دون نشاط حديث",
    descriptionEn: "Scans leads with score >= 75 and no activity in 5+ days.",
    descriptionAr: "يفحص العملاء المحتملين بتقييم مرتفع دون متابعة مؤخراً.",
    approvalLevel: 1,
  },
  {
    id: "crm_create_deal_followup",
    module: "crm",
    nameEn: "Prepare Deal Follow-up Tasks",
    nameAr: "تجهيز مهام متابعة للصفقات المفتوحة",
    descriptionEn: "Creates a pending CRM follow-up synced with Tasks for open deals.",
    descriptionAr: "ينشئ متابعة مجدولة مرتبطة بصفقة مفتوحة ومهام الفريق.",
    approvalLevel: 2,
  },
  {
    id: "finance_prepare_invoice_reminders",
    module: "finance",
    nameEn: "Draft Overdue Invoice Reminders",
    nameAr: "صياغة تذكيرات الفواتير المتأخرة",
    descriptionEn: "Prepares polite WhatsApp/Email reminders for unpaid invoices.",
    descriptionAr: "يجهز مسودات تذكير مهذبة للفواتير المستحقة.",
    approvalLevel: 2,
  },
  {
    id: "social_send_reminder_message",
    module: "social",
    nameEn: "Send Customer WhatsApp Reminder",
    nameAr: "إرسال رسالة تذكير للعميل عبر واتساب",
    descriptionEn: "Sends an approved reminder message to opted-in customer conversations.",
    descriptionAr: "يرسل رسالة تذكير معتمدة للعميل بعد موافقة المسؤول.",
    approvalLevel: 3,
  },
  {
    id: "ops_create_restock_adjustment",
    module: "inventory",
    nameEn: "Replenish Low-Stock Inventory",
    nameAr: "إعادة تزويد المخزون المنخفض",
    descriptionEn: "Records a purchase receipt stock movement to bring low SKUs above threshold.",
    descriptionAr: "يسجل حركة توريد مخزنية لرفع الكمية فوق حد إعادة الطلب.",
    approvalLevel: 3,
  },
  {
    id: "tasks_assign_overdue_escalation",
    module: "tasks",
    nameEn: "Create Priority Execution Task",
    nameAr: "إنشاء مهمة تنفيذ ذات أولوية",
    descriptionEn: "Creates and assigns a task inside Workspace Projects.",
    descriptionAr: "ينشئ ويعيّن مهمة جديدة داخل مشاريع مساحة العمل.",
    approvalLevel: 2,
  },
  {
    id: "hr_approve_pending_leave",
    module: "hr",
    nameEn: "Approve Employee Leave Request",
    nameAr: "اعتماد طلب إجازة موظف",
    descriptionEn: "Approves a pending leave request and updates availability.",
    descriptionAr: "يعتمد طلب إجازة معلق ويحدّث جاهزية الموظف.",
    approvalLevel: 3,
  },
  {
    id: "restricted_delete_records",
    module: "crm",
    nameEn: "Bulk Delete Workspace Records",
    nameAr: "حذف جماعي للسجلات",
    descriptionEn: "Restricted level-4 destructive operation blocked from autonomous AI.",
    descriptionAr: "عملية حساسة من المستوى الرابع محظورة عن التنفيذ التلقائي.",
    approvalLevel: 4,
  },
];

export function canAgentExecuteTool(
  agent: AIAgent | undefined,
  toolId: string,
  userRole: RoleDefinition | undefined
): { allowed: boolean; reason?: string } {
  if (!agent || !agent.active) {
    return { allowed: false, reason: "Selected AI agent is inactive or missing." };
  }
  const tool = TOOL_REGISTRY.find((t) => t.id === toolId);
  if (!tool) {
    return { allowed: false, reason: "Unknown tool action." };
  }
  if (tool.approvalLevel === 4) {
    return {
      allowed: false,
      reason: "Level 4 Restricted operations cannot be executed by AI agents.",
    };
  }
  if (!agent.allowedToolIds.includes(toolId)) {
    return {
      allowed: false,
      reason: `Agent "${agent.name}" does not have "${tool.nameEn}" enabled in its tool policy.`,
    };
  }

  const moduleMap: Record<ToolDefinition["module"], ModuleKey> = {
    crm: "crm",
    tasks: "tasks",
    finance: "finance",
    social: "social",
    hr: "hr",
    inventory: "operations",
    analytics: "command_center",
  };
  const mod = moduleMap[tool.module];
  const requiredAction: ActionPermission = tool.approvalLevel >= 3 ? "approve" : tool.approvalLevel === 2 ? "create" : "view";
  if (!hasRolePermission(userRole, mod, requiredAction)) {
    return {
      allowed: false,
      reason: `Current role "${userRole?.nameEn || "Unknown"}" lacks "${requiredAction}" permission in "${mod}".`,
    };
  }

  return { allowed: true };
}

export function getContextualQuickPrompts(activeSection: NavSectionId, isAr: boolean): string[] {
  if (activeSection.startsWith("hr-")) {
    return isAr
      ? [
          "لخص حالة الفريق وطلبات الإجازة المعلقة",
          "ما هي أولويات العمل وتوافر الموظفين اليوم؟",
          "راجع الفواتير والمخزون في ملخص سريع",
        ]
      : [
          "Summarize business health & pending HR leave requests",
          "What urgent overdue invoices & low stock alerts exist?",
          "Prepare deal follow-up and review open work",
        ];
  }
  if (activeSection.startsWith("ops-") || activeSection === "products") {
    return isAr
      ? [
          "افحص المخزون المنخفض والشحنات المتأخرة",
          "أعطني ملخص الأعمال والفواتير المستحقة",
          "جهّز متابعة للصفقات المفتوحة",
        ]
      : [
          "Check low stock alerts & delayed deliveries",
          "Give me a full business summary with actions",
          "What are the urgent overdue invoices today?",
        ];
  }
  if (activeSection.startsWith("crm-") || activeSection.startsWith("social-")) {
    return isAr
      ? [
          "جهّز متابعة للصفقات المفتوحة اليوم",
          "أرسل تذكير دفع للفواتير المستحقة عبر واتساب",
          "لخص وضع الأعمال بالكامل مع إجراءات مقترحة",
        ]
      : [
          "Prepare deal follow-up for active CRM deals",
          "Draft reminder for overdue invoice & WhatsApp inbox",
          "Give me a full business summary with actions",
        ];
  }
  return isAr
    ? [
        "لخص وضع الأعمال اليوم واقترح أهم الإجراءات",
        "ما أهم الفواتير المتأخرة والمخزون المنخفض اليوم؟",
        "جهّز متابعة للصفقات وطلبات الإجازة",
      ]
    : [
        "Give me a business summary with proposed actions",
        "What are the urgent overdue invoices & low stock alerts?",
        "Prepare deal follow-up and review pending HR leave",
      ];
}

export function buildAgentProposalsForPrompt(
  prompt: string,
  snapshot: WorkspaceSnapshot,
  todayISO: string,
  isAr: boolean
): { reply: string; proposals: ProposedAgentAction[] } {
  const q = prompt.toLowerCase();
  const proposals: ProposedAgentAction[] = [];

  const overdueInvoices = snapshot.invoices.filter(
    (i) => i.status !== "cancelled" && i.amount > i.paidAmount
  );
  const lowStock = snapshot.catalog.filter(
    (p) => p.kind === "physical" && p.trackStock && getProductAvailableStock(p.id, snapshot.inventory).available <= p.reorderThreshold
  );
  const delayedDeliveries = snapshot.deliveries.filter((d) => d.status === "Delayed");
  const dealsWithoutFollowUp = snapshot.deals.filter(
    (d) =>
      d.stage !== "Won" &&
      d.stage !== "Lost" &&
      !snapshot.activities.some((a) => a.dealId === d.id && a.status !== "completed")
  );
  const pendingLeaves = snapshot.leaveRequests.filter((l) => l.status === "pending");
  const overdueTasks = snapshot.tasks.filter(
    (t) => !t.parentTaskId && t.status !== "Done" && t.status !== "Cancelled" && t.dueDate < todayISO
  );

  const isSummaryRequest =
    q.includes("summary") ||
    q.includes("brief") ||
    q.includes("health") ||
    q.includes("status") ||
    q.includes("overview") ||
    q.includes("ملخص") ||
    q.includes("تقرير");

  // Invoice / overdue reminder prompt
  if (
    isSummaryRequest ||
    q.includes("invoice") ||
    q.includes("overdue") ||
    q.includes("فاتور") ||
    q.includes("متأخر") ||
    q.includes("urgent") ||
    q.includes("أهم") ||
    q.includes("important")
  ) {
    if (overdueInvoices.length > 0) {
      const inv = overdueInvoices[0];
      const cust = snapshot.contacts.find((c) => c.id === inv.customerId);
      const owed = inv.amount - inv.paidAmount;
      proposals.push({
        id: `prop_inv_${inv.id}`,
        toolId: "social_send_reminder_message",
        titleEn: `Send polite payment reminder to ${cust?.name || "Customer"}`,
        titleAr: `إرسال تذكير دفع مهذب إلى ${cust?.name || "العميل"}`,
        summaryEn: `Invoice ${inv.number} has $${owed.toLocaleString()} open balance. Posts approved WhatsApp utility reminder & logs audit trail.`,
        summaryAr: `الفاتورة ${inv.number} متبقي عليها $${owed.toLocaleString()}. سيتم إرسال قالب واتساب معتمد وتسجيله في التدقيق.`,
        rationaleEn: `Collecting ${inv.number} improves cash flow by $${owed.toLocaleString()} and customer ${cust?.name || "record"} is opted in.`,
        rationaleAr: `تحصيل الفاتورة ${inv.number} يرفع التدفق النقدي بمقدار $${owed.toLocaleString()} مع توفر موافقة العميل.`,
        affectedRecords: [inv.number, cust?.name || inv.customerId, "WhatsApp Inbox"],
        approvalLevel: 3,
        status: "proposed",
        payload: { invoiceId: inv.id, customerId: inv.customerId, amountOwed: owed },
        targetSection: "social-inbox",
      });
    }
  }

  // Deals without follow-ups
  if (
    isSummaryRequest ||
    q.includes("deal") ||
    q.includes("follow") ||
    q.includes("lead") ||
    q.includes("صفق") ||
    q.includes("متابع") ||
    q.includes("urgent") ||
    q.includes("important")
  ) {
    const deal = dealsWithoutFollowUp[0] || snapshot.deals.find((d) => d.stage !== "Won" && d.stage !== "Lost");
    if (deal) {
      proposals.push({
        id: `prop_deal_${deal.id}`,
        toolId: "crm_create_deal_followup",
        titleEn: `Schedule follow-up for "${deal.title}"`,
        titleAr: `جدولة متابعة للصفقة "${deal.title}"`,
        summaryEn: `Creates a follow-up activity + synced Workspace task assigned to the deal owner.`,
        summaryAr: `ينشئ متابعة ومهمة متزامنة لمسؤول الصفقة.`,
        rationaleEn: `Deal value is $${deal.value.toLocaleString()} in "${deal.stage}" stage with no active pending follow-up.`,
        rationaleAr: `قيمة الصفقة $${deal.value.toLocaleString()} في مرحلة "${deal.stage}" وتحتاج خطوة متابعة مجدولة.`,
        affectedRecords: [deal.title, "CRM Follow-ups", "Workspace Tasks"],
        approvalLevel: 2,
        status: "proposed",
        payload: { dealId: deal.id, title: `Follow-up: ${deal.title}` },
        targetSection: "crm-followups",
      });
    }
  }

  // Inventory / stock replenishment
  if (
    isSummaryRequest ||
    q.includes("stock") ||
    q.includes("inventory") ||
    q.includes("replenish") ||
    q.includes("مخزون") ||
    q.includes("urgent") ||
    q.includes("important")
  ) {
    if (lowStock.length > 0) {
      const item = lowStock[0];
      const avail = getProductAvailableStock(item.id, snapshot.inventory).available;
      proposals.push({
        id: `prop_stock_${item.id}`,
        toolId: "ops_create_restock_adjustment",
        titleEn: `Replenish ${item.name} (+15 units)`,
        titleAr: `تزويد مخزون ${item.nameAr} (+15 وحدة)`,
        summaryEn: `Available stock (${avail}) is at or below threshold (${item.reorderThreshold}). Adds a traceable purchase receipt.`,
        summaryAr: `المتاح (${avail}) وصل إلى حد إعادة الطلب (${item.reorderThreshold}). يسجل حركة توريد قابلة للتتبع.`,
        rationaleEn: `Prevents stockout risk on new confirmed sales orders for SKU ${item.sku}.`,
        rationaleAr: `يمنع نفاد المخزون عند تأكيد طلبات جديدة للصنف ${item.sku}.`,
        affectedRecords: [item.sku, item.name, "Inventory Ledger"],
        approvalLevel: 3,
        status: "proposed",
        payload: { productId: item.id, quantity: 15 },
        targetSection: "ops-inventory",
      });
    }
  }

  // Deliveries
  if (q.includes("deliver") || q.includes("delay") || q.includes("توصيل") || q.includes("تأخير")) {
    if (delayedDeliveries.length > 0) {
      const del = delayedDeliveries[0];
      proposals.push({
        id: `prop_del_${del.id}`,
        toolId: "tasks_assign_overdue_escalation",
        titleEn: `Escalate delayed delivery ${del.trackingCode}`,
        titleAr: `متابعة الشحنة المتأخرة ${del.trackingCode}`,
        summaryEn: `Creates an urgent task to contact courier & update customer ETA (${del.city}).`,
        summaryAr: `ينشئ مهمة عاجلة للتواصل مع السائق وتحديث العميل.`,
        rationaleEn: `Shipment ${del.trackingCode} is marked Delayed; customer SLA protection requires proactive escalation.`,
        rationaleAr: `الشحنة ${del.trackingCode} متأخرة حالياً وتتطلب متابعة استباقية مع المندوب.`,
        affectedRecords: [del.trackingCode, "Workspace Tasks", "Deliveries"],
        approvalLevel: 2,
        status: "proposed",
        payload: { title: `Resolve delayed shipment ${del.trackingCode}`, deliveryId: del.id },
        targetSection: "ops-deliveries",
      });
    }
  }

  // HR leave approvals
  if (
    isSummaryRequest ||
    q.includes("hr") ||
    q.includes("leave") ||
    q.includes("employee") ||
    q.includes("موظف") ||
    q.includes("إجاز")
  ) {
    if (pendingLeaves.length > 0) {
      const lv = pendingLeaves[0];
      const emp = snapshot.employees.find((e) => e.id === lv.employeeId);
      proposals.push({
        id: `prop_leave_${lv.id}`,
        toolId: "hr_approve_pending_leave",
        titleEn: `Approve ${lv.daysCount}-day ${lv.type} leave for ${emp?.name || "Employee"}`,
        titleAr: `اعتماد إجازة (${lv.daysCount} يوم) للموظف ${emp?.nameAr || ""}`,
        summaryEn: `Updates leave status to Approved and recalculates team availability.`,
        summaryAr: `يعتمد طلب الإجازة ويحدّث جاهزية الفريق في التخطيط.`,
        rationaleEn: `Pending leave (${lv.startDate} → ${lv.endDate}) impacts staffing capacity and task assignment planning.`,
        rationaleAr: `طلب الإجازة المعلق (${lv.startDate} → ${lv.endDate}) يؤثر على توزيع المهام وجاهزية الفريق.`,
        affectedRecords: [emp?.name || lv.employeeId, "HR Leave Queue", "Workload"],
        approvalLevel: 3,
        status: "proposed",
        payload: { leaveId: lv.id },
        targetSection: "hr-leave",
      });
    }
  }

  // Fallback general briefing if nothing matched specifically
  if (proposals.length === 0) {
    const firstDeal = snapshot.deals.find((d) => d.stage !== "Won" && d.stage !== "Lost");
    if (firstDeal) {
      proposals.push({
        id: `prop_brief_${firstDeal.id}`,
        toolId: "crm_create_deal_followup",
        titleEn: `Create next-step follow-up for "${firstDeal.title}"`,
        titleAr: `إنشاء متابعة تالية لصفقة "${firstDeal.title}"`,
        summaryEn: `Keeps $${firstDeal.value.toLocaleString()} pipeline opportunity moving forward.`,
        summaryAr: `يضمن متابعة فرصة بقيمة $${firstDeal.value.toLocaleString()}.`,
        rationaleEn: `Proactive cadence on open deals raises conversion probability.`,
        rationaleAr: `المتابعة المنتظمة ترفع احتمالية إغلاق الصفقة بنجاح.`,
        affectedRecords: [firstDeal.title, "CRM Follow-ups"],
        approvalLevel: 2,
        status: "proposed",
        payload: { dealId: firstDeal.id, title: `Next step: ${firstDeal.title}` },
        targetSection: "crm-followups",
      });
    }
  }

  const totalCollectedUSD = snapshot.invoices
    .filter((i) => i.status !== "cancelled")
    .reduce((s, i) => s + Number(i.paidAmount || 0), 0);
  const totalOutstandingUSD = overdueInvoices.reduce(
    (s, i) => s + Math.max(0, i.amount - i.paidAmount),
    0
  );

  const reply = isAr
    ? `ملخص مساحة العمل المصرح به: تم تحصيل $${totalCollectedUSD.toLocaleString()}، ويوجد ${overdueInvoices.length} فواتير مفتوحة بقيمة $${totalOutstandingUSD.toLocaleString()}، و${overdueTasks.length} مهام متأخرة، و${lowStock.length} منتجات منخفضة المخزون، و${delayedDeliveries.length} شحنة متأخرة، و${pendingLeaves.length} طلب إجازة بانتظار المراجعة. راجع المبررات والسجلات المتأثرة أدناه قبل الاعتماد:`
    : `Authorized workspace summary: $${totalCollectedUSD.toLocaleString()} collected, ${overdueInvoices.length} open invoice(s) totaling $${totalOutstandingUSD.toLocaleString()}, ${overdueTasks.length} overdue task(s), ${lowStock.length} low-stock SKU(s), ${delayedDeliveries.length} delayed delivery(s), and ${pendingLeaves.length} pending leave request(s). Review rationale and affected records below before approving:`;

  return { reply, proposals };
}
