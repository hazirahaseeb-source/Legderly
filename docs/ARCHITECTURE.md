# Ledgerly architecture

## System boundary

Ledgerly is a static browser application. The frontend is implemented with HTML, CSS, and vanilla JavaScript. Supabase JS v2 is loaded from a CDN. The browser communicates directly with Supabase Auth and the Supabase PostgREST API using the configured browser publishable/anon key.

There is no application server or API layer in this repository. Database authorization, tenant isolation, and privileged operations therefore depend on Supabase database policies and any separately deployed backend services.

## Main components

| Component | Responsibility |
| --- | --- |
| `index.html` | Application shell, authentication forms, navigation, dashboard, ledger, reports, audit trail, reminders, accounts, and transaction modal |
| `styles.css` | Layout, responsive behavior, themes, and component styling |
| `app.js` | Supabase client initialization, auth lifecycle, transaction operations, reports, account/credit/payment workflows, reminders, CSV handling, and local transaction sync |
| `supabase-config.js` | Supabase URL and browser publishable/anon key |
| `service-worker.js` | Static app-shell cache, offline navigation fallback, and notification event handling |
| `manifest.webmanifest` | PWA metadata and standalone launch configuration |

## Data dependencies

The current frontend references these Supabase tables:

- `transactions`: sale and expense records. The application reads and writes fields including `id`, `user_id`, `description`, `date`, `type`, `category`, and `amount`.
- `transaction_audit`: audit history for ledger changes.
- `businesses`: business profile lookup by `owner_id`.
- `contacts`: customer and supplier profiles associated with a business.
- `payment_obligations`: customer credits and supplier payables.
- `payment_records`: payments linked to individual obligations.
- `payment_audit_log`: audit history for account credit and payment changes.
- `reminder_preferences`: per-user reminder preferences.
- `notifications`: in-app reminder and notification records.
- `push_subscriptions`: browser push subscription details.

This list is derived from the current frontend queries. It is not a database migration or a complete schema contract. The repository does not currently contain a complete SQL setup/migration directory. Column types, constraints, indexes, triggers, grants, and Row Level Security policies must be confirmed against the connected Supabase project.

## Transaction data flow

1. A signed-in user creates, edits, or deletes a sale/expense.
2. The application updates the local transaction view and persists a device snapshot.
3. A pending operation is written to IndexedDB and mirrored in localStorage. The queue is keyed by user and transaction ID.
4. When online, the app flushes pending upserts/deletes to the Supabase `transactions` table.
5. After the queue flush, the app fetches the cloud transaction list and reconciles still-pending local operations into the displayed result.
6. A successful queue operation is removed from the local queue.

The queue serializes flushes and retries selected transient failures. Sync is also attempted when connectivity returns and when the page is shown, focused, or made visible.

## Offline scope

Offline persistence and queue recovery currently apply to the main sales/expense transaction ledger. The app shell is cached by the service worker. Account profiles, credit obligations, payment records, reports, and reminder preferences are not implemented as a general offline-first data layer.

The app's synchronization depends on the browser running the application. Background execution is not guaranteed, especially for installed iOS web apps. Users may need to reopen or foreground the app to resume synchronization.

Local browser storage is not an encrypted backup and may be cleared or evicted. Supabase remains the shared cloud data store.

## Financial calculation boundaries

The dashboard and reports calculate recorded net result as:

`recorded sales - recorded operating expenses`

This is a ledger summary, not a statutory or fully accrual-based profit calculation. Payments received against existing customer credit contribute to the daily cash-received figure but are not added again to sales. Supplier payments are shown separately from operating expenses in the daily cash figures.

## Authentication and authorization boundary

The frontend uses Supabase Auth email/password flows and the authenticated session to load user data. Client-side filters such as `user_id` or `business_id` are not a security boundary. Supabase Row Level Security, grants, and database constraints must enforce access isolation on every exposed table.

Review the connected project's policies and triggers before using real customer or financial information. See [SECURITY.md](../SECURITY.md).

## Reminders and push

The browser application stores reminder preferences and in-app notifications in Supabase. The daily reminder check runs from the client when the app initializes its reminder workflow; it is not a guaranteed server-side scheduled job.

The frontend can request browser notification permission and store a Push API subscription. The service worker can display an incoming push event. This repository does not include a server-side push sender or delivery scheduler, so subscription registration alone does not mean push delivery is operational.

## Deployment model

The app can be served as a static site. The live instance is hosted on Vercel. The repository does not currently include a package manifest or build command. Production deployment also depends on the separately configured Supabase project and its schema, policies, and service configuration.
