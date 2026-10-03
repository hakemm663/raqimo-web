import { useApp } from "../../context/AppContext";
import { InboxNotification } from "../../types";

/** Where tapping a notification takes the owner: the invoice it is about,
 *  otherwise the screen that deals with it. */
export function useNotificationTarget() {
  const { invoices, setDetailInvoiceId, setActiveTab, setIsSubscriptionModalOpen, markNotificationAsRead } = useApp();
  return (n: InboxNotification) => {
    markNotificationAsRead(n.id);
    const d = n.data ?? {};
    const inv = d.invoice_id
      ? invoices.find((i) => i.id === d.invoice_id)
      : d.invoice_number
      ? invoices.find((i) => i.invoiceNumber === d.invoice_number)
      : undefined;
    if (inv || d.invoice_id) { setDetailInvoiceId(inv?.id ?? d.invoice_id); return; }
    if (n.type === "overdue_digest" || n.type === "overdue_alert" || n.type === "installment_due") { setActiveTab("invoices"); return; }
    if (n.type === "account_health") { setActiveTab("settings"); return; }
    if (n.type === "subscription_activated") { setIsSubscriptionModalOpen(true); return; }
    if (n.type === "weekly_digest") { setActiveTab("insights"); return; }
  };
}

export function timeAgo(iso: string, isAr: boolean) {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return isAr ? "الآن" : "now";
  const m = Math.floor(s / 60); if (m < 60) return isAr ? `منذ ${m} د` : `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return isAr ? `منذ ${h} س` : `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return isAr ? `منذ ${days} يوم` : `${days}d ago`;
  return new Date(iso).toLocaleDateString(isAr ? "ar-EG" : "en-GB", { day: "numeric", month: "short" });
}
