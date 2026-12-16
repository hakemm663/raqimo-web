export type SocialChannel = "whatsapp" | "messenger" | "instagram";

export type DemoConnectionState =
  | "demo_connected"
  | "real_connection_required"
  | "not_configured"
  | "permission_missing"
  | "error";

export interface SocialAccount {
  id: string;
  channel: SocialChannel;
  accountName: string;
  handleOrNumber: string;
  accountType: string;
  connectionState: DemoConnectionState;
  permissions: string[];
  lastSyncAt: string;
  noteEn: string;
  noteAr: string;
}

export type ConversationStatus = "open" | "waiting_customer" | "resolved";
export type ConversationPriority = "low" | "normal" | "high" | "urgent";

export type MessageDeliveryStatus = "sending" | "sent" | "delivered" | "read" | "failed";

export interface MessageItem {
  id: string;
  conversationId: string;
  sender: "customer" | "agent" | "system";
  senderName: string;
  text: string;
  timestamp: string;
  isTemplate?: boolean;
  templateName?: string;
  deliveryStatus?: MessageDeliveryStatus;
  attachment?: {
    name: string;
    kind: "image" | "document";
    sizeLabel: string;
  };
  internalNote?: boolean;
}

export interface Conversation {
  id: string;
  channel: SocialChannel;
  socialAccountId: string;
  customerName: string;
  customerHandle: string;
  contactId?: string;
  companyId?: string;
  leadId?: string;
  dealId?: string;
  orderId?: string;
  assignedEmployeeId?: string;
  status: ConversationStatus;
  priority: ConversationPriority;
  unreadCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  optInStatus: "opted_in" | "opted_out" | "pending";
  whatsappWindowOpenUntil?: string;
  tags: string[];
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  category: "UTILITY" | "MARKETING" | "AUTHENTICATION";
  status: "APPROVED" | "PENDING" | "REJECTED";
  language: "en" | "ar";
  bodyTemplate: string;
  variables: string[];
}

export interface AutomatedReminderRule {
  id: string;
  nameEn: string;
  nameAr: string;
  triggerType:
    | "unpaid_invoice"
    | "overdue_invoice"
    | "order_confirmation"
    | "delivery_update"
    | "appointment_reminder"
    | "followup_due";
  channel: SocialChannel;
  templateId?: string;
  enabled: boolean;
  requireApproval: boolean;
  optInRequired: boolean;
  scheduleLabel: string;
  lastRunAt?: string;
}

export interface SocialCampaign {
  id: string;
  name: string;
  objective: string;
  channel: SocialChannel;
  status: "Active" | "Scheduled" | "Paused" | "Completed";
  budgetUSD: number;
  leadsGenerated: number;
  revenueAttributedUSD: number;
  targetAudience: string;
  associatedProductIds: string[];
  startDate: string;
  endDate: string;
}

export type SocialPostStatus = "draft" | "pending_approval" | "scheduled" | "published" | "failed";

export interface SocialPost {
  id: string;
  socialAccountId: string;
  channel: "messenger" | "instagram";
  campaignId?: string;
  caption: string;
  hashtags: string[];
  mediaType: "image" | "video" | "carousel";
  mediaLabel: string;
  scheduledAt: string;
  status: SocialPostStatus;
  approvedBy?: string;
  reachEstimate: number;
  engagementCount: number;
  failureReason?: string;
}
