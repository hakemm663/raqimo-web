# Raqimo plugin

Connects Claude and ChatGPT to your [Raqimo](https://www.raqmio.com) account. Ask about sales, unpaid invoices, expenses and stock, and prepare invoices, expenses, tasks and posts, in Arabic or English.

## Install in Claude Code

```
/plugin marketplace add hakemm663/raqimo-web
/plugin install raqimo@raqimo
```

Then run `/mcp`, choose raqimo and sign in. You choose the business and what Claude may do on the Raqimo page.

In the Claude app or in ChatGPT you need no files: follow <https://www.raqmio.com/en/connect>.

## What is inside

| Part | What it does |
| --- | --- |
| Server `https://api.raqmio.com/mcp` | The Raqimo tools. Sign-in is OAuth, so there is no key to paste |
| `business-checkup` | Says how the business is doing and what needs attention |
| `prepare-invoice` | Turns a sentence or an order into a draft invoice |
| `plan-posts` | Writes posts from real products and saves them as drafts |

It cannot move money, message customers, publish posts, delete records, or read customer chats, salaries or team records. Remove access at any time in Raqimo › Integrations.

Help: <https://www.raqmio.com/en/contact> · [Privacy](https://www.raqmio.com/en/privacy) · [Terms](https://www.raqmio.com/en/terms)

## For maintainers

One folder serves both apps. Claude reads `.claude-plugin/plugin.json` and `.mcp.json`; ChatGPT reads `plugin.json` and `mcp.json`. Keep the version the same in both, and run `npm run plugins:build`: it checks the files and writes the two ZIP files to `build/plugins/`.
