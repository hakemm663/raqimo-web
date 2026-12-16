# 02 — Raqimo v2 Backend, Database & API Spec

Stack stays: **NestJS 11 on Vercel (Fluid, dub1) + Supabase Postgres (RLS) + Supabase Auth/Storage/Realtime**.
Everything in `raqimo-backend/CLAUDE.md` still applies (forUser vs admin, DB-enforced rules, `dbError`,
business dates in Africa/Cairo, schema tests). This spec only adds.

## 1. High-level design

```
 Web (Vite/React)        Mobile (Flutter)         Public pages (tracking /t, receipt /r, docs)
      │  REST + JWT + x-business-id │                       │ REST (token, no auth)
      └──────────────┬──────────────┘                       │
                     ▼                                      ▼
            NestJS API /api/v1  (Vercel Functions) ─────────────────────────────┐
   guards: SupabaseAuth → BusinessScope → Permission(@Can) → Plan(@Feature)      │
   modules: workspace, roles, staff, config, crm, tasks, catalog, inventory,     │
            orders, pos, deliveries, hr, inbox, marketing, ai, integrations,     │
            files, system + existing (invoices, payments, reports, …)            │
        │ forUser(jwt) (RLS)        │ admin() (allow-listed cases only)          │
        ▼                           ▼                                            │
   Supabase Postgres  ── RLS + has_permission() + business-rule functions/triggers
        │   pgmq queues (jobs) · pg_cron (schedules) · realtime.send() broadcasts
        ▼
   Supabase Realtime (private channels: business:{id}:inbox, delivery:{id}, business:{id}:fleet)
        ▲ clients subscribe read-only with their JWT (RLS on realtime.messages)

 Inbound webhooks (Meta, Woo, Shopify, Paymob) → /api/v1/webhooks/* (signature verified, 200 fast,
 enqueue to pgmq) → worker endpoint /api/v1/jobs/worker (Vercel cron every minute, + on-demand kick)
 Outbound: Meta Graph API, Google Routes, FCM, Mailjet, AI providers (adapter), customer webhooks (HMAC)
```

### Non-functional targets
| Item | Target |
|---|---|
| API p95 (reads) | < 400 ms from Cairo (dub1) |
| POS sale commit | < 800 ms p95, idempotent |
| Location ingest | courier batch every 10 s; 200 concurrent couriers per business is the design ceiling for v2 |
| Webhook ack | < 2 s (verify + enqueue only) |
| Availability | Vercel + Supabase SLAs; maintenance flag for planned windows |
| Data | RLS on every table; PITR on Supabase (upgrade from Free plan before launch — required for POS/stock data) |

> ⚠️ Supabase **Free plan** has no PITR and pauses idle projects. With POS, stock and HR data this is a business
> risk; move production to Pro before v2 launch.

## 2. Conventions (all new code)

* **IDs** uuid v4 (`gen_random_uuid()`); every business table has `business_id uuid not null references businesses on delete cascade`,
  `created_at`, `updated_at` (trigger), `created_by uuid` (auth.users). Soft delete with `archived_at` where users "delete" records that others reference.
* **Money** `numeric(14,2)` in **business currency**; `currency public.currency_code` copied from business at write time;
  quantities `numeric(14,3)`. No floats, no USD shadow columns.
* **Idempotency**: write endpoints that can be retried (POS sale, payment, order create, location batch, webhook
  ingest, AI execute) accept `Idempotency-Key` header (uuid) → table `idempotency_keys(business_id, key, route, response_hash, created_at)`;
  replay returns the first response. 24 h retention.
* **Pagination**: cursor (`?cursor=&limit=` max 100) returning `{ data, nextCursor }`; filters as query params; `?q=` search uses `searchTerm()`+`ilikeAny()`.
* **Errors**: existing filter shape `{ statusCode, code, message, hint? }`; business-rule errors raised in SQL with `errcode 'P0001'` + hint slug
  (e.g. `stock_insufficient`, `window_closed`, `drawer_not_open`, `permission_denied`, `plan_limit`).
* **Audit**: every create/update/delete/approve on business data → `audit_log` (extend with `actor_type human|ai_agent|system`, `module`, `summary`).
* **Time**: business dates via `businessToday()`; timestamps `timestamptz`.
* **i18n**: user-facing strings from backend (notifications, templates) have `_en`/`_ar` or a key.
* **OpenAPI**: every new controller fully decorated; `npm run openapi` regenerates `openapi.json`; web and mobile generate/verify types from it.

## 3. New Nest modules

`workspace` (me/workspace, business switcher) · `roles` · `staff` (owner-created accounts) · `config`
(business types, modules, locations, settings, plan features) · `crm` (leads, companies, deals, pipelines,
activities) · `tasks` (projects, tasks, comments, milestones, boards) · `catalog` (extends products: variants,
barcodes, categories, suppliers) · `inventory` · `orders` · `pos` · `deliveries` (+ public tracking) · `hr`
(employees, shifts, attendance, leave) · `inbox` (channels, conversations, messages, templates, AI replies) ·
`marketing` (posts, campaigns, lead ads) · `ai` (extend: agents, provider adapters, tool registry, automations) ·
`integrations` (connectors, API keys, outbound webhooks) · `webhooks` (inbound) · `files` (signed uploads) ·
`system` (maintenance, feature flags, status) · `jobs` (extend: worker). Existing `customers` gains CRM fields;
existing `team` becomes a thin compatibility layer over `roles`/`staff`.

## 4. Database — migrations (in order, each tested on `raqimo-audit` first)

File names `2026121X000N00_<name>.sql`. Each migration ships with a schema test in `supabase/tests/`.

### M1 `v2_foundation_config`
```
business_type_packs(key text pk, name_en, name_ar, config jsonb, sort int, active bool)     -- seed rows, global
businesses  + business_type text references business_type_packs(key) default 'finance_basic'
            + slug text unique, + timezone text default 'Africa/Cairo', + settings jsonb default '{}'
business_modules(business_id, module text, enabled bool, enabled_at, pk(business_id,module))
plan_features(plan_code text, feature text, limit_value int null, pk(plan_code,feature))     -- global
locations(id, business_id, name, name_ar, kind text check in('store','warehouse','office','other'),
          address, lat numeric(9,6), lng numeric(9,6), geofence_radius_m int default 150, is_default bool, archived_at)
idempotency_keys(business_id, key uuid, route text, status_code int, response jsonb, created_at, pk(business_id,key))
feature_flags(key text pk, enabled bool, rollout jsonb)                                     -- global, admin-only
```
Backfill: every existing business → `finance_basic`, modules `finance,intelligence` enabled, one default location from address.

### M2 `v2_rbac_staff`
```
permissions(key text pk, module text, description_en, description_ar, sensitive bool)        -- seed (see §5)
business_roles(id, business_id null, key text, name_en, name_ar, template_key text, is_system bool,
               experience text check in('workspace','pos','warehouse','courier','sales','inbox','finance','hr','self_service'),
               archived_at, unique(business_id,key))          -- business_id null = global system template
role_permissions(role_id, permission_key, scope text check in('all','team','own','location'), pk(role_id,permission_key))
business_members + role_id uuid references business_roles, + location_ids uuid[] default '{}',
                 + status text default 'active' check in('active','invited','suspended','removed'),
                 + employee_id uuid null, + must_change_password bool default false,
                 + login_method text default 'email' check in('email','staff_login_id','google')
staff_credentials_log(id, business_id, user_id, action text('created','reset','suspended'), actor_id, created_at)   -- no passwords ever
```
Backfill: system templates seeded; each member's `role_id` = template matching current enum. Trigger keeps the
old `role` enum in sync (owner/admin → same; accountant → accountant; all new roles → `viewer` in the enum so
old RLS helpers stay safe-by-default).

SQL functions (SECURITY DEFINER, STABLE, `search_path = public`):
```
member_role_id(p_business uuid) → uuid
has_permission(p_business uuid, p_perm text) → bool          -- owner always true
permission_scope(p_business uuid, p_perm text) → text         -- 'all'|'team'|'location'|'own'|null
can_access_row(p_business uuid, p_perm text, p_owner uuid, p_location uuid) → bool
```
RLS for every new table: `using (has_permission(business_id,'<module>.<res>.view') and can_access_row(...))`,
writes with the matching `.create/.edit/.delete` key. Existing tables keep `is_business_member/writer/admin`
(re-implemented to call `has_permission` for new roles in M2b, after tests prove parity).

### M3 `v2_crm`
```
customers + lifecycle_stage text default 'customer' check in('lead','prospect','customer','vip','inactive'),
          + company_id uuid null, + owner_id uuid null, + tags text[] default '{}', + source text,
          + position text, + last_interaction_at timestamptz, + next_follow_up_at timestamptz, + archived_at
companies(id, business_id, name, industry, website, email, phone, address, size_band, owner_id, notes, archived_at)
leads(id, business_id, name, company_name, company_id, customer_id null, email, phone, source text
      check in('website','social','whatsapp','messenger','instagram','lead_ad','referral','direct','advertisement','import','other'),
      status text check in('new','contacted','qualified','unqualified','converted','lost'), score int 0..100,
      estimated_value numeric(14,2), owner_id, campaign_id null, conversation_id null, tags text[], notes,
      last_contact_at, next_follow_up_at, converted_at, lost_reason, archived_at)
pipelines(id, business_id, name, is_default)  pipeline_stages(id, pipeline_id, key, name_en, name_ar, sort, probability int, kind text('open','won','lost'))
deals(id, business_id, pipeline_id, stage_id, title, customer_id, company_id, lead_id, value numeric(14,2),
      currency, probability int, expected_close_date date, owner_id, source, priority text, won_at, lost_at,
      lost_reason, notes, last_activity_at, archived_at)
activities(id, business_id, type text('call','meeting','email','note','whatsapp','messenger','instagram','sms','system'),
           title, body, lead_id, customer_id, company_id, deal_id, task_id, conversation_id, owner_id,
           occurred_at, duration_min int)
saved_views(id, business_id, user_id, entity text, name, filters jsonb, columns jsonb, shared bool)
```
Function `convert_lead(p_lead, p_customer_id null, p_new_customer jsonb, p_company jsonb, p_deal jsonb, p_project jsonb, p_follow_up jsonb)`
→ one transaction, duplicate check by phone/email, returns ids.

### M4 `v2_tasks`
```
projects(id, business_id, name, description, status text('planning','active','on_hold','completed','archived'),
         priority, owner_id, start_date, due_date, customer_id, company_id, deal_id, order_id, budget numeric(14,2),
         currency, template_key, labels text[], archived_at)
project_members(project_id, user_id, pk)
board_columns(id, business_id, project_id null, title_en, title_ar, status_key, color, sort)
tasks(id, business_id, project_id null, parent_task_id null, kind text default 'task' check in('task','follow_up','delivery_setup','approval'),
      title, description, status text('backlog','todo','in_progress','in_review','blocked','done','cancelled'),
      priority text('none','low','medium','high','urgent'), assignee_id, reporter_id, start_date, due_at timestamptz,
      estimate_min int, actual_min int, labels text[], related_type text, related_id uuid, completed_at, sort numeric, archived_at)
task_dependencies(task_id, depends_on_task_id, kind text('blocks','related'), pk, check no self)   -- trigger prevents cycles
task_comments(id, business_id, task_id, author_id, parent_id, body, mentions uuid[], edited_at)
comment_reactions(comment_id, user_id, emoji, pk)
milestones(id, business_id, project_id, title, due_date, status text('upcoming','completed','at_risk'))
project_templates(key, business_id null, name_en, name_ar, tasks jsonb)      -- global + business-defined
```

### M5 `v2_catalog_inventory`
```
products (existing) + kind text default 'service' check in('physical','service'), + sku text, + category_id, + brand,
         + track_stock bool default false, + has_variants bool default false, + tax_rate numeric(5,2),
         + requires_prescription bool default false, + track_batches bool default false,
         + reorder_threshold numeric(14,3), + supplier_id, + description, + image_path, + archived_at
         (unique(business_id, sku) where sku is not null)
product_categories(id, business_id, name, name_ar, parent_id)
product_options(id, product_id, name, name_ar, sort)  e.g. Size, Colour
product_option_values(id, option_id, value, value_ar, sort)
product_variants(id, business_id, product_id, sku, name_suffix, option_value_ids uuid[], unit_price numeric(14,2) null,
                 cost_price numeric(14,2) null, archived_at, unique(business_id, sku))
barcodes(id, business_id, code text, product_id, variant_id null, symbology text, unique(business_id, code))
suppliers(id, business_id, name, phone, email, notes, archived_at)
stock_levels(business_id, location_id, product_id, variant_id null, batch_id null, on_hand numeric(14,3),
             reserved numeric(14,3), damaged numeric(14,3), updated_at, pk(location_id, product_id, coalesce(variant), coalesce(batch)))
             -- written ONLY by functions below; RLS read-only for clients
batches(id, business_id, product_id, variant_id, batch_no, expiry_date date, received_at)
stock_movements(id, business_id, location_id, product_id, variant_id, batch_id, type text
                check in('purchase_receipt','sale','return_restock','return_damaged','reservation','release',
                         'adjustment','transfer_out','transfer_in','stocktake','damage'),
                qty_delta numeric(14,3), unit_cost numeric(14,2), ref_type text, ref_id uuid, reason text,
                performed_by uuid, created_at)      -- append-only (no update/delete policy)
purchase_receipts(id, business_id, supplier_id, location_id, reference, received_at, total_cost, notes, status('draft','received'))
purchase_receipt_lines(id, receipt_id, product_id, variant_id, qty, unit_cost, batch_no, expiry_date)
transfers(id, business_id, from_location_id, to_location_id, status('draft','in_transit','received','cancelled'), lines jsonb snapshot, sent_at, received_at)
stocktakes(id, business_id, location_id, status('counting','review','approved','cancelled'), started_by, approved_by)
stocktake_lines(stocktake_id, product_id, variant_id, batch_id, expected, counted)
```
Functions: `apply_stock_movement(...)` (locks the stock_levels row `FOR UPDATE`, rejects negative unless
`settings.allow_negative_stock` and caller has `inventory.stock.override_negative`), `receive_purchase(p_receipt)`,
`send_transfer`, `receive_transfer`, `approve_stocktake`, `pick_batches_fefo(product, variant, location, qty)`.

### M6 `v2_orders_pos`
```
orders(id, business_id, number text, channel text check in('manual','inbox','pos','woocommerce','shopify','api','ai'),
       external_ref text, customer_id, location_id, status text check in('draft','confirmed','processing','ready',
       'dispatched','delivered','cancelled','returned','partially_returned'), subtotal, discount_total, tax_total,
       delivery_fee, total, currency, payment_status text('unpaid','partial','paid','refunded'), payment_method_hint,
       cod bool default false, invoice_id null, delivery_address jsonb, notes, campaign_id null, conversation_id null,
       confirmed_at, delivered_at, cancelled_at, cancel_reason, unique(business_id, number), unique(business_id, channel, external_ref))
order_lines(id, order_id, product_id, variant_id, title, qty, unit_price, discount, tax_rate, line_total, returned_qty)
order_events(id, business_id, order_id, type, data jsonb, actor_id, created_at)
invoices + doc_type text default 'invoice' check in('invoice','pos_receipt','order_invoice'), + order_id null,
         + pos_session_id null, + location_id null                     -- reports keep reading invoices (D8)
registers(id, business_id, location_id, name, receipt_footer, receipt_width text('80mm','58mm'), archived_at)
pos_sessions(id, business_id, register_id, opened_by, opened_at, opening_float, closed_by, closed_at,
             expected_cash, counted_cash, variance, status('open','closed','approved'), approved_by, notes)
pos_cash_events(id, session_id, type('cash_in','cash_out'), amount, reason, actor_id, created_at)
returns(id, business_id, invoice_id, order_id, reason, refund_method, refund_amount, restock bool, created_by, created_at)
return_lines(return_id, invoice_item_id, qty, restock_to text('stock','damaged'))
receipt_tokens(token text pk, business_id, invoice_id, expires_at)        -- public e-receipt /r/{token}
```
Functions: `confirm_order(p_order)` (reserve stock), `dispatch_order` (deduct), `cancel_order` (release),
`deliver_order` (+invoice per setting, COD payment), `return_order_lines`, `pos_complete_sale(p_session, p_payload jsonb, p_idem uuid)`
(creates `invoices(doc_type='pos_receipt',status='paid')` + items + payments + stock `sale` movements + FEFO batches, all in one tx),
`pos_close_session(p_session, p_counted)`. Plan limit trigger counts `doc_type='invoice'` only for the free plan; POS/order docs limited via `plan_features`.

### M7 `v2_deliveries`
```
deliveries(id, business_id, order_id, tracking_token text unique, courier_id uuid null, location_id,
           status text check in('pending_assignment','assigned','picked_up','in_transit','arrived','delivered','failed','returned_to_store'),
           address jsonb, dest_lat, dest_lng, scheduled_for timestamptz null, eta_at timestamptz, eta_updated_at,
           delivery_fee, cod_amount, cod_collected numeric(14,2), proof_type text('code','photo','signature'),
           proof_code_hash text, proof_path text, failure_reason, started_at, delivered_at, token_expires_at)
delivery_events(id, business_id, delivery_id, status, note, lat, lng, actor_id, created_at)
delivery_positions(id bigint identity, business_id, delivery_id, courier_id, lat numeric(9,6), lng numeric(9,6),
                   accuracy_m real, speed_mps real, heading real, recorded_at timestamptz, received_at timestamptz)
                   -- partition by month or prune > 90 days (job); index (delivery_id, recorded_at desc)
courier_settlements(id, business_id, courier_id, period_start, period_end, cod_expected, cod_handed, status, approved_by)
```
Broadcast: trigger/func after position insert → `realtime.send(payload, 'position', 'delivery:'||id, true)` and
`'business:'||business_id||':fleet'` (throttled: latest point per courier per 5 s).
RLS on `realtime.messages`: topic `delivery:{id}` readable if `has_permission(b,'deliveries.track.view')` or the
user is the assigned courier; `business:{id}:fleet` needs `deliveries.fleet.view`. Clients never INSERT.

### M8 `v2_hr`
```
employees(id, business_id, user_id null, code, name, name_ar, job_title, job_title_ar, department, manager_id,
          phone, email, employment_type, status('active','on_leave','archived'), location_id, start_date,
          shift_template_id, annual_leave_balance numeric(5,1), sick_leave_balance numeric(5,1), archived_at)
employee_documents(id, business_id, employee_id, title, category, path, expires_at, restricted bool)
shift_templates(id, business_id, name_en, name_ar, start_time time, end_time time, days int[], grace_min int default 10)
shift_assignments(id, business_id, employee_id, shift_template_id, week_start date, overtime_min int)
attendance(id, business_id, employee_id, date date, check_in_at, check_in_lat, check_in_lng, check_in_distance_m,
           check_out_at, check_out_lat, check_out_lng, status('present','late','absent','on_leave','missing_punch'),
           location_id, note, correction_status('none','requested','approved','rejected'), correction_note, unique(employee_id,date))
field_pings(id bigint, business_id, employee_id, lat, lng, accuracy_m, recorded_at)    -- only if opted-in, 30-day retention
leave_requests(id, business_id, employee_id, type('annual','sick','emergency','unpaid'), start_date, end_date,
               days numeric(4,1), reason, doc_path, status('pending','approved','rejected','cancelled'),
               reviewed_by, reviewed_at, review_comment)
performance_reviews(id, business_id, employee_id, period, rating_label, goal_completion int, feedback, reviewer_id)
```
Functions: `attendance_check(p_employee, p_lat, p_lng, p_kind 'in'|'out')` (server computes haversine distance to
location, rejects outside radius, computes late vs shift + grace), `review_leave(...)` (adjust balances).

### M9 `v2_inbox_marketing`
```
channel_accounts(id, business_id, channel text('whatsapp','messenger','instagram'), external_id text,
                 display_name, phone_number, waba_id, page_id, ig_user_id, status text('connected','needs_reauth','error','pending_review','disconnected'),
                 token_ciphertext bytea, token_expires_at, scopes text[], ai_mode text default 'off' check in('off','suggest','auto_hours','auto_always'),
                 last_webhook_at, unique(channel, external_id))
conversations(id, business_id, channel_account_id, channel, external_thread_id, customer_id null, lead_id null,
              order_id null, contact_name, contact_handle, assigned_to uuid null, status('open','waiting','resolved'),
              priority, unread_count int, last_message_at, last_inbound_at, window_expires_at, opt_in text('opted_in','opted_out','unknown'),
              ai_handoff bool default false, tags text[], unique(channel_account_id, external_thread_id))
messages(id, business_id, conversation_id, direction('in','out'), sender_type('customer','agent','ai','system'),
         sender_user_id, external_message_id text unique, type text('text','image','document','audio','template','interactive','location'),
         body, media_path, template_name, status('queued','sent','delivered','read','failed'), error_code, is_internal_note bool,
         billable_category text null, created_at)
message_templates(id, business_id, channel_account_id, name, language, category('UTILITY','MARKETING','AUTHENTICATION'),
                  status('APPROVED','PENDING','REJECTED','PAUSED'), components jsonb, synced_at)
message_usage(business_id, month date, channel, outbound_count int, ai_outbound_count int, pk)
knowledge_items(id, business_id, kind('faq','policy','hours','delivery_area'), question, answer, answer_ar, active)
automation_rules(id, business_id, trigger text, channel, template_id, conditions jsonb, require_approval bool,
                 require_opt_in bool, schedule text, enabled bool, last_run_at)
automation_runs(id, rule_id, business_id, target_type, target_id, status('pending_approval','sent','skipped','failed'), detail, created_at)
ad_accounts(id, business_id, external_id, name, currency, token_ciphertext, status)
campaigns(id, business_id, ad_account_id, external_id, name, objective, status, start_date, end_date, last_synced_at)
campaign_insights(campaign_id, date, spend numeric(14,2), impressions bigint, clicks bigint, leads int, pk(campaign_id,date))
social_posts(id, business_id, channel_account_id, caption, media_paths text[], scheduled_at, status('draft','pending_approval','scheduled','published','failed'),
             approved_by, external_post_id, failure_reason, published_at)
```
Token encryption: AES-256-GCM in the backend with `CHANNEL_TOKEN_KEY` (env, 32 bytes) → `token_ciphertext`
(iv|tag|ct). Tokens never leave the backend, never logged.

### M10 `v2_ai_integrations`
```
ai_agents(id, business_id, name, template_key, provider text, model text, instructions, language, style,
          allowed_tools text[], require_approval_level int default 3, daily_action_limit int, active)
ai_tool_calls (existing) + agent_id, + approval_level int, + approved_by, + executed_at, + result jsonb, + error
ai_usage(business_id, month date, provider, input_tokens bigint, output_tokens bigint, requests int, pk)
api_keys(id, business_id, name, prefix text, key_hash text, scopes text[], last_used_at, revoked_at, created_by)
webhook_endpoints(id, business_id, url, events text[], secret_ciphertext, active)
webhook_deliveries(id bigint, endpoint_id, event, payload jsonb, status_code int, attempt int, next_attempt_at, delivered_at)
connectors(id, business_id, kind('woocommerce','shopify'), config_ciphertext, status, last_sync_at, settings jsonb)
external_refs(business_id, kind, external_id, entity, entity_id, pk(business_id,kind,external_id,entity))
```

### M11 `v2_jobs_notifications`
Enable `pgmq` + `pg_cron`. Queues: `webhooks_in`, `messages_out`, `ai_replies`, `notifications`, `webhooks_out`,
`sync`, `media`. `notifications` (existing) + `category`, `entity_type`, `entity_id`, `actor_id`.
`notification_prefs(business_id, user_id, category, in_app bool, push bool, email bool, pk)`.

### Contract migrations (later, after mobile 2.x ≥ 95% adoption)
Drop duplicate legacy columns on `businesses` (`currency_code`/`default_currency_code` text vs enum), retire
`member_role` enum in RLS helpers. **Not in v2.0.**

## 5. Permission keys (seed)

Format `module.resource.action`. Actions: `view, create, edit, delete, approve, export, manage` + special.

```
workspace.dashboard.view           finance.invoice.{view,create,edit,void,send}     finance.payment.{view,create,delete}
finance.expense.{view,create,edit,delete}   finance.reports.view   finance.reports.view_sensitive (profit, margins, costs)
crm.lead.{view,create,edit,delete,assign,export}  crm.customer.{view,create,edit,delete,export}  crm.company.*
crm.deal.{view,create,edit,delete,move}  crm.activity.{view,create}
inbox.conversation.{view,reply,assign,resolve}  inbox.template.manage  inbox.channel.manage  inbox.ai.configure
marketing.post.{view,create,approve,publish}  marketing.campaign.view
tasks.task.{view,create,edit,delete}  tasks.project.{view,create,edit,delete}
catalog.product.{view,create,edit,delete}  catalog.product.view_cost
inventory.stock.{view,adjust,receive,transfer,stocktake,approve_stocktake,override_negative}
orders.order.{view,create,edit,confirm,cancel,return}
pos.sale.create  pos.sale.discount  pos.sale.price_override  pos.sale.return  pos.session.{open,close,approve}  pos.register.manage
deliveries.delivery.{view,assign,update}  deliveries.track.view  deliveries.fleet.view  deliveries.trip.run (courier)
hr.employee.{view,create,edit,archive}  hr.employee.view_sensitive  hr.attendance.{self,view,correct_approve}
hr.leave.{self,view,approve}  hr.shift.manage  hr.staff_account.manage  roles.manage
ai.assistant.use  ai.action.approve  ai.agent.manage  ai.automation.manage
integrations.manage  settings.business.manage  settings.billing.manage
```
Scopes per role (examples): sales → `crm.* own`; cashier → `pos.* location`, `catalog.product.view all`,
`crm.customer.create all`; courier → `deliveries.trip.run own`, `deliveries.delivery.view own`;
employee → `tasks.task.view own`, `hr.*.self`.

## 6. Endpoint catalog (new, all under `/api/v1`, all business-scoped unless marked 🌐 public or 🔑 API key)

Notation: `@perm` = required permission. All list endpoints support cursor pagination + filters.

### 6.1 Workspace, config, roles, staff
| Method | Path | Perm | Notes |
|---|---|---|---|
| GET | `/me/workspace` | member | `{ user, business, member{roleKey, experience, locationIds, mustChangePassword}, permissions[{key,scope}], modules[], plan{code,features}, pack{key, nav, dashboardWidgets, terms} }` — the one call clients use to build the shell |
| GET | `/me/businesses` | auth | business switcher |
| GET | `/dashboard/today?period=` | workspace.dashboard.view | `{ needsYou[{type, count, topItems[], action}], money{sales, received, outstanding, expenses, netCash, previous}, widgets[{key, data}], checklist[] }` — items filtered by the caller's permissions; money from existing canonical report functions |
| POST | `/me/password` | auth | change password (clears must_change_password) |
| GET | `/config/business-types` | auth | packs list (for onboarding) |
| PUT | `/config/business-type` | settings.business.manage | apply pack (idempotent, never deletes data) |
| GET/PUT | `/config/modules` | view: member / put: settings.business.manage | toggle modules (plan-checked) |
| GET/PUT | `/config/settings` | settings.business.manage | allow_negative_stock, invoice_on (confirm/deliver), proof_type default, attendance grace, field_pings, ai defaults |
| CRUD | `/locations` | settings.business.manage | incl. geofence |
| GET | `/permissions` | roles.manage | catalog grouped by module |
| CRUD | `/roles` , `PUT /roles/:id/permissions` | roles.manage | system roles read-only; custom roles clone |
| GET | `/staff` | hr.staff_account.manage | members + status + last sign-in |
| POST | `/staff` | hr.staff_account.manage | `{employeeId?, name, email? , loginId?, roleId, locationIds[], tempPassword? }` → creates auth user (admin API, `email_confirm: true`), member row, returns `{ userId, loginIdentifier, tempPassword (once) }` |
| POST | `/staff/:userId/reset-password` | hr.staff_account.manage | new temp password, returns once |
| PATCH | `/staff/:userId` | hr.staff_account.manage | role, locations, status (suspend → ban user in auth + revoke sessions) |
| DELETE | `/staff/:userId` | hr.staff_account.manage | remove membership; delete auth user only if staff-login-ID account with no other memberships |
| — | `/team/*` (existing) | kept | delegates to roles/staff; old enum roles still accepted |

### 6.2 CRM
`CRUD /leads` · `POST /leads/bulk` (assign/status/tags) · `POST /leads/:id/convert` · `POST /leads/import` (CSV, async job) ·
`GET /leads/export` · `CRUD /companies` · customers (existing) gains `?stage=&owner=&tag=` + `GET /customers/:id/overview`
(invoices, outstanding, deals, orders, activities, tasks, conversations) · `CRUD /pipelines` (+stages) ·
`CRUD /deals` · `POST /deals/:id/move` `{stageId}` · `POST /deals/:id/won` · `POST /deals/:id/lost` · `POST /deals/:id/invoice` (draft invoice, owner confirms) ·
`CRUD /activities` · `GET /crm/overview?period=` · `CRUD /saved-views` ·
🌐 `POST /public/leads/:businessSlug` (website form; Turnstile token required; rate-limited).

### 6.3 Tasks
`CRUD /projects` · `POST /projects/from-template` · `GET /projects/:id/summary` (progress, finances from linked invoices/expenses) ·
`CRUD /tasks` (`?assignee=me&status=&due=&project=&related=type:id&view=calendar`) · `POST /tasks/:id/move` ·
`POST/DELETE /tasks/:id/dependencies` · `CRUD /tasks/:id/comments` · `POST /comments/:id/reactions` ·
`CRUD /milestones` · `CRUD /board-columns` · `GET /tasks/overview` · `GET /tasks/workload?from=&to=` · `GET /project-templates`.

### 6.4 Catalog & inventory
products (existing) + `?kind=&category=&barcode=&lowStock=` · `GET /products/lookup?code=` (barcode/SKU → product+variant+price+stock at location; used by POS & scan) ·
`CRUD /products/:id/variants` · `POST /products/:id/variants/generate` (options matrix) · `CRUD /barcodes` · `POST /barcodes/generate` ·
`CRUD /categories` · `CRUD /suppliers` · `GET /inventory/levels?location=&product=` · `GET /inventory/movements` ·
`POST /inventory/adjustments` (Idempotency-Key) · `CRUD /purchase-receipts` + `POST /purchase-receipts/:id/receive` ·
`CRUD /transfers` + `/send` + `/receive` · `CRUD /stocktakes` + `PUT /stocktakes/:id/lines` + `/approve` ·
`GET /inventory/alerts` (low stock, near expiry ≤ N days) · `GET /inventory/valuation` (perm `catalog.product.view_cost`) · `POST /products/import` (CSV job).

### 6.5 Orders
`CRUD /orders` · `POST /orders/:id/confirm|process|ready|dispatch|deliver|cancel` · `POST /orders/:id/returns` ·
`GET /orders/:id/timeline` · `POST /orders/:id/invoice` · `GET /orders/stats?period=` ·
🔑 `POST /api/orders` (API key, scope `orders:write`, Idempotency-Key, maps external customer by phone/email).

### 6.6 POS
`CRUD /registers` · `POST /pos/sessions` (open, float) · `GET /pos/sessions/current?register=` ·
`POST /pos/sessions/:id/cash-events` · `POST /pos/sessions/:id/close` `{countedCash}` · `POST /pos/sessions/:id/approve` ·
`POST /pos/sales` (Idempotency-Key required) `{ sessionId, lines[{productId,variantId,qty,unitPrice?,discount?}], customer?{phone,name}, payments[{method,amount,reference?}], note? }`
→ `{ invoiceId, number, change, receiptUrl }` · `GET /pos/sales?session=` · `POST /pos/returns` `{ invoiceId, lines[], refundMethod, restock }` ·
`GET /pos/receipts/:invoiceId` (print payload) · `POST /pos/receipts/:invoiceId/send` (WhatsApp/email) ·
`GET /pos/reports/z?session=` · 🌐 `GET /public/receipts/:token`.

### 6.7 Deliveries & tracking
| Method | Path | Perm | Notes |
|---|---|---|---|
| GET | `/deliveries?status=&courier=&date=` | deliveries.delivery.view | courier gets own only (scope) |
| POST | `/deliveries/:id/assign` `{courierId}` | deliveries.delivery.assign | push to courier |
| POST | `/deliveries/:id/accept` | deliveries.trip.run | courier |
| POST | `/deliveries/:id/verify` `{scannedCode? , checkedLineIds[]}` | deliveries.trip.run | package QR = order number token |
| POST | `/deliveries/:id/start` | deliveries.trip.run | → in_transit, starts ETA job, sends tracking message if enabled |
| POST | `/deliveries/:id/positions` (Idempotency-Key) | deliveries.trip.run | `{ points:[{lat,lng,accuracy,speed,heading,recordedAt}] }` ≤ 50/batch, rejected unless in_transit & caller is courier |
| POST | `/deliveries/:id/arrived` | deliveries.trip.run | |
| POST | `/deliveries/:id/complete` `{proofType, code?|photoPath?|signaturePath?, codCollected?}` | deliveries.trip.run | records COD payment |
| POST | `/deliveries/:id/fail` `{reason}` | deliveries.trip.run | |
| GET | `/deliveries/fleet` | deliveries.fleet.view | latest position per active courier (initial state before realtime) |
| GET | `/deliveries/:id/track` | deliveries.track.view | breadcrumb + events |
| POST | `/deliveries/:id/share` | deliveries.delivery.update | returns tracking URL; optional `sendVia: 'whatsapp'|'messenger'|'instagram'|'sms_link'` |
| GET | 🌐 `/public/track/:token` | — | `{ business{name,logo}, status, timeline[], courier?{firstName}, position?{lat,lng,updatedAt} (only in_transit/arrived), eta?, destinationArea }` + `ETag`, rate limit 1 req/5 s/IP/token |
| CRUD | `/courier-settlements` | finance.payment.create | COD reconciliation |

### 6.8 HR
`CRUD /employees` · `CRUD /employees/:id/documents` (signed URLs, restricted docs need `hr.employee.view_sensitive`) ·
`CRUD /shift-templates` · `PUT /shift-assignments` (bulk week) · `POST /attendance/check-in` & `/check-out` `{lat,lng,accuracy}` (self) ·
`GET /attendance?date=&employee=` · `GET /attendance/me` · `POST /attendance/:id/correction` · `POST /attendance/:id/correction/review` ·
`POST /field-pings` (self, only when enabled) · `CRUD /leave-requests` · `POST /leave-requests/:id/review` · `GET /hr/overview` ·
`GET /hr/availability?from=&to=` (for task assignment conflicts) · `CRUD /performance-reviews` · `GET /attendance/export` (CSV).

### 6.9 Inbox, marketing, automations
`GET /channels` · `POST /channels/whatsapp/embedded-signup` `{code, wabaId, phoneNumberId}` (exchange code → token) ·
`GET /channels/meta/oauth-url` + `POST /channels/meta/oauth-callback` (Pages + IG) · `PATCH /channels/:id` (ai_mode, hours) · `DELETE /channels/:id` ·
`GET /conversations?status=&assigned=&channel=` · `GET /conversations/:id/messages` · `POST /conversations/:id/messages` (Idempotency-Key; text/media/template; backend enforces window) ·
`POST /conversations/:id/assign|resolve|reopen|link` (customer/lead/order) · `POST /conversations/:id/lead` · `POST /conversations/:id/task` ·
`POST /conversations/:id/ai-suggest` (returns draft, never sends) · `GET/POST /message-templates` + `/sync` · `GET /inbox/usage?month=` ·
`CRUD /knowledge-items` · `CRUD /automation-rules` · `GET /automation-runs` · `POST /automation-runs/:id/approve|reject` ·
`CRUD /social-posts` + `/approve` + `/publish` · `GET /ad-accounts` · `POST /ad-accounts/connect` · `GET /campaigns` · `GET /campaigns/:id/insights` · `GET /marketing/attribution?period=`.

### 6.10 AI
Existing `/ai/*` kept. Add: `CRUD /ai/agents` · `GET /ai/tools` (registry with approval levels) · `POST /ai/chat` `{agentId?, message, context{module, entityType, entityId}}`
(streams via chunked response; tools run server-side with the caller's JWT; write tools return proposals) ·
`GET /ai/proposals?status=` · `POST /ai/proposals/:id/approve|reject` (alias of confirm/reject) · `GET /ai/executions` · `GET /ai/usage`.
Tools added: CRM (find leads, create lead/task/follow-up, move deal), orders (lookup, draft order), inventory (stock lookup, propose restock),
deliveries (status, share link), HR (availability, pending approvals), inbox (draft reply), reports (all canonical reports).

### 6.11 Integrations, files, system
`GET /integrations` (catalog + state) · `CRUD /connectors` (+ `/test`, `/sync`) · `CRUD /api-keys` (secret shown once) · `CRUD /webhook-endpoints` + `GET /webhook-endpoints/:id/deliveries` + `POST .../retry` ·
`POST /files/upload-url` `{purpose, contentType, size}` → signed URL + path (purposes: product_image, task_attachment, employee_doc, delivery_proof, chat_media, receipt) · `POST /files/complete` ·
🌐 `GET /system/status` `{ maintenance: bool, message_en, message_ar, until?, minMobileBuild }` · admin-only `PUT /system/maintenance`.

### 6.12 Inbound webhooks (🌐, signature-verified, enqueue + 200)
`GET|POST /webhooks/meta` (hub.verify_token on GET; `X-Hub-Signature-256` HMAC with app secret on POST; objects: `whatsapp_business_account`, `page`, `instagram`; fields: messages, message statuses, leadgen, feed) ·
`POST /webhooks/woocommerce/:connectorId` (`X-WC-Webhook-Signature`) · `POST /webhooks/shopify/:connectorId` (`X-Shopify-Hmac-Sha256`) · existing Paymob.
Dedup by external message/event id. Meta data-deletion callback: `POST /webhooks/meta/data-deletion`.

## 7. Events (outbound webhooks + realtime + notifications)

`order.created, order.confirmed, order.dispatched, order.delivered, order.cancelled, delivery.status_changed,
invoice.issued, invoice.paid, payment.recorded, pos.sale.completed, stock.low, stock.near_expiry, lead.created,
deal.won, conversation.assigned, message.received, leave.requested, attendance.late, ai.proposal.created`.
Outbound webhook payload `{ id, type, businessId, createdAt, data }`, header `Raqimo-Signature: t=<ts>,v1=<hmac_sha256(secret, ts.body)>`,
retries 1m/5m/30m/2h/12h then disabled + notify owner.

## 8. Jobs (pgmq + worker)

`/api/v1/jobs/worker` (cron secret, every minute on Vercel Pro; or `pg_cron` → `net.http_post`) drains queues with a
time budget (≤ 50 s): inbound webhooks → messages/leads/orders; AI replies (debounce 8 s per conversation to answer
bursts once); outbound messages with Meta rate-limit backoff; notifications (FCM/email); outbound webhooks;
connector syncs; ETA refresh for in-transit deliveries (1/min each); daily: overdue sweep (existing), near-expiry,
token expiry check (Meta long-lived tokens), position pruning (> 90 days), field pings pruning (> 30 days),
idempotency key pruning.

## 9. Security & compliance checklist

* Staff passwords: generated 12+ chars, shown once, never stored/logged by Raqimo; `must_change_password` enforced by a guard
  (all routes except `/me/password`, `/me/workspace`, sign-out return 403 `password_change_required`).
* Suspended staff: `auth.admin.updateUserById(banned_until)` + membership `suspended` (instant revoke on next request).
* Courier location accepted only while in_transit and only from the assigned courier; customer page never shows courier phone
  (call button via masked `tel:` to business number), never shows history before dispatch.
* PDPL (Egypt Law 151/2020) basics: purpose-limited location data, in-app disclosure before permission prompts, retention jobs,
  export/delete on request (extend existing account deletion to staff + customer data requests).
* Meta: encrypted tokens, data-deletion callback, delete messages when Meta webhook asks, human escalation path (required for IG messaging).
* Webhook endpoints: signature verify, replay window 5 min, dedup.
* Rate limits (existing throttler): stricter on public endpoints, staff creation, POS sales per session, location batches.
* No card data anywhere (POS card = external terminal reference only).
* Secrets added to env: `CHANNEL_TOKEN_KEY`, `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_CONFIG_ID` (embedded signup),
  `GOOGLE_MAPS_SERVER_KEY`, `OPENAI_API_KEY?`, `ANTHROPIC_API_KEY?`, `GEMINI_API_KEY?`, `TURNSTILE_SECRET`, `STAFF_LOGIN_DOMAIN=staff.raqmio.com`,
  `MAINTENANCE_MODE`.

## 10. Backward compatibility

| Old client behaviour | v2 guarantee |
|---|---|
| Mobile 1.0.4 calls invoices/payments/expenses/customers/products/reports/ai/team | Unchanged responses (new fields only added) |
| Products without `kind` | Default `service`, `track_stock=false` → no stock effects |
| Reports | Include all `doc_type`s; numbers for existing businesses identical (test asserts this on audit DB copy) |
| `member_role` enum in RLS | Kept + synced; new roles map to `viewer` in the enum |
| Free plan "10 invoices/month" | Applies to `doc_type='invoice'` only |

## 11. Trade-offs and what to revisit

| Choice | Cost we accept | Revisit when |
|---|---|---|
| Supabase Realtime for tracking (not Vercel WS) | Clients hold a Supabase realtime socket (read-only, RLS) | > 1,000 concurrent couriers or need for server push to non-Supabase clients |
| pgmq + minute cron worker | Up to ~60 s latency on non-urgent jobs (AI replies kicked immediately on webhook too) | Inbox volume > ~50 msg/s per region → dedicated worker (Fly/Render) or Vercel Queues |
| `invoices.doc_type` instead of a new sales table | Invoices table grows fast with POS | > 5 M rows → partition by month |
| Vite (no Next) | Landing/docs SSR is prerender-only | Need per-user SSR / ISR |
| One Postgres for everything | Analytics queries compete with OLTP | Heavy analytics → read replica or nightly warehouse |
