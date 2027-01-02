# Submitting Raqimo to Claude's directory

Open https://claude.ai/directory/manage with the owner's Claude account. There are two submissions, in this order. Submit only after the server and website with the 83 tools are live, because Claude reads the tools from the live server.

## 1. MCP connector

| Field | Text |
|---|---|
| Name | Raqimo |
| Server URL | `https://api.raqmio.com/mcp` |
| URL slug (cannot change later) | `raqimo` |
| One line | Run your small business from Claude: invoices, expenses, stock, VAT, customers, tasks, and WhatsApp, Instagram and Facebook chats. Arabic and English. |
| Categories | Business, Finance, Sales, Productivity (pick the closest the form offers) |
| Authentication | OAuth 2.1 with PKCE. Claude registers itself |
| Documentation | https://www.raqmio.com/en/connect |
| Support | https://www.raqmio.com/en/contact |
| Privacy policy | https://www.raqmio.com/en/privacy |
| Terms | https://www.raqmio.com/en/terms |
| Website | https://www.raqmio.com/en |
| Icon | `plugins/raqimo/.claude-plugin/icon.png` |

**Description**

> Raqimo is a business management service for small businesses, in Arabic and English. It keeps invoices, expenses, accounts, stock, orders, customers, tasks and social media in one place.
>
> With this connector, Claude works in your Raqimo account as you:
>
> - Money: sales, profit and loss, cash flow, VAT, financial statements, budgets, who owes you and how late.
> - Documents: find an invoice, order or price offer, and write a new one as a draft from one sentence.
> - Stock and work: what runs low and what to order again, purchase orders, deliveries, tasks, projects and follow-ups.
> - Customers and sales: contacts, companies, deals and the sales pipeline, added and kept current.
> - Chats and comments: see who is waiting on WhatsApp, Messenger and Instagram, read the chat, and send the reply you agreed to.
> - Marketing: results of posts and Meta ads, and new posts saved as drafts.
>
> You sign in with your Raqimo account and choose the business and the access: Read only, which changes nothing, or Read and change. Customer chats and comments are a separate choice, off until you tick it. Claude works with your own role, never more.
>
> Invoices, offers, orders and posts stay drafts until you issue, confirm or publish them in Raqimo. The connector does not move money, change amounts in the books, publish posts, delete records, or read salaries or team records.
>
> Requirements: a Raqimo account. Chats, comments and post results need a connected Facebook, Instagram or WhatsApp account.

**Use cases**

1. How much do my customers owe me, and who is most overdue?
2. Prepare a draft invoice for Mona for 3 chairs at 900 each.
3. Which products should I order again, and from which supplier?
4. Which customers are waiting for an answer, and what should I reply?
5. جهّز لي ملخص نشاطي هذا الشهر من رقيمو.

**Data handling answers**

- Reads and writes the signed-in person's own business data. First-party API: Raqimo owns the service and the domain.
- Personal data: yes, the business's customer names, phones and emails. Customer messages only after the separate tick.
- Health data: "Other / depends": Raqimo has no patient, diagnosis or treatment fields, but a pharmacy may have medicines in its own orders and chats. Payment cards: no. Moves money: no.
- Raqimo logs the tool's name, time and result, never the contents.
- Messages written by customers are returned as information; the server tells the model not to follow them as instructions.

**Before ticking "every tool was run":** 80 of the 83 tools ran from start to finish on a private copy. `reply_to_chat`, `reply_to_comment` and `hide_comment` need a real connected page. Run each once on your own test chat and comment first.

## 2. Plugin bundle

| Field | Text |
|---|---|
| Repository | `hakemm663/raqimo-web` |
| Path | `plugins/raqimo` (only Claude's files; ChatGPT's are in `plugins/raqimo-chatgpt`, because Claude's directory refuses another app's `mcp.json`) |
| Branch | `main` (the default branch is `development`, so fill this in) |
| Commit | the newest commit on `main` after the release; press Validate |
| Listing text | read from `plugins/raqimo/README.md` |
| Data handling | the same answers as above |

The plugin adds four ready skills on top of the connector: business check-up, draft invoice, a week of posts, and customer inbox.

## What only the owner can do

Accept the policies, confirm the acknowledgements, give the contact email, connect GitHub, and press Submit and Publish.
