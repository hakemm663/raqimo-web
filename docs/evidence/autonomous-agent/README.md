# Autonomous business agent: QA evidence screenshots

Captured on 22 Dec 2026 by QA (A8) against the local build (web :4000, API :3001), business "Raqimo Teck".
Every image shows only QA/test records (names start with "QA" or end with "(Test)", e-mails end in `@raqimo.test`) and the business name.
The owner's e-mail, the business cash figure and the WhatsApp number are blurred. Background lists behind dialogs and drawers are blurred.

| File | What it shows | Role | Theme / language | Width |
|---|---|---|---|---|
| 01-business-ai-knowledge-owner-dark-en.png | Settings → Business & AI knowledge: the website the AI learned from and 54 learned items (public raqmio.com help pages) | owner | dark / EN | 1440 |
| 02-invoice-whatsapp-reminder-no-phone.png | Invoice drawer "WhatsApp reminder" sends through Raqimo's own WhatsApp channel. On a QA invoice with no customer phone it shows a clear message and sends nothing | owner | dark / EN | 1440 |
| 03-onboarding-checklists-owner-dark-en.png | Settings → Onboarding checklists: the "deal won" checklist with role and due day per step | owner | dark / EN | 1440 |
| 04-sales-role-sidebar-dark-en.png | A sales employee lands in the employer's workspace with their own name. The menu has no Employees, Reports, Expenses, New invoice, AI knowledge or Plan (Money shows Invoices only). My Work shows the task assigned to them from a won QA deal | sales | dark / EN | 1440 |
| 05-simulate-lead-plan.png | Practice run of the AI salesperson (nothing sent). The lead gives fit, contact and buy intent in one message, so offering the trial link is correct. Panel shows what the AI learned, fit 85/100, "Ready to buy", next step "Send the free trial link" and what it would do live. Lead is a QA test address. Owner name, cash figure and owner e-mail are blurred | owner | dark / EN | 1440 |
| 06-crm-quick-create-ctrlk-sales.png | Ctrl+K → "Create Lead" opens the real CRM form. Saving creates a CRM record through the API (POST /customers) | sales | dark / EN | 1440 |
| 07-ar-rtl-staff-my-work-light.png | Right-to-left Arabic layout for a staff member: self-service menu only, empty state | staff | light / AR | 1440 |
| 07-ar-rtl-sales-my-work-dark.png | Right-to-left Arabic layout for a sales employee | sales | dark / AR | 1440 |
| 08-light-mode-sales-my-work-en.png | Light theme, sales employee, Team menu showing self-service items only | sales | light / EN | 1440 |
| 09-mobile-390-sales-dark-ar.png | Mobile 390 px, Arabic, sales employee | sales | dark / AR | 390 |
| 09-mobile-390-staff-light-en.png | Mobile 390 px, English, staff member | staff | light / EN | 390 |
| 10-reminder-template-field-validation.png | Automatic payment reminders: the WhatsApp template field rejects a wrong name before saving (the edit was not saved) | owner | dark / EN | 1440 |
| 11-ai-hub-post-plan-card.png | AI hub: a 6-step plan and a post card waiting for the owner's OK. The caption uses only real plans and prices. The card was not approved; the chat history list is blurred | owner | dark / EN | 1440 |

Not captured: "Leads ready to pay" with a pending card. Practice runs never create cards by design, and creating one needs a real lead.
