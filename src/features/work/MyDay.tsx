import React from "react";
import { AlertTriangle, CheckSquare, Handshake, Package, PhoneCall, ShoppingBag, Truck } from "lucide-react";
import { osApi, Today } from "../../lib/osApi";
import { LocationAttendancePanel } from "../../os/components/hr/LocationAttendancePanel";
import { useWorkspace } from "../../os/context/WorkspaceContext";
import { useLoad } from "../../os/hr/ui";
import type { NavSectionId } from "../../os/types/shared";

type Key = keyof Today;
type Tile = { key: Key; module: string; en: string; ar: string; icon: React.ElementType; go: NavSectionId; alert?: boolean };

/** In the order a person needs them. `alert`: a number above 0 needs doing today. */
const TILES: Tile[] = [
  { key: "myOverdueTasks", module: "tasks", en: "Late tasks", ar: "مهام متأخرة", icon: AlertTriangle, go: "tasks-my", alert: true },
  { key: "myOpenTasks", module: "tasks", en: "My open tasks", ar: "مهامي المفتوحة", icon: CheckSquare, go: "tasks-my" },
  { key: "followUpsDue", module: "crm", en: "Calls and follow-ups due", ar: "مكالمات ومتابعات مستحقة", icon: PhoneCall, go: "crm-followups", alert: true },
  { key: "openDeals", module: "crm", en: "Open deals", ar: "صفقات مفتوحة", icon: Handshake, go: "crm-deals" },
  { key: "ordersToFulfil", module: "orders", en: "Orders to prepare", ar: "طلبات للتجهيز", icon: ShoppingBag, go: "ops-orders" },
  { key: "activeDeliveries", module: "deliveries", en: "Active deliveries", ar: "توصيلات جارية", icon: Truck, go: "ops-deliveries" },
  { key: "lowStock", module: "inventory", en: "Products running low", ar: "منتجات قاربت على النفاد", icon: Package, go: "ops-inventory", alert: true },
];

/** Only what this person can open, and only counts the server actually gave them. */
export const tilesFor = (today: Today | null, modules: readonly string[]) =>
  TILES.filter((x) => modules.includes(x.module) && typeof today?.[x.key] === "number" && !(x.key === "myOverdueTasks" && !today[x.key]));

/** The start of an employee's day: check in, then what is waiting for them. */
export const MyDay: React.FC = () => {
  const { language, serverModules, setActiveSection } = useWorkspace();
  const isAr = language === "ar";
  const today = useLoad(async () => { const r = await osApi.workspace.today(); if (!r.success) throw new Error("unavailable"); return r.data as Today; }, []);
  const modules = serverModules ?? [];
  const tiles = tilesFor(today.data, modules);
  return (
    <section aria-label={isAr ? "يومي" : "My day"} className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_1fr]">
      {modules.includes("attendance") && <LocationAttendancePanel isAr={isAr} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
        {tiles.map(({ key, en, ar, icon: Icon, go, alert }) => {
          const n = Number(today.data?.[key] ?? 0);
          return (
            <button key={key} type="button" onClick={() => setActiveSection(go)} className="rq-card min-w-0 cursor-pointer rounded-3xl border border-white/5 bg-[#0F0F0F] p-4 text-start hover:border-cyan-500/40">
              <Icon className={`size-4 ${alert && n > 0 ? "text-amber-400" : "text-cyan-400"}`} aria-hidden="true" />
              <b className={`mt-2 block text-2xl font-black tabular-nums ${alert && n > 0 ? "text-amber-400" : "text-white"}`}>{n.toLocaleString(isAr ? "ar-EG" : "en-US")}</b>
              <span className="text-[11px] text-white/60">{isAr ? ar : en}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
