# Google Calendar Integration Plan

## Verified current state

There is **no Google Calendar integration** in this repository. Google OAuth scopes in `server/services/auth.service.ts` are profile/email only; neither `googleapis` Calendar client nor `calendar.events.*` calls exist. `src/utils/calendar.ts#getCalendarUrl` returns a Google Calendar day URL (or `calendarHtmlLink` if already present), and `DashboardPage.tsx` opens that URL. UI type fields such as `calendarEventId`, `calendarReminderEnabled`, and “Calendar Synced” copy are not backed by the Prisma schema or server synchronization.

## Target design (proposed)

```mermaid
sequenceDiagram
  participant UI as PWA
  participant API as SpendTrack API
  participant DB as PostgreSQL
  participant Q as Calendar sync outbox
  participant GC as Google Calendar
  UI->>API: opt-in OAuth connect (PKCE + state)
  API->>GC: consent calendar.events scope
  GC-->>API: authorization code/tokens
  API->>DB: encrypted refresh token + connection
  API->>GC: create dedicated “SpendTrack AI” calendar
  API->>DB: bill/occurrence change + outbox atomically
  API->>Q: worker claims job
  Q->>GC: create/update/delete idempotently
  GC-->>API: event id/etag/status
  API->>DB: mapping and sync result
```

1. **Optional, separate consent:** retain sign-in identity scopes; add a deliberate Calendar connection flow with PKCE `state`, least privilege `https://www.googleapis.com/auth/calendar.events`, offline access, explicit consent, and redirect URI allow-list. Do not request Calendar access during basic login.
2. **Server-held tokens:** add a user-owned connection table. Encrypt Google refresh tokens using envelope encryption/KMS; store key version, expiry/scopes/revocation status, never send refresh token/client secret to browser or logs. Rotate/revoke on disconnect and delete encrypted token material.
3. **Dedicated calendar:** create/reuse a calendar named “SpendTrack AI”, persist its Google calendar ID. Provide a user choice to use another calendar only if necessary.
4. **Mapping:** use a `CalendarEventMapping` per BillOccurrence (or source object during transition): local entity ID/version, Google event ID, calendar ID, etag, last action/status/error. Put opaque local ID in event extended private properties. Never use amount/title as identity.
5. **Events/reminders:** support one-time bills and recurrence rules for EMI/SIP/insurance/subscriptions. Use event time zone from an explicit user IANA timezone; default date-only payments to a configurable local time. Per-bill notification offsets map to Calendar overrides. Calendar text should be privacy-safe by default (e.g., “Payment due: Electricity”), with amount/merchant opt-in.
6. **Idempotent async sync:** PostgreSQL remains authoritative. In the same transaction as a source change, write an outbox row with stable idempotency key. A server worker retries exponential backoff/jitter, handles 401 refresh and 429/5xx, uses event IDs/etags, and dead-letters actionable failures. The PWA may queue source mutations offline, but only the server performs Calendar API calls after source sync.
7. **Update/delete/disconnect:** source edits enqueue upsert; source deletion/cancellation enqueues Google delete (404 succeeds); disconnect presents choices to retain or delete remote calendar/events, revokes Google grant when selected, removes tokens/mappings, and stops jobs. Use Google incremental sync/webhooks only if two-way edits are later supported; initial design is one-way SpendTrack → Calendar.
8. **Security/operations:** CSRF protection, secret manager, audit events without financial payload, least-privilege access, per-user rate limits, observability and a manual “retry sync” panel. Test time zones, DST, token revocation, deleted remote calendar/events, duplicate delivery and offline recovery.

## Required schema/API work (future)

Add, by migration after approval: `GoogleCalendarConnection`, `CalendarEventMapping`, `CalendarSyncOutbox`, user timezone/privacy preferences, and the Bill/Occurrence model defined in the bill plan. Add endpoints for connect/callback/status/disconnect/retry and source-level sync status. Do not retrofit client-only `calendarEventId` fields as authority.
