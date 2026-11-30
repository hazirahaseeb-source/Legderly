# Ledgerly V8 — Financial Dashboard

Ledgerly is a compact, responsive financial workspace for recording sales and operating expenses. This V8 redesign keeps the original Supabase-backed workflow while replacing the generic dashboard with a focused accounting view.

## What changed

- Net result, revenue, expenses, and operating margin are calculated from the selected month's real ledger entries.
- Cash flow is plotted from the transaction dates already held in the ledger.
- Expense categories, the daily position, accounting snapshot, activity ledger, and daily closes all use the same transaction data.
- The layout is responsive, accessible, supports light/dark appearance, and avoids fabricated comparison metrics.

## Existing capabilities retained

- Supabase email/password sign-in, registration, confirmation resend, password reset, recovery, and sign-out.
- Supabase reads, upserts, and deletes for transactions.
- Local cached records for continuity, plus CSV download and restore.
- Month navigation, multiple reporting currencies, sale posting, expense capture, edit, and deletion.

## Run

Serve this folder from any static web server and open index.html. The existing Supabase connection is retained in supabase-config.js.

The configured Supabase project was inactive when this release was prepared. Resume it in Supabase before expecting live authentication or transaction syncing to work.

## Supabase expectations

The current app expects a transactions table that accepts:

id, user_id, description, date, type, category, and amount.

No schema or access-policy changes are included in this UI release; existing database behavior is deliberately preserved.
