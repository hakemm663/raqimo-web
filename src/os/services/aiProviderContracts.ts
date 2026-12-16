import { AIProviderId, ActionApprovalLevel, ToolDefinition } from "../types/intelligence";
import { NavSectionId } from "../types/shared";

export interface JSONSchemaProperty {
  type: "string" | "number" | "boolean" | "integer";
  description: string;
  enum?: string[];
  minimum?: number;
}

export interface ProviderToolSchema {
  name: string;
  description: string;
  approvalLevel: ActionApprovalLevel;
  parameters: {
    type: "object";
    properties: Record<string, JSONSchemaProperty>;
    required: string[];
  };
}

export interface StructuredToolCall {
  callId: string;
  toolId: string;
  arguments: Record<string, string | number | boolean>;
  rationaleEn: string;
  rationaleAr: string;
  affectedRecords: string[];
}

export interface AIExecutionRequest {
  providerId: AIProviderId;
  model: string;
  agentId: string;
  systemInstructions: string;
  prompt: string;
  activeSection: NavSectionId;
  authorizedContextSummary: string;
  allowedTools: ProviderToolSchema[];
  idempotencyKey: string;
}

export interface AIExecutionResponse {
  ok: boolean;
  providerId: AIProviderId;
  model: string;
  replyText: string;
  toolCalls: StructuredToolCall[];
  usage?: { inputTokens: number; outputTokens: number };
  latencyMs: number;
  errorCode?: "RATE_LIMITED" | "UPSTREAM_TIMEOUT" | "AUTH_NOT_CONFIGURED" | "SCHEMA_INVALID" | "NETWORK_ERROR";
  errorMessage?: string;
}

export interface AIRetryPolicy {
  maxAttempts: number;
  initialDelayMs: number;
  backoffMultiplier: number;
  retryableStatusCodes: number[];
}

export interface AIProviderAdapter {
  readonly providerId: AIProviderId;
  readonly displayName: string;
  readonly serverEnvSecretName: string;
  readonly supportsNativeToolCalling: boolean;
  readonly supportsStructuredJsonOutput: boolean;
  readonly retryPolicy: AIRetryPolicy;
  execute(request: AIExecutionRequest): Promise<AIExecutionResponse>;
  validateToolCallSchema(call: StructuredToolCall, schema: ProviderToolSchema): { valid: boolean; error?: string };
}

export const DEFAULT_AI_RETRY_POLICY: AIRetryPolicy = {
  maxAttempts: 3,
  initialDelayMs: 600,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
};

export const AI_TOOL_JSON_SCHEMAS: Record<string, ProviderToolSchema> = {
  social_send_reminder_message: {
    name: "social_send_reminder_message",
    description: "Send an approved WhatsApp utility reminder template for an open invoice.",
    approvalLevel: 3,
    parameters: {
      type: "object",
      properties: {
        invoiceId: { type: "string", description: "Target invoice ID" },
        customerId: { type: "string", description: "Linked customer contact ID" },
        amountOwed: { type: "number", description: "Remaining balance in USD", minimum: 1 },
      },
      required: ["invoiceId", "customerId", "amountOwed"],
    },
  },
  crm_create_deal_followup: {
    name: "crm_create_deal_followup",
    description: "Create a scheduled CRM follow-up synced with Workspace Tasks.",
    approvalLevel: 2,
    parameters: {
      type: "object",
      properties: {
        dealId: { type: "string", description: "Target CRM deal ID" },
        title: { type: "string", description: "Follow-up summary title" },
      },
      required: ["dealId", "title"],
    },
  },
  ops_create_restock_adjustment: {
    name: "ops_create_restock_adjustment",
    description: "Record a traceable purchase receipt movement to replenish low-stock inventory.",
    approvalLevel: 3,
    parameters: {
      type: "object",
      properties: {
        productId: { type: "string", description: "Catalog physical product ID" },
        quantity: { type: "integer", description: "Units to add into warehouse stock", minimum: 1 },
      },
      required: ["productId", "quantity"],
    },
  },
  tasks_assign_overdue_escalation: {
    name: "tasks_assign_overdue_escalation",
    description: "Create an urgent task to escalate delayed delivery or operational bottleneck.",
    approvalLevel: 2,
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Escalation task title" },
        deliveryId: { type: "string", description: "Target delivery ID if applicable" },
      },
      required: ["title"],
    },
  },
  hr_approve_pending_leave: {
    name: "hr_approve_pending_leave",
    description: "Approve a pending employee leave request and recalculate team capacity.",
    approvalLevel: 3,
    parameters: {
      type: "object",
      properties: {
        leaveId: { type: "string", description: "Pending LeaveRequest ID" },
      },
      required: ["leaveId"],
    },
  },
};

export function validateToolCallAgainstSchema(
  toolId: string,
  payload: Record<string, string | number | boolean>
): { valid: boolean; error?: string } {
  const schema = AI_TOOL_JSON_SCHEMAS[toolId];
  if (!schema) {
    return { valid: false, error: `No registered JSON schema for tool "${toolId}".` };
  }
  for (const reqKey of schema.parameters.required) {
    const val = payload[reqKey];
    if (val === undefined || val === null || val === "") {
      return { valid: false, error: `Missing required parameter "${reqKey}" for ${toolId}.` };
    }
  }
  for (const [key, prop] of Object.entries(schema.parameters.properties)) {
    const val = payload[key];
    if (val === undefined) continue;
    if ((prop.type === "number" || prop.type === "integer") && typeof val !== "number") {
      return { valid: false, error: `Parameter "${key}" must be a number.` };
    }
    if (prop.minimum !== undefined && typeof val === "number" && val < prop.minimum) {
      return { valid: false, error: `Parameter "${key}" must be >= ${prop.minimum}.` };
    }
    if (prop.type === "string" && typeof val !== "string") {
      return { valid: false, error: `Parameter "${key}" must be a string.` };
    }
  }
  return { valid: true };
}

export interface ProviderSecurityDescriptor {
  providerId: AIProviderId;
  displayName: string;
  serverEnvSecretName: string;
  endpointHint: string;
  supportedModels: string[];
  securityInvariantEn: string;
  securityInvariantAr: string;
}

export const AI_PROVIDER_DESCRIPTORS: Record<AIProviderId, ProviderSecurityDescriptor> = {
  openai: {
    providerId: "openai",
    displayName: "OpenAI (Responses & Tool Calling)",
    serverEnvSecretName: "OPENAI_API_KEY",
    endpointHint: "Server proxy POST /api/v1/ai/openai/execute -> api.openai.com/v1/responses",
    supportedModels: ["gpt-4.1", "gpt-4o", "o3-mini"],
    securityInvariantEn: "Never expose OPENAI_API_KEY in frontend bundles or localStorage; route via NestJS backend gateway with rate limiting.",
    securityInvariantAr: "لا يُحفظ مفتاح OpenAI في المتصفح مطلقاً؛ يُمرّر عبر بوابة خادم NestJS مع حدود المعدل.",
  },
  anthropic: {
    providerId: "anthropic",
    displayName: "Anthropic Claude (Messages Tool Use)",
    serverEnvSecretName: "ANTHROPIC_API_KEY",
    endpointHint: "Server proxy POST /api/v1/ai/anthropic/execute -> api.anthropic.com/v1/messages",
    supportedModels: ["claude-sonnet-4", "claude-3-7-sonnet"],
    securityInvariantEn: "Requires x-api-key injected strictly server-side with strict JSON schema validation before human approval.",
    securityInvariantAr: "يُحقن مفتاح Anthropic على الخادم فقط مع التحقق الصارم من مخطط الأدوات قبل الاعتماد.",
  },
  gemini: {
    providerId: "gemini",
    displayName: "Google Gemini (@google/genai Function Calling)",
    serverEnvSecretName: "GEMINI_API_KEY",
    endpointHint: "Server proxy POST /api/v1/ai/gemini/execute -> @google/genai SDK",
    supportedModels: ["gemini-2.5-flash", "gemini-2.5-pro"],
    securityInvariantEn: "Uses server-side GEMINI_API_KEY via @google/genai SDK; browser sandbox uses deterministic local evaluator when key is unconfigured.",
    securityInvariantAr: "يستخدم GEMINI_API_KEY عبر خادم @google/genai؛ وفي العرض بدون خادم يعمل المحرك الحتمي بأمان.",
  },
};

export function createSandboxAdapter(providerId: AIProviderId): AIProviderAdapter {
  const desc = AI_PROVIDER_DESCRIPTORS[providerId];
  return {
    providerId,
    displayName: desc.displayName,
    serverEnvSecretName: desc.serverEnvSecretName,
    supportsNativeToolCalling: true,
    supportsStructuredJsonOutput: true,
    retryPolicy: DEFAULT_AI_RETRY_POLICY,
    async execute(request) {
      if (!request.prompt.trim()) {
        return {
          ok: false,
          providerId,
          model: request.model,
          replyText: "",
          toolCalls: [],
          latencyMs: 0,
          errorCode: "SCHEMA_INVALID",
          errorMessage: "Prompt cannot be empty.",
        };
      }
      return {
        ok: false,
        providerId,
        model: request.model,
        replyText: "",
        toolCalls: [],
        latencyMs: 12,
        errorCode: "AUTH_NOT_CONFIGURED",
        errorMessage: `Live external ${desc.displayName} API calls require ${desc.serverEnvSecretName} on the backend proxy. Client sandbox evaluator remains active.`,
      };
    },
    validateToolCallSchema(call) {
      return validateToolCallAgainstSchema(call.toolId, call.arguments);
    },
  };
}

export function isToolRegistered(toolId: string, tools: ToolDefinition[]): boolean {
  return tools.some((t) => t.id === toolId);
}
