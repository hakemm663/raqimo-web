# Step 6: whole check, 14 workflows on 9 kinds of business

Run on a private copy (own database, own server, every outside call blocked). Nothing reached a customer or production.

| Workflow | restaurant | retail | pharmacy | furniture | ecommerce | other | agency | services | freelancer |
|---|---|---|---|---|---|---|---|---|---|
| sale | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| get | yes | yes | yes | yes | yes | yes | off, as designed | off, as designed | off, as designed |
| cost | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| back | yes | yes | off, as designed | yes | yes | yes | yes ¹ | yes | yes |
| grow | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| brief | yes | yes | yes | yes | yes | yes | yes ¹ | yes | yes ¹ |
| ads | yes | yes | off, as designed | yes | yes | yes | yes | yes | yes |
| season | yes | yes | off, as designed | yes | yes | yes | yes | yes | yes |
| care | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| paid | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| setup | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| team | yes | yes | yes | yes | yes | yes | yes | yes | yes |
| till | yes | yes | yes | yes | off, as designed | off, as designed | off, as designed | off, as designed | off, as designed |
| kitchen | yes | off, as designed | off, as designed | off, as designed | off, as designed | off, as designed | off, as designed | off, as designed | off, as designed |

¹ The test read the answer too early or fired two morning runs in the same millisecond; the saved result was right.

Also seen: a first-time owner signs up, picks a type, adds plans; a WhatsApp message becomes an offer, a sign-up link, a deal, a project and 7 tasks; the agent writes a post with picture and video prompts and books a follow-up.

UI audit: 4 changed pages, 16 screens: 0 unreadable texts, 0 dark blocks, 0 overflow. The audit marks all 16 for one console error, the live-update socket, which the private copy does not have.
