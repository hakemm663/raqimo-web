import React from "react";
import { useOptionalWorkspace } from "../../os/context/WorkspaceContext";
import { generateWhatsAppLink } from "../../utils/formatters";
import { requestInboxOpen, useWhatsAppConnected } from "./inboxRoute";

/**
 * "Message this customer on WhatsApp". With a connected WhatsApp channel it
 * opens the customer's chat in Raqimo's Social Inbox (logged and shared with
 * the team); without one it falls back to wa.me on the person's own device.
 */
export const WhatsAppChatLink: React.FC<{
  phone: string | null | undefined;
  customerId?: string | null;
  /** Prefilled text for the wa.me fallback only (the inbox composer starts empty). */
  text?: string;
  className?: string;
  isAr?: boolean;
  /** Content, or a function of where the button goes ("inbox" | "device"). */
  children: React.ReactNode | ((mode: "inbox" | "device") => React.ReactNode);
  "aria-label"?: string;
}> = ({ phone, customerId, text, className, isAr: isArProp, children, ...rest }) => {
  const ws = useOptionalWorkspace();
  const isAr = isArProp ?? ws?.language === "ar";
  const connected = useWhatsAppConnected(!!phone || !!customerId);
  const canInbox = connected === true && !!ws && !!ws.serverModules?.includes("crm");
  if (canInbox) {
    return (
      <button type="button" className={className} data-testid="wa-open-inbox"
        aria-label={rest["aria-label"] ?? (isAr ? "فتح المحادثة في صندوق المحادثات" : "Open chat in Social Inbox")}
        title={isAr ? "فتح المحادثة في صندوق المحادثات" : "Open chat in Social Inbox"}
        onClick={() => { requestInboxOpen({ customerId, phone }); ws!.setActiveSection("social-inbox"); }}>
        {typeof children === "function" ? children("inbox") : children}
      </button>
    );
  }
  if (!phone) return null;
  return (
    <a className={className} target="_blank" rel="noopener noreferrer" data-testid="wa-open-device" href={generateWhatsAppLink(phone, text ?? "")}
      aria-label={rest["aria-label"] ?? "WhatsApp"} title={isAr ? "يفتح واتساب على جهازك" : "Opens WhatsApp on your device"}>
      {typeof children === "function" ? children("device") : children}
    </a>
  );
};
