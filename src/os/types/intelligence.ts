import { NavSectionId } from "./shared";
import { DemoConnectionState } from "./social";

export type AIProviderId = "openai" | "anthropic" | "gemini";

export interface AIProviderConnection {
  id: AIProviderId;
  name: string;
  models: string[];
  defaultModel: string;
  connectionState: DemoConnectionState;
  maskedKeyHint?: string;
  lastSuccessfulRequest?: string;
  demoRequestsToday: number;
  errorMessage?: string;
}

export type ActionApprovalLevel = 1 | 2 | 3 | 4;

export type AgentRoleTemplate =
  | "AI Business Manager"
  | "AI Accountant"
  | "AI Sales Manager"
  | "AI Customer Support"
  | "AI Marketing Manager"
  | "AI HR Assistant"
  | "AI Operations Manager"
  | "AI Inventory Manager"
  | "AI Project Manager"
  | "Custom Agent";

export interface ToolDefinition {
  id: string;
  module: "crm" | "tasks" | "finance" | "social" | "hr" | "inventory" | "analytics";
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  approvalLevel: ActionApprovalLevel;
}

export interface AIAgent {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  avatarInitials: string;
  providerId: AIProviderId;
  model: string;
  roleTemplate: AgentRoleTemplate;
  systemInstructions: string;
  objectives: string[];
  communicationStyle: "Executive" | "Friendly" | "Concise" | "Analytical";
  preferredLanguage: "en" | "ar" | "bilingual";
  enabledModules: string[];
  allowedToolIds: string[];
  requireHumanApprovalForLevel3: boolean;
  dailyActionLimit: number;
  active: boolean;
}

export interface ProposedAgentAction {
  id: string;
  toolId: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  rationaleEn?: string;
  rationaleAr?: string;
  affectedRecords?: string[];
  executionError?: string;
  approvalLevel: ActionApprovalLevel;
  status: "proposed" | "approved" | "rejected" | "executed" | "blocked";
  payload: Record<string, string | number | boolean>;
  targetSection?: NavSectionId;
}

export interface AIExecutionRecord {
  id: string;
  agentId: string;
  providerId: AIProviderId;
  model: string;
  prompt: string;
  toolId: string;
  status: "approved_executed" | "rejected" | "blocked_restricted" | "failed";
  resultSummary: string;
  timestamp: string;
}

export interface AIAssistantMessage {
  id: string;
  sender: "user" | "assistant";
  agentId: string;
  text: string;
  timestamp: string;
  proposals?: ProposedAgentAction[];
  errorText?: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: "Messaging" | "AI" | "ERP & Commerce" | "Payments & Accounting" | "Maps & Storage" | "Developer";
  descriptionEn: string;
  descriptionAr: string;
  capabilities: string[];
  connectionState: DemoConnectionState;
  requiredPermissions: string[];
  connectedAccountLabel?: string;
  lastSyncAt?: string;
  errorNote?: string;
  docsUrl: string;
}

export interface RestApiConfig {
  id: string;
  name: string;
  baseUrl: string;
  method: "GET" | "POST" | "PUT";
  endpointPath: string;
  authMethod: "Bearer Token (Server Secret Ref)" | "API Key Header (Masked)" | "OAuth 2.0 (Backend)";
  secretRefName: string;
  lastTestStatus?: number;
  lastResponsePreview?: string;
}

export interface WebhookConfig {
  id: string;
  name: string;
  endpointUrl: string;
  events: string[];
  signingSecretConfigured: boolean;
  active: boolean;
  deliveries: Array<{
    id: string;
    event: string;
    status: "success" | "failed";
    statusCode: number;
    timestamp: string;
    payloadPreview: string;
  }>;
}

export interface SyncRule {
  id: string;
  sourceSystem: string;
  destinationSystem: string;
  entity: string;
  direction: "one_way" | "bidirectional";
  frequency: "Realtime Webhook" | "Every 15 mins" | "Hourly" | "Daily";
  conflictResolution: "Source Wins" | "Destination Wins" | "Manual Review";
  fieldMappingCount: number;
  enabled: boolean;
  lastRunAt?: string;
}
