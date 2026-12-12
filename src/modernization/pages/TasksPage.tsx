import { CalendarClock, CheckCircle2, Circle, ListTodo, Plus, ShieldAlert } from "lucide-react";
import { BrandButton } from "../components/BrandButton";
import { StatusFlag } from "../components/StatusFlag";

export type RaqimoTask = {
  id: string;
  title: string;
  description?: string;
  status: "todo" | "in_progress" | "done";
  dueAt?: string | null;
  priority: "low" | "medium" | "high";
  assigneeName?: string | null;
};

export function TasksPage({
  tasks,
  onCreateTask,
  onStatusChange,
  language = "en",
}: {
  tasks: RaqimoTask[];
  onCreateTask?: () => void;
  onStatusChange?: (taskId: string, status: RaqimoTask["status"]) => void;
  language?: "en" | "ar";
}) {
  const isAr = language === "ar";
  const labels = isAr
    ? { title: "المهام", subtitle: "تابع العمل الذي يحتاج إلى إنجاز.", add: "مهمة جديدة", empty: "لا توجد مهام بعد", emptyHint: "ستظهر المهام هنا بعد ربط مساحة المهام ببيانات حسابك.", todo: "لم تبدأ", in_progress: "قيد التنفيذ", done: "مكتملة", due: "موعد التسليم", owner: "المسؤول" }
    : { title: "Tasks", subtitle: "Keep the work that needs doing in view.", add: "New task", empty: "No tasks yet", emptyHint: "Tasks will appear here after the task workspace is connected to your account.", todo: "To do", in_progress: "In progress", done: "Done", due: "Due date", owner: "Assignee" };

  const groups: RaqimoTask["status"][] = ["todo", "in_progress", "done"];
  return (
    <section className="rq-page space-y-5" dir={isAr ? "rtl" : "ltr"}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[10px] font-black tracking-[.18em] rq-gradient-text">WORK MANAGEMENT</p><h1 className="mt-2 text-2xl font-black">{labels.title}</h1><p className="mt-2 text-sm rq-muted">{labels.subtitle}</p></div>
        <BrandButton onClick={onCreateTask} disabled={!onCreateTask}><Plus size={16} />{labels.add}</BrandButton>
      </header>

      {tasks.length === 0 ? (
        <div className="rq-surface rq-empty">
          <ListTodo size={30} className="text-[#1fa6c9]" />
          <p className="mt-3 font-bold">{labels.empty}</p>
          <p className="mt-2 max-w-md text-xs leading-6 rq-muted">{labels.emptyHint}</p>
          <div className="mt-4"><StatusFlag tone="warning">{isAr ? "بانتظار تكامل الخادم" : "Backend integration required"}</StatusFlag></div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {groups.map((status) => {
            const items = tasks.filter((task) => task.status === status);
            return <section key={status} className="rq-surface p-4">
              <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">{labels[status]}</h2><span className="rounded-full bg-white/[.06] px-2 py-1 text-[10px] text-[#aab5b8]">{items.length}</span></div>
              <div className="space-y-2">
                {items.map((task) => <article key={task.id} className="rq-surface-raised p-3">
                  <div className="flex items-start justify-between gap-2"><p className="text-sm font-bold">{task.title}</p>{task.status === "done" ? <CheckCircle2 size={16} className="text-[#42d6a0]" /> : <Circle size={16} className="text-[#879397]" />}</div>
                  {task.description && <p className="mt-2 text-xs leading-5 rq-muted">{task.description}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <StatusFlag tone={task.priority === "high" ? "critical" : task.priority === "medium" ? "warning" : "neutral"}>{task.priority}</StatusFlag>
                    {task.dueAt && <span className="inline-flex items-center gap-1 text-[10px] rq-muted"><CalendarClock size={12} />{new Date(task.dueAt).toLocaleDateString(isAr ? "ar-EG" : "en")}</span>}
                  </div>
                  {onStatusChange && <select className="rq-select mt-3" aria-label="Change task status" value={task.status} onChange={(event) => onStatusChange(task.id, event.target.value as RaqimoTask["status"])}>
                    {groups.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
                  </select>}
                </article>)}
              </div>
            </section>;
          })}
        </div>
      )}
      {!onCreateTask && <p className="text-[11px] text-[#f5c542]"><ShieldAlert size={13} className="me-1 inline" />{isAr ? "لن يتم حفظ مهام تجريبية محليًا أو عرضها كبيانات حقيقية." : "No local demo tasks are created or presented as real account data."}</p>}
    </section>
  );
}
