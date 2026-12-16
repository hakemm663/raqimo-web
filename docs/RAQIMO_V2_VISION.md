# Raqimo v2 — what it is, who it serves, how the workflow connects

**One line:** Raqimo runs the whole small business — from the first message a
customer sends to the money in the bank — and tells the owner, in plain words,
what to do next.

---

## 1. Who it serves and what they open every day

| Business | Their day in Raqimo | Workspace modules switched on |
|---|---|---|
| Freelancer / photographer / designer | Answer DMs, send a quote, deliver, get paid | Inbox, Leads, Deals, Invoices, Expenses, AI |
| Agency / service company | Pipeline, projects, team tasks, monthly billing | CRM, Tasks/Projects, Team, Invoices, Reports |
| Clothing / retail / pharmacy / furniture shop | Sell at the counter, stock, deliveries | POS, Products & stock, Orders, Deliveries, Expenses |
| Online store (Instagram / Facebook / WhatsApp) | Messages → orders → delivery → cash | Social inbox + AI replies, Orders, Deliveries, Invoices |

The business type chosen at sign-up decides which modules show (owner can
change it). Nothing irrelevant is shown — simplicity is the product.

## 2. The spine: one connected flow

Every module is a step of the same journey, and every step creates data the
next step reuses. Nothing is typed twice.

```
Attract ─▶ Capture ─▶ Win ─▶ Bill ─▶ Deliver ─▶ Collect ─▶ Spend ─▶ Understand ─▶ Act
 Social     Lead       Deal    Invoice  Order /    Payment    Expense   Reports +     AI actions,
 posts/ads  (auto from (stages, (from     delivery  (Paymob,   (receipt  Intelligence  reminders,
            DMs, forms) tasks)  deal or   + GPS     cash, link) scan,               follow-ups
                                POS)      tracking)            linked)
```

| Step | What the owner does | What Raqimo does by itself |
|---|---|---|
| Attract | Posts, runs an ad | Tracks which post/ad brought each conversation |
| Capture | Nothing | A new DM/form/WhatsApp → creates or updates a **Contact** as a lead, AI drafts the reply (human confirms; WhatsApp rules respected) |
| Win | Moves the deal, adds tasks | Suggests the next step, reminds before it goes cold |
| Bill | "Create invoice from deal" (1 tap) | Copies contact, items, price, discount; numbers it; shares link/PDF |
| Deliver | Assigns a courier | Live GPS on the map, customer tracking link, proof of delivery |
| Collect | Nothing / records cash | Records link views, payments, partial payments; schedules polite reminders |
| Spend | Snaps a receipt | AI reads it, categorises, links it to the deal/project/employee |
| Understand | Opens Home | Daily brief: money in, owed, spent, profit, and *why* it changed |
| Act | Taps a suggestion | Executes only after confirmation, through the same backend rules |

## 3. One record per real thing (the data decision that makes it solid)

- **Contact** = one person/company. A *lead* and a *customer* are the same
  contact at different stages — today "Customers" and "CRM Contacts" are
  separate; v2 merges them. Invoices, deals, orders, messages and deliveries
  all point to the contact, so its page shows the full story.
- **Deal → Order → Invoice → Payment** are linked: each knows where it came from.
- **Expense** can link to a deal, project or employee → real profit per job.
- **Product** is used by deals, POS, orders and invoices → real stock and
  best-sellers.
- **Event log** (sent, viewed, paid, delivered, replied…) feeds the timeline,
  notifications, reports and the AI.

## 4. Invoices and Expenses in v2 (what the rebuild means)

Invoices
- Born from a deal, an order, the POS or by hand — always linked to a contact.
- **Web ledger:** stats row (invoiced, collected, outstanding), table with
  number, title, contact, status, amount, paid, and row actions (record
  payment, share, remind, void), filters, bulk export.
- **Mobile:** fast list + swipe actions (remind, record payment, share) and a
  3-step create (who → what → send).
- **Detail:** one timeline — created, sent, viewed, partly paid, paid, plus the
  linked deal/order/delivery.
- Reminders: automatic, owner-approved schedule, WhatsApp/email.

Expenses
- Receipt scan first; manual second.
- Link to deal/project/employee; recurring expenses (rent, salaries,
  subscriptions); category budgets with an alert when spending jumps.

## 5. Roles — each person sees their part

| Role | Web | Mobile |
|---|---|---|
| Owner / Admin | Everything | Everything + daily brief |
| Accountant | Invoices, expenses, reports | Same, read-mostly |
| Sales | Leads, deals, inbox, quotes | Inbox, follow-ups, quick quote |
| Courier | — | Courier mode: deliveries, GPS, proof photo |
| Employee | Tasks | Tasks, attendance punch, leave |

The backend enforces the role (RLS + guards); the UI only hides what the role
can't do.

## 6. Raqimo Intelligence (the reason to pay)

Data → understanding → insight → recommendation → action, everywhere:
- Home: "3 invoices worth EGP 18,400 are over 30 days late — send reminders?"
- Deals: "This deal has had no reply for 5 days — follow up?"
- Expenses: "Ads spend doubled vs last month while leads stayed flat."
- Stock: "You'll run out of size M in 4 days at this pace."
Each insight has one button. The AI never writes without confirmation.

## 7. Web vs mobile — same brain, different job

- **Web = workspace:** tables, pipelines, boards, reports, settings, bulk work.
- **Mobile = action:** reply, create, record, approve, deliver, punch in —
  in under 10 seconds each. Native patterns (bottom sheets, swipe actions,
  haptics), the same colours, cards and language as web.

## 8. What this changes in the build order

Rebuilding the Invoice and Expense screens *before* the spine exists would mean
doing them twice. Corrected order:

1. **Spine (backend):** merge customers + CRM contacts into `contacts`;
   tables + endpoints for deals, orders, deliveries, tasks, employees, an
   `events` log; links invoice↔deal/order, expense↔deal/project/employee.
2. **Invoices + Expenses rebuild (web + mobile)** on that spine, per §4.
3. **CRM + Inbox (web + mobile)**, then **Operations + Deliveries**, then
   **Team & HR** — each wired to real data, replacing today's local-only screens.
4. **Intelligence layer** on the event log; Home becomes the daily brief.

Every step passes `docs/QUALITY_GATES.md` before the next starts.
