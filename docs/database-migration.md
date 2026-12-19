# Normalized records: local verification and rollback

This additive migration keeps `hisaab_data` and the original snapshot API intact. It does not automatically import any user or change device storage. Apply to the isolated local stack first; hosted cutover still requires the release gates.

The six new tables separate state, people, accounts, entries, transfers and spending. Every record has a complete source JSON object, generated typed columns, and its original array position. This preserves unknown fields, optional fields, legacy IDs, exact integer paisa and array order while supporting indexed queries. Owner-scoped composite foreign keys prohibit cross-user references. RLS uses the authenticated user ID, never editable user metadata. All functions use invoker security and an empty search path.

`import_hisaab_legacy()` imports only the caller’s existing snapshot and leaves it unchanged. Repeating the import returns the current revision and cannot overwrite newer normalized records. `save_hisaab_records()` locks per owner, validates, replaces all owned records transactionally and advances a revision. Any invalid row, foreign key, or stale revision rolls back the entire operation. The transport remains a bounded snapshot during this compatibility phase; incremental sync is a separate release gate.

Before applying, preserve the local schema and data in the ignored `.local/` directory. Use only container `supabase_db_hisaab_local`, project `hisaab_local`, API port 55431 and DB port 55432. Never reset another project or a hosted database.

Before cutover, verify synthetic import/export deep equality, counts and balances, import idempotency, failed-write rollback, two-user isolation, anonymous denial and concurrent stale-write rejection. Run the Supabase advisors and fresh/existing database migration checks.

To roll back a cutover, pause sync first. Export the **latest normalized** copy with `read_hisaab_records()` and download it; do not assume the older legacy snapshot is current. Validate that export in the app and reconcile counts/totals. Restore it explicitly to the legacy API with its current revision, then verify a read-back before switching clients. Keep the original legacy row and the latest export until staging restoration is verified. Do not drop normalized tables or delete snapshots as part of a rollback.
