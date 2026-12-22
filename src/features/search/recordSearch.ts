/**
 * Ctrl+K record search through the API (G16): leads/contacts, deals and chats.
 * Each source is role-scoped by the backend; a source the person may not read
 * (403) or that fails is simply left out.
 */
import { crmApi } from "../../os/crm/crmApi";
import { socialApi } from "../../os/social/socialApi";
import type { NavSectionId } from "../../os/types/shared";

export type SearchHit = { kind: "lead" | "contact" | "deal" | "chat"; id: string; label: string; meta?: string; section: NavSectionId };

type Sources = {
  contacts: (q: string) => Promise<{ id: string; name: string; lifecycle_stage: string; phone: string | null; company: string | null }[]>;
  deals: (q: string) => Promise<{ id: string; title: string; stage: string; value: number; currency_code: string }[]>;
  chats: (q: string) => Promise<{ id: string; display_name: string | null; platform: string; customer?: { name: string } | null }[]>;
};

const defaultSources: Sources = {
  contacts: (q) => crmApi.contacts({ search: q, limit: 6 }).then((r) => r.data),
  deals: (q) => crmApi.deals({ search: q }).then((r) => r.data.slice(0, 6)),
  chats: (q) => socialApi.conversations({ search: q }).then((r) => r.data.slice(0, 6)),
};

export async function searchRecords(query: string, opts: { crm: boolean; inbox: boolean }, src: Sources = defaultSources): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const safe = <T,>(p: Promise<T[]>) => p.catch(() => [] as T[]);
  const [contacts, deals, chats] = await Promise.all([
    opts.crm ? safe(src.contacts(q)) : Promise.resolve([]),
    opts.crm ? safe(src.deals(q)) : Promise.resolve([]),
    opts.inbox ? safe(src.chats(q)) : Promise.resolve([]),
  ]);
  return [
    ...contacts.map((c): SearchHit => {
      const lead = c.lifecycle_stage === "lead" || c.lifecycle_stage === "prospect";
      return { kind: lead ? "lead" : "contact", id: c.id, label: c.name, meta: [c.company, c.phone, c.lifecycle_stage].filter(Boolean).join(" · "), section: lead ? "crm-leads" : "crm-contacts" };
    }),
    ...deals.map((d): SearchHit => ({ kind: "deal", id: d.id, label: d.title, meta: `${d.stage} · ${d.value} ${d.currency_code}`, section: "crm-deals" })),
    ...chats.map((c): SearchHit => ({ kind: "chat", id: c.id, label: c.customer?.name || c.display_name || c.platform, meta: c.platform, section: "social-inbox" })),
  ];
}
