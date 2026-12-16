import React, { useState } from "react";
import { CheckSquare, Plus, FolderKanban, CheckCircle2, Circle } from "lucide-react";
import { PageHeader, GlassCard, Chips, StatusBadge, EmptyState } from "../../../components/v2/ui";
import { osApi, Task } from "../../../lib/osApi";
import { Body, Field, Modal, ActionError, GhostButton, inputCls, label, STATUS_TONE, useAccess, useAction, useLang, useLoad, useTeam } from "../shared";

const FLOW = ["todo", "in_progress", "review", "done"] as const;

/** Tasks for everyone (own tasks for employees, all for managers) + projects with progress. */
export const TasksPage: React.FC<{ initial?: "mine" | "all" | "projects" }> = ({ initial = "mine" }) => {
  const { t } = useLang();
  const { isManager, can } = useAccess();
  const [tab, setTab] = useState(initial === "all" && !isManager ? "mine" : initial);
  return (
    <div className="space-y-6">
      <PageHeader breadcrumb={t("WORK", "العمل")} title={t("Tasks & projects", "المهام والمشاريع")}
        subtitle={t("Who's doing what, and by when.", "من يفعل ماذا، ومتى.")} icon={<CheckSquare className="w-5 h-5" />} />
      <Chips value={tab} onChange={(v) => setTab(v as typeof tab)} items={[
        { id: "mine", label: t("My tasks", "مهامي") },
        ...(isManager ? [{ id: "all", label: t("Team tasks", "مهام الفريق") }] : []),
        ...(can("projects") ? [{ id: "projects", label: t("Projects", "المشاريع") }] : []),
      ]} />
      {tab === "projects" ? <Projects /> : <TaskList mine={tab === "mine"} />}
    </div>
  );
};

const TaskList: React.FC<{ mine: boolean }> = ({ mine }) => {
  const { t, isAr, date } = useLang();
  const { isManager } = useAccess();
  const { team, nameOf } = useTeam();
  const [due, setDue] = useState("open");
  const list = useLoad(() => osApi.work.tasks({ assignee: mine ? "me" : undefined, due }), [mine, due]);
  const [f, setF] = useState({ title: "", dueDate: "", priority: "medium", assigneeUserId: "" });
  const act = useAction();
  const add = async () => {
    const r = await act.run(() => osApi.work.createTask({ title: f.title.trim(), dueDate: f.dueDate || undefined, priority: f.priority, assigneeUserId: isManager && f.assigneeUserId ? f.assigneeUserId : undefined }));
    if (r.success) { setF({ title: "", dueDate: "", priority: "medium", assigneeUserId: "" }); void list.reload(); }
  };
  const setStatus = async (task: Task, status: string) => { const r = await act.run(() => osApi.work.updateTask(task.id, { status })); if (r.success) void list.reload(); };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-4">
      <GlassCard className={`grid gap-2 items-end ${isManager ? "sm:grid-cols-[1fr_160px_130px_180px_auto]" : "sm:grid-cols-[1fr_160px_130px_auto]"}`}>
        <Field label={t("New task", "مهمة جديدة")}><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} onKeyDown={(e) => e.key === "Enter" && f.title.trim() && add()} placeholder={t("What needs doing?", "ما المطلوب؟")} /></Field>
        <Field label={t("Due", "الموعد")}><input type="date" className={inputCls} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        <Field label={t("Priority", "الأولوية")}>
          <select className={inputCls} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
            {["low", "medium", "high", "urgent"].map((p) => <option key={p} value={p}>{label(isAr, p)}</option>)}
          </select>
        </Field>
        {isManager && <Field label={t("Assign to", "إسناد إلى")}>
          <select className={inputCls} value={f.assigneeUserId} onChange={(e) => setF({ ...f, assigneeUserId: e.target.value })}>
            <option value="">{t("Me", "أنا")}</option>
            {team.map((m) => <option key={m.userId} value={m.userId}>{m.fullName || m.email} · {label(isAr, m.role)}</option>)}
          </select>
        </Field>}
        <button className="rqx-btn" disabled={!f.title.trim() || act.busy} onClick={add}><Plus className="w-4 h-4" />{t("Add", "إضافة")}</button>
      </GlassCard>
      <Chips value={due} onChange={setDue} items={[
        { id: "open", label: t("Open", "مفتوحة") }, { id: "today", label: t("Due today", "اليوم") },
        { id: "overdue", label: t("Overdue", "متأخرة") }, { id: "all", label: t("All", "الكل") },
      ]} />
      <ActionError error={act.error} />
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
        emptyNode={<EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title={t("No tasks here", "لا توجد مهام")} body={t("Nice — nothing waiting in this view.", "رائع — لا شيء ينتظرك هنا.")} />}>
        <ul className="space-y-2">
          {(list.data ?? []).map((task) => {
            const idx = FLOW.indexOf(task.status as (typeof FLOW)[number]);
            const next = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : task.status !== "done" ? "in_progress" : null;
            const late = task.status !== "done" && task.due_date && task.due_date < today;
            return (
              <li key={task.id}>
                <GlassCard className="!p-3.5 flex items-center gap-3 flex-wrap">
                  <button aria-label={task.status === "done" ? t("Reopen", "إعادة فتح") : t("Mark done", "تم")} disabled={act.busy} onClick={() => setStatus(task, task.status === "done" ? "todo" : "done")}>
                    {task.status === "done" ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Circle className="w-5 h-5 rqx-sub" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`rqx-strong font-medium ${task.status === "done" ? "line-through opacity-60" : ""}`}>{task.title}</p>
                    <p className="rqx-sub text-xs">{[task.project?.name, !mine ? nameOf(task.assignee_user_id) : null, label(isAr, task.priority)].filter(Boolean).join(" · ")}</p>
                  </div>
                  <StatusBadge tone={STATUS_TONE[task.status] ?? "muted"}>{label(isAr, task.status)}</StatusBadge>
                  {task.due_date && <StatusBadge tone={late ? "negative" : "muted"}>{date(task.due_date)}</StatusBadge>}
                  {next && next !== "done" && <GhostButton disabled={act.busy} onClick={() => setStatus(task, next)}>{label(isAr, next)}</GhostButton>}
                </GlassCard>
              </li>
            );
          })}
        </ul>
      </Body>
    </div>
  );
};

const Projects: React.FC = () => {
  const { t, isAr, date, money } = useLang();
  const { isManager } = useAccess();
  const list = useLoad(() => osApi.work.projects());
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", dueDate: "", budget: "" });
  const act = useAction();
  const save = async () => {
    const r = await act.run(() => osApi.work.createProject({ name: f.name.trim(), dueDate: f.dueDate || undefined, budget: f.budget ? Number(f.budget) : undefined }));
    if (r.success) { setOpen(false); setF({ name: "", dueDate: "", budget: "" }); void list.reload(); }
  };
  return (
    <div className="space-y-4">
      {isManager && <div className="flex justify-end"><button className="rqx-btn" onClick={() => setOpen(true)}><Plus className="w-4 h-4" />{t("New project", "مشروع جديد")}</button></div>}
      <Body loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.loading && !list.data?.length}
        emptyNode={<EmptyState icon={<FolderKanban className="w-6 h-6" />} title={t("No projects yet", "لا توجد مشاريع")} body={t("Group the tasks of a bigger job — a fit-out, a campaign, an event.", "اجمع مهام عمل كبير — تجهيز محل، حملة، فعالية.")} />}>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {(list.data ?? []).map((p) => (
            <GlassCard key={p.id} interactive className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold rqx-strong">{p.name}</p>
                <StatusBadge tone={STATUS_TONE[p.status] ?? "info"}>{label(isAr, p.status === "active" ? "in_progress" : p.status)}</StatusBadge>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={p.progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full" style={{ width: `${p.progress ?? 0}%`, background: "linear-gradient(90deg,#2680eb,#1fa6c9,#10b981)" }} />
              </div>
              <p className="rqx-sub text-xs">{p.done_count ?? 0}/{p.task_count ?? 0} {t("tasks done", "مهام منجزة")}{p.due_date ? ` · ${t("due", "الموعد")} ${date(p.due_date)}` : ""}{p.budget ? ` · ${money(p.budget)}` : ""}</p>
            </GlassCard>
          ))}
        </div>
      </Body>
      <Modal open={open} onClose={() => setOpen(false)} title={t("New project", "مشروع جديد")} footer={<>
        <GhostButton onClick={() => setOpen(false)}>{t("Cancel", "إلغاء")}</GhostButton>
        <button className="rqx-btn" disabled={!f.name.trim() || act.busy} onClick={save}>{t("Create", "إنشاء")}</button>
      </>}>
        <Field label={t("Project name", "اسم المشروع")}><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("Due", "الموعد")}><input type="date" className={inputCls} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
          <Field label={t("Budget", "الميزانية")}><input className={inputCls} inputMode="decimal" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
        </div>
        <ActionError error={act.error} />
      </Modal>
    </div>
  );
};
