# Speed: what was measured

Lighthouse 13.9.1 on built files on one computer, with Brotli and the headers from `vercel.json`, simulated slow phone and desktop.
App pages use an example company with made-up answers (80 ms each), never real data. The live site was not measured.

## App pages (performance; before: one or more runs, after: middle of 3 runs)

| Page | Before | After | Main content visible, before → after |
|---|---|---|---|
| Home, phone | 71 | 77 | 8.9 s → 5.2 s |
| Home, desktop | 88 | 97 | 2.2 s → 1.1 s |
| Invoices, phone | 74 | 77 | 6.7 s → 5.4 s |
| Invoices, desktop | 96 | 96 | 1.3 s → 1.1 s |
| Accounts, phone | not measured | 80 | 5.3 s |
| Accounts, desktop | not measured | 100 | 0.2 s |

Phone pages stay below 100: the app needs its code before it can draw anything, and the simulated phone is slow.

## Public pages and sign-in (performance, one run after)

/en, /ar, /auth, /ar/help and /en/about: 100 on phone and desktop.

## Accessibility, best practices, SEO

100 / 100 / 100 on phone and desktop for /en, /ar, /en/help, /ar/help, /en/about, /ar/about, /en/contact, /auth and the app pages
home, reports, accounts, invoices, live view and inbox. Before: Help, About and Contact 98–99, Reports 95 in accessibility.

## Download (compressed)

| | Before | After |
|---|---|---|
| First load | 274 KB | 180 KB |
| Signed-in home | 669 KB | 384 KB |
| Sign-in | 288 KB | 194 KB |
| Public invoice | 285 KB | 192 KB |
| Invoices | 538 KB | 468 KB |
| Live view | 532 KB | 457 KB |

## Windows that now download when needed

Opened in the built app: AI chat, quick create, scan receipt, invoice, date picker (phone and desktop), confirm window. The AI chat and quick create were
also pressed about a second after the page started to load. Pictures are in this folder.
