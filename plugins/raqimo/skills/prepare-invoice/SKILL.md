---
name: prepare-invoice
description: Prepares a draft invoice in Raqimo from a sentence, a list or a photo of an order. Use when the user wants to bill a customer, write an invoice or turn an order into an invoice.
---

1. Find the customer with `find_customers`. If several match, ask which one. If none match, ask before calling `create_customer`.
2. If the user names a product without a price, look for it with `list_products`. If there is still no price, ask. Never guess one.
3. Show the customer, each line, the quantity, the price and the VAT if the user gave one. Wait for a yes unless the user has already given all of it clearly.
4. Call `create_invoice_draft` once. If it fails, say what Raqimo answered. Do not try again with other numbers.
5. Say that it is a draft: it is not sent and does not count as a sale until the user issues it in Raqimo.

This plugin cannot send the invoice, take a payment or mark it as paid. Tell the user to do that in Raqimo.
