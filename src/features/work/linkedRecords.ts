import { useEffect, useMemo, useState } from "react";
import { crmApi, type ActivityRow } from "../../os/crm/crmApi";
import { hrApi, type Employee, type LeaveRow } from "../../os/hr/hrApi";

/**
 * Records the task screens link to (a task's customer, a project's deal, who is
 * on leave). They are read from the same endpoints as the CRM and HR pages, so a
 * link always shows the current name and never a copy kept on this device.
 */
export interface NamedRecord { id: string; name: string }
export interface LinkedDeal { id: string; title: string }
export interface LinkedEmployee {
  id: string;
  /** The board's member id: "me" for the signed-in user, the user id for everyone else. */
  teamMemberId: string;
  name: string;
  nameAr: string;
}
export interface LinkedLeave { employeeId: string; status: "approved"; startDate: string; endDate: string }
export interface LinkedActivity {
  id: string; type: "Follow-up" | "Meeting"; title: string; date: string; ownerId?: string;
  dealId?: string; contactId?: string; status: "Open" | "Completed";
}
export interface LinkedRecords {
  leads: NamedRecord[];
  contacts: NamedRecord[];
  companies: NamedRecord[];
  deals: LinkedDeal[];
  activities: LinkedActivity[];
  employees: LinkedEmployee[];
  leaveRequests: LinkedLeave[];
}

export const NO_LINKS: LinkedRecords = { leads: [], contacts: [], companies: [], deals: [], activities: [], employees: [], leaveRequests: [] };

const memberId = (userId: string | null, me: string | null) => (userId && userId === me ? "me" : userId ?? "");

export function employeeLink(e: Pick<Employee, "id" | "userId" | "fullName">, me: string | null): LinkedEmployee {
  return { id: e.id, teamMemberId: memberId(e.userId, me), name: e.fullName, nameAr: e.fullName };
}

/** Leave rows name the person by user id; the board looks them up by employee. */
export function leaveLinks(rows: Pick<LeaveRow, "user_id" | "status" | "start_date" | "end_date" | "employee">[], employees: Pick<Employee, "id" | "userId">[]): LinkedLeave[] {
  const byUser = new Map(employees.filter((e) => e.userId).map((e) => [e.userId as string, e.id]));
  return rows.flatMap((r) => {
    const employeeId = r.employee?.id ?? byUser.get(r.user_id);
    return r.status === "approved" && employeeId
      ? [{ employeeId, status: "approved" as const, startDate: r.start_date, endDate: r.end_date }]
      : [];
  });
}

export function activityLinks(rows: Pick<ActivityRow, "id" | "kind" | "title" | "due_at" | "done_at" | "assignee_user_id" | "deal_id" | "customer_id">[], me: string | null): LinkedActivity[] {
  return rows.flatMap((r) => {
    if (!r.due_at || r.kind === "note") return [];
    return [{
      id: r.id, type: r.kind === "meeting" ? "Meeting" as const : "Follow-up" as const, title: r.title, date: r.due_at,
      ownerId: memberId(r.assignee_user_id, me) || undefined, dealId: r.deal_id ?? undefined, contactId: r.customer_id ?? undefined,
      status: r.done_at ? "Completed" as const : "Open" as const,
    }];
  });
}

/** A module this role or plan cannot open answers with an error: show no links from it, never a failure. */
const orEmpty = <T,>(p: Promise<T[]>): Promise<T[]> => p.catch(() => []);

export async function loadLinkedRecords(me: string | null, has: { crm: boolean; hr: boolean }): Promise<LinkedRecords> {
  const none = Promise.resolve([]);
  const [people, companies, deals, activities, employees, leave] = await Promise.all([
    has.crm ? orEmpty(crmApi.contacts({}).then((r) => r.data)) : none,
    has.crm ? orEmpty(crmApi.companies().then((r) => r.data)) : none,
    has.crm ? orEmpty(crmApi.deals().then((r) => r.data)) : none,
    has.crm ? orEmpty(crmApi.activities({ state: "open" }).then((r) => r.data)) : none,
    has.hr ? orEmpty(hrApi.employees()) : none,
    has.hr ? orEmpty(hrApi.leave({ status: "approved" })) : none,
  ]);
  const named = people.map((p) => ({ id: p.id, name: p.name }));
  return {
    // One table holds people at every stage, so an old "lead" link still resolves after conversion.
    leads: named,
    contacts: named,
    companies: companies.map((c) => ({ id: c.id, name: c.name })),
    deals: deals.map((d) => ({ id: d.id, title: d.title })),
    activities: activityLinks(activities, me),
    employees: employees.map((e) => employeeLink(e, me)),
    leaveRequests: leaveLinks(leave, employees),
  };
}

/** Loads the links while a screen that shows them is open, and again when the user comes back to the tab. */
export function useLinkedRecords(businessId: string, me: string | null, modules: string[] | null, active: boolean): LinkedRecords {
  const [state, setState] = useState<{ businessId: string; links: LinkedRecords }>({ businessId, links: NO_LINKS });
  const crm = modules?.includes("crm") ?? false;
  const hr = modules?.includes("team") ?? false;
  const has = useMemo(() => ({ crm, hr }), [crm, hr]);
  useEffect(() => {
    if (!active || !me) return;
    let live = true;
    const load = () => void loadLinkedRecords(me, has).then((links) => { if (live) setState({ businessId, links }); });
    load();
    window.addEventListener("focus", load);
    return () => { live = false; window.removeEventListener("focus", load); };
  }, [businessId, me, has, active]);
  // Never show one business's names inside another.
  return state.businessId === businessId ? state.links : NO_LINKS;
}
