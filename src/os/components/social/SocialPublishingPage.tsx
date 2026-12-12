import React, { useState } from "react";
import {
  Megaphone,
  CalendarDays,
  CheckCircle2,
  Plus,
  Instagram,
  MessageSquare,
  PhoneCall,
  Sparkles,
  TrendingUp,
  Users,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { PageHeader } from "../shared/PageHeader";

export const SocialPublishingPage: React.FC = () => {
  const {
    data,
    language,
    can,
    formatMoney,
    createSocialPost,
    approveSocialPost,
    createCampaign,
  } = useWorkspace();

  const isAr = language === "ar";
  const [tab, setTab] = useState<"posts" | "calendar" | "campaigns" | "accounts">("posts");
  const [caption, setCaption] = useState("");
  const [channel, setChannel] = useState<"instagram" | "messenger">("instagram");
  const [scheduledAt, setScheduledAt] = useState("2026-11-28");
  const [campaignId, setCampaignId] = useState(data.socialCampaigns[0]?.id || "");
  const [requireApproval, setRequireApproval] = useState(true);

  const [newCmpName, setNewCmpName] = useState("");
  const [newCmpBudget, setNewCmpBudget] = useState("1200");

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    createSocialPost({
      socialAccountId: channel === "instagram" ? "sa_ig" : "sa_fb",
      channel,
      campaignId: campaignId || undefined,
      caption: caption.trim(),
      hashtags: ["#Raqimo", "#BusinessOS"],
      mediaType: "image",
      mediaLabel: "Campaign-Visual-Preview.png",
      scheduledAt,
      status: requireApproval ? "pending_approval" : "scheduled",
    });
    setCaption("");
  };

  const handleAddCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCmpName.trim()) return;
    createCampaign({
      name: newCmpName.trim(),
      objective: "Lead Generation",
      channel: "instagram",
      status: "Active",
      budgetUSD: Number(newCmpBudget) || 1000,
      targetAudience: "MENA Founders & Retail Managers",
      associatedProductIds: ["prd_pos"],
      startDate: "2026-11-23",
      endDate: "2026-12-23",
    });
    setNewCmpName("");
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <PageHeader
        icon={<Megaphone className="w-5 h-5" />}
        breadcrumb={isAr ? "المبيعات والتواصل / النشر والحملات" : "Sales & Social / Publishing & Campaigns"}
        title={isAr ? "إدارة المحتوى والحملات الاجتماعية" : "Social Publishing, Approvals & Campaigns"}
        subtitle={
          isAr
            ? "إنشاء المنشورات، اعتماد النشر حسب الصلاحيات، جدول المحتوى، وقياس عائد الحملات على الصفقات."
            : "Compose posts, enforce role-gated publishing approvals, view scheduled calendar, and track CRM campaign ROI."
        }
      />

      {/* Tabs with Icons */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "posts", en: "Composer & Queue", ar: "الإنشاء والاعتماد", icon: Sparkles },
            { id: "calendar", en: "Content Calendar", ar: "تقويم النشر", icon: CalendarDays },
            { id: "campaigns", en: "Campaign Attribution", ar: "الحملات والعائد", icon: TrendingUp },
            { id: "accounts", en: "Social Accounts", ar: "الحسابات المربوطة", icon: Users },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                tab === t.id
                  ? "bg-brand-gradient text-white shadow-sm"
                  : "bg-[#0F0F0F] border border-white/10 text-white/70 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? t.ar : t.en}</span>
            </button>
          );
        })}
      </div>

      {tab === "posts" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreatePost}
            className="lg:col-span-5 p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              {isAr ? "إنشاء منشور مجدول" : "Compose Scheduled Post"}
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-white/60 text-[11px]">{isAr ? "القناة" : "Channel"}</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
                >
                  <option value="instagram">Instagram Business</option>
                  <option value="messenger">Facebook Page</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-white/60 text-[11px]">{isAr ? "تاريخ النشر" : "Schedule Date"}</label>
                <input
                  type="date"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="text-white/60 text-[11px]">{isAr ? "الحملة المرتبطة" : "Linked Campaign"}</label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-white"
              >
                <option value="">{isAr ? "بدون حملة" : "No campaign"}</option>
                {data.socialCampaigns.map((cmp) => (
                  <option key={cmp.id} value={cmp.id}>
                    {cmp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <label className="text-white/60 text-[11px]">{isAr ? "نص المنشور" : "Post Caption"}</label>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={isAr ? "اكتب محتوى المنشور هنا..." : "Write engaging post copy..."}
                className="w-full p-3 rounded-2xl bg-[#0A0A0A] border border-white/10 text-white placeholder:text-white/40 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="rounded accent-cyan-500"
              />
              <span>{isAr ? "يتطلب اعتماد المدير قبل النشر" : "Require manager approval before publishing"}</span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "حفظ في جدول النشر" : "Queue Social Post"}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {data.socialPosts.map((p) => (
              <div key={p.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {p.channel === "instagram" ? (
                      <Instagram className="w-4 h-4 text-rose-400" />
                    ) : (
                      <MessageSquare className="w-4 h-4 text-blue-400" />
                    )}
                    <span className="text-xs font-bold text-white capitalize">{p.channel}</span>
                    <span className="text-[11px] font-mono text-white/50">{p.scheduledAt}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      p.status === "published"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : p.status === "scheduled"
                        ? "bg-cyan-500/15 text-cyan-400"
                        : "bg-amber-500/15 text-amber-400"
                    }`}
                  >
                    {p.status.replace("_", " ")}
                  </span>
                </div>

                <p className="text-xs text-white/90 leading-relaxed">{p.caption}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-[11px] text-white/60">
                  <span>
                    {p.mediaLabel} · Est. Reach: <strong className="text-white font-mono">{p.reachEstimate.toLocaleString()}</strong>
                  </span>
                  {p.status === "pending_approval" && (
                    <button
                      onClick={() => approveSocialPost(p.id)}
                      className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 cursor-pointer ${
                        can("social", "approve")
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}
                    >
                      {can("social", "approve") ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isAr ? "اعتماد النشر" : "Approve Post"}</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>{isAr ? "يتطلب صلاحية اعتماد" : "Approval Restricted"}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "calendar" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.socialPosts.map((p) => (
            <div key={p.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-cyan-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> {p.scheduledAt}
                </span>
                <span className="text-[10px] uppercase font-bold text-white/50">{p.status}</span>
              </div>
              <p className="text-xs font-bold text-white line-clamp-3">{p.caption}</p>
              <p className="text-[11px] text-white/50">{p.hashtags.join(" ")}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "campaigns" && (
        <div className="space-y-5">
          <form onSubmit={handleAddCampaign} className="p-4 rounded-3xl bg-[#0F0F0F] border border-white/5 flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={newCmpName}
              onChange={(e) => setNewCmpName(e.target.value)}
              placeholder={isAr ? "اسم حملة جديدة..." : "New campaign name..."}
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white focus:outline-none"
            />
            <input
              type="number"
              value={newCmpBudget}
              onChange={(e) => setNewCmpBudget(e.target.value)}
              placeholder="Budget USD"
              className="w-32 px-3 py-2 rounded-xl bg-[#0A0A0A] border border-white/10 text-xs text-white font-mono focus:outline-none"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? "إضافة حملة" : "Add Campaign"}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.socialCampaigns.map((cmp) => (
              <div key={cmp.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">{cmp.name}</h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                    {cmp.status}
                  </span>
                </div>
                <p className="text-xs text-white/60">{cmp.objective} · {cmp.targetAudience}</p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-xs">
                  <div>
                    <p className="text-[10px] text-white/50">{isAr ? "الميزانية" : "Budget"}</p>
                    <p className="font-mono font-bold text-white">{formatMoney(cmp.budgetUSD)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-white/50">{isAr ? "العملاء المحتملون" : "Leads"}</p>
                    <p className="font-mono font-bold text-cyan-400">{cmp.leadsGenerated}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-white/50">{isAr ? "العائد المنسوب" : "Attributed"}</p>
                    <p className="font-mono font-bold text-emerald-400">{formatMoney(cmp.revenueAttributedUSD)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "accounts" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.socialAccounts.map((acc) => (
            <div key={acc.id} className="p-5 rounded-3xl bg-[#0F0F0F] border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {acc.channel === "whatsapp" ? (
                    <PhoneCall className="w-4 h-4 text-emerald-400" />
                  ) : acc.channel === "instagram" ? (
                    <Instagram className="w-4 h-4 text-rose-400" />
                  ) : (
                    <MessageSquare className="w-4 h-4 text-blue-400" />
                  )}
                  <h4 className="text-sm font-bold text-white">{acc.accountName}</h4>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-400 text-[10px] font-bold">
                  Not connected
                </span>
              </div>
              <p className="text-xs font-mono text-white/70">{acc.handleOrNumber}</p>
              <p className="text-[11px] text-white/55">{isAr ? acc.noteAr : acc.noteEn}</p>
              <div className="flex flex-wrap gap-1 pt-2 border-t border-white/5">
                {acc.permissions.map((perm) => (
                  <span key={perm} className="px-2 py-0.5 rounded bg-white/5 font-mono text-[10px] text-white/60">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
