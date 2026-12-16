import React, { useState } from "react";
import {
  Sparkles,
  Bot,
  Cpu,
  Zap,
  History,
  Plus,
  ShieldCheck,
  ShieldAlert,
  Play,
  CheckCircle2,
  X,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";
import { TOOL_REGISTRY } from "../../utils/intelligenceMetrics";
import { AgentRoleTemplate, AIProviderId } from "../../types/intelligence";

const ROLE_TEMPLATES: AgentRoleTemplate[] = [
  "AI Business Manager",
  "AI Accountant",
  "AI Sales Manager",
  "AI Customer Support",
  "AI Marketing Manager",
  "AI HR Assistant",
  "AI Operations Manager",
  "AI Inventory Manager",
  "AI Project Manager",
  "Custom Agent",
];

export const IntelligenceHubPage: React.FC = () => {
  const {
    data,
    language,
    createAgent,
    setAssistantOpen,
    setAssistantActiveAgentId,
    sendAssistantPrompt,
  } = useWorkspace();

  const isAr = language === "ar";
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [roleTemplate, setRoleTemplate] = useState<AgentRoleTemplate>("Custom Agent");
  const [providerId, setProviderId] = useState<AIProviderId>("gemini");
  const [instructions, setInstructions] = useState("");

  const handleCreateAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const prov = data.aiProviders.find((p) => p.id === providerId);
    createAgent({
      name: name.trim(),
      nameAr: name.trim(),
      description: instructions.trim() || `${roleTemplate} configured for Raqimo OS.`,
      avatarInitials: name.trim().slice(0, 2).toUpperCase(),
      providerId,
      model: prov?.defaultModel || "gemini-2.5-flash",
      roleTemplate,
      systemInstructions: instructions.trim() || "Follow workspace RBAC & ask approval before Level 3 mutations.",
      objectives: ["Monitor workspace tasks and alerts"],
      communicationStyle: "Executive",
      preferredLanguage: "bilingual",
      enabledModules: ["crm", "tasks", "finance", "social", "inventory"],
      allowedToolIds: ["crm_find_stale_leads", "crm_create_deal_followup", "finance_prepare_invoice_reminders"],
      requireHumanApprovalForLevel3: true,
      dailyActionLimit: 20,
      active: true,
    });
    setName("");
    setInstructions("");
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Sparkles className="w-5 h-5" />}
        breadcrumb={isAr ? "ذكاء رقيمو / مركز الوكلاء" : "Raqimo Intelligence / Agents Hub"}
        title={isAr ? "منشئ وكلاء الأعمال ومصفوفة الصلاحيات" : "AI Business Agents & Tool Guardrails"}
        subtitle={
          isAr
            ? "أنشئ وكلاء متخصصين من 10 قوالب أو بلغة طبيعية مع مصفوفة اعتماد من 4 مستويات (المستوى 4 محظور تلقائياً)."
            : "Configure specialized agents from 10 role templates or plain-language roles, governed by a 4-level Approval Matrix."
        }
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? "إنشاء وكيل ذكي" : "New AI Agent"}</span>
          </button>
        }
      />

      {/* Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.aiAgents.map((ag) => (
          <div key={ag.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-gradient text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {ag.avatarInitials}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{isAr ? ag.nameAr : ag.name}</h3>
                    <p className="text-[10px] font-mono text-cyan-400">{ag.roleTemplate}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                  Active
                </span>
              </div>
              <p className="text-xs text-white/65 leading-relaxed">{ag.description}</p>
              <div className="text-[10px] font-mono text-white/50">
                {ag.providerId} · {ag.model} · {ag.allowedToolIds.length} tools
              </div>
            </div>

            <button
              onClick={() => {
                setAssistantActiveAgentId(ag.id);
                setAssistantOpen(true);
                sendAssistantPrompt(
                  isAr ? "ما أهم الفواتير المتأخرة والمخزون المنخفض اليوم؟" : "What are the urgent overdue invoices & low stock alerts?",
                  ag.id
                );
              }}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-cyan-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isAr ? "تشغيل في المساعد العائم" : "Run in Assistant"}</span>
            </button>
          </div>
        ))}
      </div>

      {/* Tool Registry & 4-Level Approval Matrix */}
      <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {isAr ? "سجل الأدوات المستقل عن المزود (مستويات الاعتماد 1–4)" : "Provider-Independent Tool Registry & 4-Level Guardrails"}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TOOL_REGISTRY.map((tool) => (
            <div key={tool.id} className="p-4 rounded-2xl bg-[#0A0A0A] border border-white/5 flex items-start justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-white">{isAr ? tool.nameAr : tool.nameEn}</p>
                <p className="text-[11px] text-white/55 mt-0.5">{isAr ? tool.descriptionAr : tool.descriptionEn}</p>
                <p className="text-[10px] font-mono text-white/40 mt-1">{tool.id}</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded-lg font-mono text-[10px] font-bold shrink-0 ${
                  tool.approvalLevel === 4
                    ? "bg-rose-500/20 text-rose-400"
                    : tool.approvalLevel === 3
                    ? "bg-amber-500/15 text-amber-400"
                    : tool.approvalLevel === 2
                    ? "bg-cyan-500/15 text-cyan-400"
                    : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                L{tool.approvalLevel} {tool.approvalLevel === 4 ? "BLOCKED" : tool.approvalLevel === 3 ? "APPROVAL" : "SAFE"}
              </span>
            </div>
          ))}
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <form onSubmit={handleCreateAgent} className="w-full max-w-md p-6 rounded-3xl bg-[#0F0F0F] border border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-cyan-400" />
                {isAr ? "إنشاء وكيل ذكاء اصطناعي" : "Build Custom Business Agent"}
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-white/50 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isAr ? "اسم الوكيل (مثال: مساعد المشتريات)" : "Agent Name (e.g. Procurement Analyst)"}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <select
              value={roleTemplate}
              onChange={(e) => setRoleTemplate(e.target.value as AgentRoleTemplate)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {ROLE_TEMPLATES.map((rt) => (
                <option key={rt} value={rt}>{rt}</option>
              ))}
            </select>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as AIProviderId)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            >
              {data.aiProviders.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.defaultModel})</option>
              ))}
            </select>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder={isAr ? "صف دور الوكيل بلغة طبيعية..." : "Describe custom instructions in plain language..."}
              className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/10 text-xs text-white"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold cursor-pointer">
              {isAr ? "إنشاء الوكيل" : "Create AI Agent"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const AIProvidersPage: React.FC = () => {
  const { data, language, testProviderConnection } = useWorkspace();
  const isAr = language === "ar";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Cpu className="w-5 h-5" />}
        breadcrumb={isAr ? "ذكاء رقيمو / المزودون" : "Raqimo Intelligence / AI Providers"}
        title={isAr ? "مزودو نماذج الذكاء الاصطناعي" : "AI Model Providers & Demo Gateways"}
        subtitle={
          isAr
            ? "دعم OpenAI وAnthropic Claude وGoogle Gemini. لا تُخزن أي مفاتيح API حقيقية في المتصفح."
            : "Model-agnostic routing across Gemini, OpenAI & Claude. Real API secrets must reside strictly on your backend server."
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.aiProviders.map((prov) => (
          <div key={prov.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">{prov.name}</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  prov.connectionState === "demo_connected"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                {prov.connectionState === "demo_connected" ? "Demo Sandbox" : "Backend Secret Required"}
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <p className="text-white/60">Default: <span className="font-mono text-cyan-400">{prov.defaultModel}</span></p>
              <p className="text-white/50 text-[11px]">{prov.maskedKeyHint}</p>
              <p className="text-white/50 text-[11px] font-mono">Requests today: {prov.demoRequestsToday}</p>
            </div>

            {prov.errorMessage && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 flex items-start gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{prov.errorMessage}</span>
              </div>
            )}

            <button
              onClick={() => testProviderConnection(prov.id)}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white cursor-pointer"
            >
              {isAr ? "اختبار الاتصال التجريبي" : "Test Demo Connection"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AutomationsHistoryPage: React.FC<{ historyOnly?: boolean }> = ({ historyOnly }) => {
  const { data, language, toggleReminderRule } = useWorkspace();
  const isAr = language === "ar";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={historyOnly ? <History className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
        breadcrumb={isAr ? "ذكاء رقيمو / الأتمتة والسجل" : "Raqimo Intelligence / Automations & Audit"}
        title={
          historyOnly
            ? isAr
              ? "سجل تدقيق الذكاء الاصطناعي والعمليات"
              : "AI Execution & Workspace Audit Log"
            : isAr
            ? "قواعد التذكير والأتمتة الذكية"
            : "Automated Reminder Rules & Workflows"
        }
        subtitle={
          isAr
            ? "تحكم في قواعد التذكيرات عبر واتساب وتتبع كل عملية معتمدة أو مرفوضة."
            : "Configure opt-in WhatsApp reminder workflows and inspect every approved or blocked execution."
        }
      />

      {!historyOnly && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.reminderRules.map((rule) => (
            <div key={rule.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-cyan-400">{rule.channel}</span>
                <button
                  onClick={() => toggleReminderRule(rule.id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    rule.enabled ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-white/50"
                  }`}
                >
                  {rule.enabled ? "ENABLED" : "PAUSED"}
                </button>
              </div>
              <h4 className="text-sm font-bold text-white">{isAr ? rule.nameAr : rule.nameEn}</h4>
              <p className="text-[11px] text-white/55">{rule.scheduleLabel}</p>
            </div>
          ))}
        </div>
      )}

      <div className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-cyan-400" />
          {isAr ? "سجل تنفيذ الوكلاء والتدقيق" : "AI Execution & Audit Trail"}
        </h3>
        <div className="space-y-2.5">
          {data.aiExecutionHistory.map((ex) => (
            <div key={ex.id} className="p-3.5 rounded-2xl bg-[#0A0A0A] border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-white">{ex.prompt}</p>
                <p className="text-[11px] text-white/55">
                  {ex.providerId} ({ex.model}) · <span className="font-mono">{ex.toolId}</span> · {ex.resultSummary}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> {ex.status}
              </span>
            </div>
          ))}
          {data.auditEvents.map((aud) => (
            <div key={aud.id} className="p-3.5 rounded-2xl bg-[#0A0A0A] border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-white">{aud.action} — {aud.targetLabel}</p>
                <p className="text-[11px] text-white/55">
                  {aud.actorName} ({aud.actorType}) · {aud.module} {aud.details ? `· ${aud.details}` : ""}
                </p>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  aud.status === "success"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : aud.status === "blocked"
                    ? "bg-rose-500/15 text-rose-400"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                {aud.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
