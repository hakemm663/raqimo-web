import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Flag, GanttChart, Link2, Plus } from "lucide-react";
import { useWorkspace } from "../../context/WorkspaceContext";
import { addDaysISO, daysBetween, formatShortDate } from "../../utils/dateUtils";
import { getBlockingTasks } from "../../utils/taskMetrics";
import { PageHeader } from "../shared/PageHeader";
import { TaskDetailDrawer } from "./TaskDetailDrawer";

interface TimelinePageProps {
  embedded?: boolean;
  projectIdScope?: string;
}

export const TimelinePage: React.FC<TimelinePageProps> = ({
  embedded = false,
  projectIdScope,
}) => {
  const {
    data,
    todayISO,
    language,
    selectedTaskId,
    setSelectedTaskId,
    openQuickCreate,
  } = useWorkspace();

  const isAr = language === "ar";
  const [scale, setScale] = useState<"day" | "week" | "month">("week");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  // Window around today: a little history, mostly what's coming.
  const windowStart = addDaysISO(todayISO, scale === "day" ? -3 : scale === "week" ? -14 : -30);
  const totalDays = scale === "day" ? 21 : scale === "week" ? 45 : 75;
  const windowEnd = addDaysISO(windowStart, totalDays);

  const todayOffsetDays = Math.max(0, Math.min(totalDays, daysBetween(windowStart, todayISO)));
  const todayPct = (todayOffsetDays / totalDays) * 100;

  const projects = useMemo(() => {
    const list = projectIdScope ? data.projects.filter((p) => p.id === projectIdScope) : data.projects;
    // Tasks without a project still belong on the timeline.
    const loose = projectIdScope ? [] : data.tasks.filter((t) => !t.parentTaskId && !t.projectId && t.dueDate);
    if (!loose.length) return list;
    const dates = loose.map((t) => (t.startDate || t.createdAt || t.dueDate!).slice(0, 10)).concat(loose.map((t) => t.dueDate!.slice(0, 10))).sort();
    return [...list, { ...(list[0] ?? {}), id: "__none", name: isAr ? "مهام بدون مشروع" : "Tasks without a project", startDate: dates[0], dueDate: dates[dates.length - 1] } as typeof data.projects[number]];
  }, [data.projects, data.tasks, projectIdScope, isAr]);

  const ticks = useMemo(() => {
    const step = scale === "day" ? 2 : scale === "week" ? 7 : 15;
    const arr: string[] = [];
    for (let i = 0; i <= totalDays; i += step) {
      arr.push(addDaysISO(windowStart, i));
    }
    return arr;
  }, [scale, totalDays, windowStart]);

  const computeBarStyle = (startStr?: string, endStr?: string) => {
    const start = startStr || todayISO;
    const end = endStr || addDaysISO(start, 3);
    const leftDays = Math.max(0, daysBetween(windowStart, start));
    const rightDays = Math.min(totalDays, Math.max(leftDays + 1, daysBetween(windowStart, end)));
    const leftPct = Math.min(96, (leftDays / totalDays) * 100);
    const widthPct = Math.max(4, ((rightDays - leftDays) / totalDays) * 100);
    return { left: `${leftPct}%`, width: `${widthPct}%` };
  };

  const pct = (iso?: string) => (Math.max(0, Math.min(totalDays, daysBetween(windowStart, iso || todayISO))) / totalDays) * 100;
  const hasRows = projects.some((p) => p.id === "__none" || data.tasks.some((t) => t.projectId === p.id && !t.parentTaskId) || data.milestones.some((m) => m.projectId === p.id));
  const statusLabel = (st: string) => (isAr ? ({ "To Do": "للتنفيذ", "In Progress": "قيد التنفيذ", Done: "منجزة", Blocked: "متوقفة" } as Record<string, string>)[st] ?? st : st);

  const selectedTask = selectedTaskId
    ? data.tasks.find((t) => t.id === selectedTaskId) || null
    : null;

  return (
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
      {!embedded && (
        <PageHeader
          breadcrumb={isAr ? "مساحة العمل / الخط الزمني" : "Workspace / Timeline"}
          title={isAr ? "الخط الزمني والمراحل (Gantt)" : "Timeline & Gantt View"}
          subtitle={
            isAr
              ? "متابعة جداول المشاريع، المهام، الاعتماديات، والمراحل الرئيسية مع مؤشر اليوم."
              : "Track project schedules, task durations, dependencies, and milestones relative to Today."
          }
          actions={
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10">
                {(["day", "week", "month"] as const).map((sc) => (
                  <button
                    key={sc}
                    onClick={() => setScale(sc)}
                    aria-pressed={scale === sc}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                      scale === sc ? "bg-white/10 text-white" : "text-white/60 hover:text-white"
                    }`}
                  >
                    {isAr ? { day: "يوم", week: "أسبوع", month: "شهر" }[sc] : sc}
                  </button>
                ))}
              </div>
              <button
                onClick={() => openQuickCreate({ mode: "task", projectId: projectIdScope })}
                className="px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? "مهمة" : "Add Task"}</span>
              </button>
            </div>
          }
        />
      )}

      <div className="rounded-3xl bg-[#0F0F0F] border border-white/5 overflow-hidden">
        {!hasRows ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-white/5 text-white/60" aria-hidden="true"><GanttChart className="w-5 h-5" /></span>
            <p className="text-sm font-bold text-white">{isAr ? "لا توجد مهام بمواعيد بعد" : "Nothing scheduled yet"}</p>
            <p className="max-w-sm text-xs text-white/50">{isAr ? "أضف مهمة بتاريخ استحقاق لتظهر هنا على الخط الزمني." : "Add a task with a due date and it shows up here on the timeline."}</p>
            <button onClick={() => openQuickCreate({ mode: "task", projectId: projectIdScope })}
              className="mt-1 px-3.5 py-2 rounded-xl bg-brand-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-3.5 h-3.5" />{isAr ? "إضافة مهمة" : "Add task"}
            </button>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[880px]" dir="ltr">
            {/* Scale: ticks placed by date, today as a pill */}
            <div className="grid grid-cols-12 border-b border-white/10 text-[11px] text-white/60">
              <div className="col-span-4 px-5 py-3.5 font-bold text-white border-r border-white/10" dir={isAr ? "rtl" : "ltr"}>
                {isAr ? "المشروع والمهام" : "Project / Task"}
              </div>
              <div className="col-span-8 relative h-11">
                {ticks.map((tk) => (
                  <span key={tk} className="absolute top-0 bottom-0 flex items-center border-l border-white/5 ps-1.5 font-mono text-[10px] text-white/45"
                    style={{ left: `${pct(tk)}%` }}>
                    {/* The Today pill owns its spot: a tick label right under it is hidden, not overlapped. */}
                    <span className={Math.abs(pct(tk) - todayPct) < 7 ? "invisible" : undefined}>{formatShortDate(tk)}</span>
                  </span>
                ))}
                <span className="absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,.8)]"
                  style={{ left: `${todayPct}%` }}>
                  {isAr ? "اليوم" : "Today"}
                </span>
              </div>
            </div>

            <div className="relative">
              {/* Grid lines + today line behind every row */}
              <div className="pointer-events-none absolute inset-y-0 left-[33.333%] right-0">
                {ticks.map((tk) => <span key={tk} className="absolute inset-y-0 w-px bg-white/[0.04]" style={{ left: `${pct(tk)}%` }} />)}
                <span className="absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-rose-500/70" style={{ left: `${todayPct}%` }} />
              </div>

              {projects.map((proj) => {
                const projTasks = data.tasks.filter(
                  (t) => !t.parentTaskId && (proj.id === "__none" ? !t.projectId && !!t.dueDate : t.projectId === proj.id)
                );
                const projMilestones = data.milestones.filter((m) => m.projectId === proj.id);
                const isCollapsed = collapsed[proj.id];
                const done = projTasks.filter((t) => t.status === "Done").length;

                return (
                  <div key={proj.id} className="border-b border-white/5 last:border-b-0">
                    <div className="grid grid-cols-12 bg-white/[0.02]">
                      <button
                        onClick={() => setCollapsed((prev) => ({ ...prev, [proj.id]: !prev[proj.id] }))}
                        aria-expanded={!isCollapsed}
                        className="col-span-4 px-4 py-3 flex items-center gap-2 text-start border-r border-white/10 cursor-pointer hover:bg-white/[0.03]"
                        dir={isAr ? "rtl" : "ltr"}
                      >
                        {isCollapsed ? <ChevronRight className="w-4 h-4 text-white/50 shrink-0 rtl:rotate-180" /> : <ChevronDown className="w-4 h-4 text-white/50 shrink-0" />}
                        <span className="text-sm font-bold text-white truncate">{proj.name}</span>
                        <span className="ms-auto shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/60 tabular-nums">
                          {done}/{projTasks.length}
                        </span>
                      </button>
                      <div className="col-span-8 relative h-12">
                        <div className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-blue-500/60 via-cyan-400/60 to-emerald-400/60"
                          style={computeBarStyle(proj.startDate, proj.dueDate)}
                          title={`${proj.name} (${proj.startDate ?? "—"} → ${proj.dueDate ?? "—"})`} />
                      </div>
                    </div>

                    {!isCollapsed && (
                      <>
                        {projTasks.map((t) => {
                          const blockers = getBlockingTasks(t, data.tasks);
                          const late = t.status !== "Done" && !!t.dueDate && t.dueDate < todayISO;
                          const tone = t.status === "Done" ? "done" : blockers.length > 0 || t.status === "Blocked" ? "blocked" : late ? "late" : "open";
                          return (
                            <div key={t.id} className="grid grid-cols-12 border-t border-white/[0.04] hover:bg-white/[0.03]">
                              <button onClick={() => setSelectedTaskId(t.id)} dir={isAr ? "rtl" : "ltr"}
                                className="col-span-4 ps-10 pe-4 py-2.5 flex items-center justify-between gap-2 border-r border-white/10 text-start text-[13px] cursor-pointer">
                                <span className={`truncate ${tone === "done" ? "text-white/45 line-through decoration-white/25" : "text-white/85"}`}>{t.title}</span>
                                {t.dependencyIds.length > 0 && (
                                  <span className="text-[10px] text-amber-400 flex items-center gap-0.5 shrink-0" title={isAr ? "مرتبطة بمهام أخرى" : "Has dependencies"}>
                                    <Link2 className="w-3 h-3" />{t.dependencyIds.length}
                                  </span>
                                )}
                              </button>
                              <div className="col-span-8 relative h-11">
                                <button onClick={() => setSelectedTaskId(t.id)}
                                  className={`rq-gantt-bar rq-gantt-${tone} absolute top-1/2 -translate-y-1/2 h-7 min-w-[8.5rem] max-w-full rounded-full px-2.5 flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer transition-transform hover:scale-[1.02]`}
                                  style={computeBarStyle(t.startDate || t.createdAt, t.dueDate)}
                                  title={`${t.title} · ${statusLabel(t.status)} (${(t.startDate || t.createdAt || "").slice(0, 10)} → ${t.dueDate ?? "—"})`}>
                                  <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
                                  <span className="truncate">{t.title}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {projMilestones.map((ms) => (
                          <div key={ms.id} className="grid grid-cols-12 border-t border-white/[0.04]">
                            <div className="col-span-4 ps-10 pe-4 py-2.5 flex items-center gap-1.5 border-r border-white/10 text-[12px] text-emerald-400 font-semibold" dir={isAr ? "rtl" : "ltr"}>
                              <Flag className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{ms.title}</span>
                            </div>
                            <div className="col-span-8 relative h-11">
                              <span className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5" style={{ left: `${pct(ms.dueDate)}%` }}
                                title={`${ms.title} · ${ms.dueDate}`}>
                                <span className="size-3 rotate-45 rounded-[3px] bg-emerald-400 shadow-[0_0_0_3px_rgba(16,185,129,.18)]" aria-hidden="true" />
                                <span className="text-[10px] font-bold text-emerald-300 whitespace-nowrap">{formatShortDate(ms.dueDate)}</span>
                              </span>
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-[11px] text-white/55">
        <span className="flex items-center gap-1.5"><span className="w-0.5 h-3 bg-rose-500 inline-block" />{isAr ? "اليوم" : "Today"}</span>
        <span className="flex items-center gap-1.5"><span className="rq-gantt-open size-2.5 rounded-full" />{isAr ? "قيد العمل" : "In progress"}</span>
        <span className="flex items-center gap-1.5"><span className="rq-gantt-late size-2.5 rounded-full" />{isAr ? "متأخرة" : "Overdue"}</span>
        <span className="flex items-center gap-1.5"><span className="rq-gantt-blocked size-2.5 rounded-full" />{isAr ? "متوقفة" : "Blocked"}</span>
        <span className="flex items-center gap-1.5"><span className="rq-gantt-done size-2.5 rounded-full" />{isAr ? "منجزة" : "Done"}</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rotate-45 rounded-[2px] bg-emerald-400" />{isAr ? "مرحلة" : "Milestone"}</span>
        <span className="ms-auto font-mono text-white/40" dir="ltr">{formatShortDate(windowStart)} – {formatShortDate(windowEnd)}</span>
      </div>

      {selectedTask && (
        <TaskDetailDrawer task={selectedTask} onClose={() => setSelectedTaskId(null)} />
      )}
    </div>
  );
};
