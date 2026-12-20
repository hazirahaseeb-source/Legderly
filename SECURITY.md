# Security policy and data handling

## Scope

Ledgerly handles business financial records and account information. This document describes the security boundaries visible in the current repository. It is not a certification, penetration-test report, or guarantee that a particular deployment is secure.

## Reporting a vulnerability

Please do not publish credentials, personal information, customer records, exploit details, or live financial data in a public issue.

Use GitHub's private vulnerability reporting feature for this repository if it is enabled. If it is not enabled, contact the repository maintainer through the contact methods available on their GitHub profile and request a private channel before sharing technical details.

Include a concise description, affected component, impact, and safe reproduction steps. Allow time for investigation and remediation before public disclosure.

## Security boundaries

### Browser configuration

`supabase-config.js` contains the Supabase project URL and a browser publishable/anon key. A browser-delivered key is visible to users and must be treated as public. It is not a substitute for database authorization.

- Never place a Supabase service-role key, database password, private signing key, or other privileged secret in frontend code.
- Do not commit local environment files, exported customer data, access tokens, or credentials.
- Rotate any privileged secret that has been exposed.

### Authentication and authorization

The application uses Supabase Auth for email/password authentication and session handling. Client-side checks and query filters are not sufficient to isolate one business or user from another.

The connected Supabase project must enforce least-privilege grants and Row Level Security on all exposed tables, including transactions, businesses, contacts, payment obligations, payment records, audit tables, reminder preferences, notifications, and push subscriptions. Policies should be tested using separate user accounts and attempts to access another user's/business's records.

The repository does not include a complete database migration/policy bundle, so the actual deployed policies and triggers must be reviewed in Supabase before relying on them.

### Local device data

Transaction snapshots and pending transaction operations are stored in browser localStorage and IndexedDB. These browser stores are not encrypted by this application. Anyone with access to an unlocked device or its browser profile may be able to access locally stored data.

Browser storage may be cleared or evicted. It is not a durable backup. Users should sign out on shared devices and protect their device and browser profile.

### CSV exports and imports

CSV exports can contain sensitive business information. Store and share them carefully. Do not attach real customer or financial exports to public issues or pull requests.

Validate imported files and keep a separate backup before restoring data into a live account.

### Service worker and notifications

The service worker caches the app shell and handles browser notification events. Push subscription details are stored in Supabase. Push delivery requires a separately configured sender; the sender is not included in this repository.

## Before production use

- Verify Row Level Security and grants on every exposed table.
- Verify audit triggers are enabled and cannot be bypassed by ordinary clients.
- Keep privileged keys and database credentials out of browser assets and Git history.
- Test account isolation with multiple users and businesses.
- Review auth redirect URLs, email settings, and password recovery behavior.
- Define database backup, restore, and incident-response procedures.
- Test data export, import, and offline recovery using non-production test records.
- Use HTTPS for deployed environments.
- Keep dependencies and external CDN usage under review.

## Security status

No independent security audit or penetration test is claimed by this repository. Treat security review and database policy verification as required operational work before production use with sensitive business records.
