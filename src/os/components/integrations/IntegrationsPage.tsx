import React from "react";
import {
  Plug,
  Terminal,
  Webhook,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCw,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";

export const IntegrationsPage: React.FC<{
  subView: "catalog" | "rest" | "webhooks" | "sync";
}> = ({ subView }) => {
  const {
    data,
    language,
    reconnectIntegration,
    testRestEndpoint,
    triggerWebhookRetry,
    toggleSyncRule,
    setActiveSection,
  } = useWorkspace();

  const isAr = language === "ar";

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={
          subView === "rest" ? (
            <Terminal className="w-5 h-5" />
          ) : subView === "webhooks" ? (
            <Webhook className="w-5 h-5" />
          ) : subView === "sync" ? (
            <RefreshCw className="w-5 h-5" />
          ) : (
            <Plug className="w-5 h-5" />
          )
        }
        breadcrumb={isAr ? "التكاملات والربط" : "Connections & Integrations"}
        title={
          subView === "rest"
            ? isAr
              ? "مختبر واجهات REST API"
              : "REST API Connector & Tester"
            : subView === "webhooks"
            ? isAr
              ? "أحداث الويب هوك وإعادة المحاولة"
              : "Webhooks & Event Delivery Log"
            : subView === "sync"
            ? isAr
              ? "قواعد المزامنة بين الأنظمة"
              : "Cross-System Sync Rules"
            : isAr
            ? "دليل التكاملات وصحة الربط"
            : "Integrations Catalog & Connection Health"
        }
        subtitle={
          isAr
            ? "تمييز شفاف بين الربط التجريبي وما يتطلب مفاتيح إنتاج وموافقة Meta App Review."
            : "Connect the tools your business already uses. Each card shows its real connection status."
        }
      />

      {/* Quick Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "conn-integrations", key: "catalog", en: "Integrations Catalog", ar: "التكاملات", icon: Plug },
            { id: "conn-rest", key: "rest", en: "REST API Tester", ar: "اختبار REST", icon: Terminal },
            { id: "conn-webhooks", key: "webhooks", en: "Webhooks", ar: "الويب هوك", icon: Webhook },
            { id: "conn-sync", key: "sync", en: "Sync Rules", ar: "المزامنة", icon: RefreshCw },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                subView === tab.key
                  ? "bg-brand-gradient text-white"
                  : "bg-[#0F0F0F] border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? tab.ar : tab.en}</span>
            </button>
          );
        })}
      </div>

      {subView === "catalog" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.integrations.map((item) => (
            <div key={item.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-cyan-400 uppercase">{item.category}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.connectionState === "demo_connected"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : item.connectionState === "real_connection_required"
                        ? "bg-amber-500/15 text-amber-400"
                        : "bg-white/10 text-white/60"
                    }`}
                  >
                    {item.connectionState === "demo_connected"
                      ? "Connected"
                      : item.connectionState === "real_connection_required"
                      ? "Real Setup Required"
                      : "Not Configured"}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white">{item.name}</h3>
                <p className="text-xs text-white/60">{isAr ? item.descriptionAr : item.descriptionEn}</p>
                <div className="flex flex-wrap gap-1">
                  {item.capabilities.map((cap) => (
                    <span key={cap} className="px-2 py-0.5 rounded bg-white/5 text-[10px] text-white/70">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => reconnectIntegration(item.id)}
                className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {item.connectionState === "demo_connected"
                  ? isAr
                    ? "فحص المزامنة"
                    : "Connect"
                  : isAr
                  ? "تجهيز الربط"
                  : "Check Requirements"}
              </button>
            </div>
          ))}
        </div>
      )}

      {subView === "rest" && (
        <div className="space-y-4">
          {data.restConfigs.map((rc) => (
            <div key={rc.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">{rc.name}</h4>
                  <p className="text-xs font-mono text-cyan-400">
                    {rc.method} {rc.baseUrl}{rc.endpointPath}
                  </p>
                  <p className="text-[11px] text-white/50 mt-0.5">
                    Auth: {rc.authMethod} · Secret Ref: <span className="font-mono">{rc.secretRefName}</span>
                  </p>
                </div>
                <button
                  onClick={() => testRestEndpoint(rc.id)}
                  className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isAr ? "إرسال طلب تجريبي" : "Send test request"}</span>
                </button>
              </div>
              {rc.lastResponsePreview && (
                <pre className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/10 text-[11px] font-mono text-emerald-400 overflow-x-auto">
                  HTTP {rc.lastTestStatus}: {rc.lastResponsePreview}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {subView === "webhooks" && (
        <div className="space-y-4">
          {data.webhooks.map((wh) => (
            <div key={wh.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">{wh.name}</h4>
                  <p className="text-xs font-mono text-cyan-400">{wh.endpointUrl}</p>
                </div>
                <button
                  onClick={() => triggerWebhookRetry(wh.id)}
                  className="px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isAr ? "إرسال حدث تجريبي" : "Send test event"}</span>
                </button>
              </div>

              <div className="space-y-2">
                {wh.deliveries.map((del) => (
                  <div key={del.id} className="p-3 rounded-2xl bg-[#0A0A0A] border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-white">{del.event}</span>
                      <span className="text-white/50 font-mono ms-2">HTTP {del.statusCode}</span>
                      <p className="text-[11px] font-mono text-white/50 mt-0.5 truncate max-w-xl">{del.payloadPreview}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {del.status === "success" ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> 200 OK
                        </span>
                      ) : (
                        <button
                          onClick={() => triggerWebhookRetry(wh.id, del.id)}
                          className="px-2.5 py-1 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCw className="w-3 h-3" /> Retry (502)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {subView === "sync" && (
        <div className="space-y-3">
          {data.syncRules.map((sr) => (
            <div key={sr.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <h4 className="text-sm font-bold text-white">{sr.entity}</h4>
                <p className="text-white/60 mt-0.5">
                  {sr.sourceSystem} → {sr.destinationSystem} ({sr.direction.replace("_", " ")})
                </p>
                <p className="text-[11px] font-mono text-white/45 mt-1">
                  {sr.frequency} · Conflict: {sr.conflictResolution} · {sr.fieldMappingCount} fields mapped
                </p>
              </div>
              <button
                onClick={() => toggleSyncRule(sr.id)}
                className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                  sr.enabled ? "bg-emerald-500/20 text-emerald-400" : "bg-white/10 text-white/50"
                }`}
              >
                {sr.enabled ? "ACTIVE" : "PAUSED"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
