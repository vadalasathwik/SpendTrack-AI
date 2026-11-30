# Sprint 1.7A — Cross-Workspace Synchronization Report

The shared App-level state remains authoritative for the active browser session, while PostgreSQL remains authoritative for persisted records. Mutation handlers now refresh server-derived cash-flow, planner and upcoming-reminder summaries after successful expense, income, recurring, investment and savings mutations.

The confirmed Home defect was deterministic ordering of same-day date-only records in the five-item recent list. Home now uses persisted creation timestamps as a tie-breaker without changing displayed transaction dates. Daily and Home synchronization is covered by Chromium/WebKit tests, including create, edit, delete and no-refresh navigation.

Income edit/delete follow-up is documented in [SPRINT_1_7A_INCOME_MUTATION_SYNCHRONIZATION_REPORT.md](SPRINT_1_7A_INCOME_MUTATION_SYNCHRONIZATION_REPORT.md).
