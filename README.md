# Ledgerly

**A small-business financial management workspace for daily sales, expenses, customer credit, supplier balances, and accountable records.**

Ledgerly is a Progressive Web App (PWA) built to help small businesses keep a clear record of the money moving through the business. It brings daily transaction entry, customer and supplier accounts, period reporting, and an audit history into one focused workspace.

**Live application:** https://legderly-main.vercel.app  
**Repository:** https://github.com/hazirahaseeb-source/Legderly

> **Project status:** Active development. The repository contains a working browser application and Supabase integration. It should not be treated as a certified accounting system or as a claim of production-grade security without the deployment and database checks described below.

## Product overview

Small businesses often record sales, operating costs, customer credit, and supplier payments in separate places. Ledgerly is designed to bring those records together and make the daily position easier to understand.

The central workflow is straightforward:

1. Record sales and operating expenses.
2. Keep one account profile for each customer or supplier.
3. Record credit against the relevant account and apply payments to the specific outstanding credit.
4. Review cash received, supplier payments, daily results, and period performance.
5. Use the audit trail to inspect recorded changes.

Ledgerly distinguishes sales from collections on earlier customer credit. A payment against an existing credit is shown as cash collected, rather than being treated as a new sale in the sales and net-result calculation.

## Current capabilities

### Financial overview
- Monthly revenue, expenses, net result, and operating margin.
- Cash-flow chart based on recorded sales and expenses.
- Expense category breakdown and daily results.
- Daily cash figures that distinguish sales, customer payments collected, cash received, expenses, and supplier payments.
- Reporting currency selection.

### Ledger and reports
- Create, edit, and delete sale and expense entries.
- Browse ledger activity by reporting month.
- Daily result history.
- Date-range reports with revenue, expenses, net result, margin, expense categories, and daily performance.
- Print or save a report as PDF, and export report data as CSV.
- Download and restore transaction data using CSV.

### Customer and supplier accounts
- Maintain customer, supplier, or combined customer-and-supplier profiles.
- Reuse an existing profile instead of creating duplicate accounts for the same name.
- Record customer credit and supplier payables.
- Apply payments to a selected outstanding credit.
- View outstanding balances and account activity.
- Archive and reactivate profiles. Profiles with financial history are archived rather than permanently deleted.

### Audit history
- Display timestamped create, update, and delete activity for ledger entries.
- Display account-credit and payment activity when the corresponding audit records are available in Supabase.
- The interface reads from the `transaction_audit` and `payment_audit_log` tables. Audit completeness depends on the database triggers and policies configured in the connected Supabase project.

### Authentication and reminders
- Supabase email/password registration and sign-in.
- Email confirmation resend and password reset/recovery flows.
- Sign-out and session restoration.
- In-app daily bookkeeping reminders with configurable time and notification preferences.
- Optional browser device-notification subscription where supported and permission is granted.

## Offline behavior

Ledgerly currently supports offline continuity for **sales and expense transactions**.

- The service worker caches the application shell and uses network-first refresh for the app's local assets.
- Transaction snapshots are stored locally for the signed-in user.
- Pending transaction creates/updates and deletes are kept in an IndexedDB queue with a localStorage recovery copy.
- When connectivity returns, the app attempts to send queued changes to Supabase and refresh the cloud transaction list.
- Sync is retried on connectivity return and when the app is foregrounded or resumed.

**Scope and limitations**
- Offline queueing currently covers the main sales/expense transaction ledger. Customer and supplier account changes, credit entries, payments, reports, and reminder settings are not an offline-first workflow.
- Sync is initiated by the running app. Browser and iOS background execution is not guaranteed, so reopening or foregrounding Ledgerly may be needed for pending work to sync.
- Browser storage is device-local, can be cleared or evicted, and is not an encrypted backup. CSV exports are available as a separate user-managed copy.
- Supabase is the shared cloud data store. A local pending state should not be mistaken for confirmed cloud synchronization.

## Technology

| Area | Implementation |
| --- | --- |
| User interface | HTML5, CSS3, vanilla JavaScript |
| Application delivery | Static web application / Progressive Web App |
| Authentication and cloud data | Supabase Auth and Supabase Postgres via Supabase JavaScript v2 |
| Local transaction continuity | IndexedDB and localStorage |
| Offline application shell | Service Worker and Cache API |
| Device notifications | Web Push APIs and service-worker notification events |
| Hosting | Vercel |

The repository does not currently include a Node package manifest or a frontend build system. The browser loads Supabase JS v2 from a CDN.

## Architecture

At a high level, the browser application owns presentation and user interaction. Supabase provides authentication and shared cloud records. Local browser storage supports transaction continuity when the network is unavailable.

```mermaid
flowchart TD
    U[Business owner] --> P[Ledgerly PWA]
    P --> A[Supabase Auth]
    P <--> DB[(Supabase Postgres)]
    P <--> L[Local browser storage]
    SW[Service worker] --> C[Cached app shell]
    P --> SW
    L --> Q[Pending transaction queue]
    Q -->|When online and app resumes| DB
```

For more detail, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run locally

### Requirements
- A modern browser.
- A Supabase project configured for the tables and access policies used by the application.
- A local static web server. Opening `index.html` directly with a `file://` URL is not suitable for testing service-worker/PWA behavior.

### 1. Get the source

```bash
git clone https://github.com/hazirahaseeb-source/Legderly.git
cd Legderly
```

### 2. Configure Supabase

Edit `supabase-config.js` and set:

```js
window.SUPABASE_URL = "https://YOUR_PROJECT_ID.supabase.co";
window.SUPABASE_ANON_KEY = "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY";
```

The browser client uses a Supabase publishable/anon key. Never put a Supabase service-role key or other privileged secret in this file or any browser-delivered asset.

The connected database must contain the tables and columns used by the application. The current repository does not include a complete SQL migration or schema bootstrap script. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the table dependencies and [SECURITY.md](SECURITY.md) for the security requirements.

### 3. Serve the application

For example, with Python installed:

```bash
python -m http.server 8000
```

Open http://localhost:8000.

For a production-like PWA test, use HTTPS or localhost and test installation, service-worker caching, offline entry, and synchronization in the target browsers.

## Deployment

The application is structured as a static site and is hosted at the live URL above. The repository's `main` branch is the source branch used by the connected Vercel deployment workflow. A GitHub commit alone does not prove that a deployment has completed or that the deployed browser experience has been verified.

After changing the application:
1. Review the commit and confirm the expected files changed.
2. Check the Vercel deployment status and build output.
3. Test sign-in, transaction writes, account workflows, and the relevant responsive layouts.
4. For offline changes, test with the installed PWA as well as the browser tab, then verify the queued records in Supabase.

## Repository structure

| Path | Purpose |
| --- | --- |
| `index.html` | Application markup, navigation, forms, and views |
| `styles.css` | Responsive layout, visual system, and themes |
| `app.js` | Authentication, ledger behavior, reporting, accounts, reminders, and offline transaction sync |
| `supabase-config.js` | Supabase project URL and browser publishable/anon key |
| `service-worker.js` | App-shell caching and notification event handling |
| `manifest.webmanifest` | PWA name, launch behavior, theme, and icon |
| `icons/` | Application icon assets |
| `docs/ARCHITECTURE.md` | Architecture, data flow, and backend dependencies |
| `SECURITY.md` | Security boundaries and reporting guidance |

## Known limitations and next engineering priorities

- Add versioned SQL migrations and a reproducible database setup guide.
- Review and test Row Level Security policies for every user- and business-owned table.
- Add automated tests for financial calculations, account balances, CSV import validation, and offline queue recovery.
- Add end-to-end browser tests for authentication, transaction workflows, account workflows, and responsive layouts.
- Add stronger reconciliation for local snapshots and cloud deletions, including explicit conflict handling.
- Define and test server-side delivery for Web Push notifications; the browser code registers device subscriptions, but this repository does not include a push-dispatch service.
- Establish operational monitoring, backup/restore procedures, and a documented release process.

These are engineering priorities, not claims that the features are already complete.

## Contributing

Ledgerly is under active development. Before proposing a change:
1. Explain the user problem and expected behavior.
2. Keep financial calculations explicit and avoid counting a payment against old credit as a new sale.
3. Preserve account history and auditability.
4. Include test evidence for changes that affect financial data, authentication, or offline synchronization.
5. Never include customer records, credentials, service-role keys, or other secrets in commits or issue reports.

## License

No license file is currently included in this repository. All rights are reserved unless and until a license is added. Do not assume the code is open source merely because the repository is publicly visible.
