# Existing data contract and recovery

The baseline is Git tag `prototype-baseline` (`ef3bffb`). This document describes the current format; no database schema migration has been applied.

## Formats

- Device records: JSON at `localStorage['hisaab-final.v1']`, current `v: 2`. Backups use the same object.
- Cloud: the same JSON payload in `hisaab_data`, with a per-user revision. The server currently limits payloads to 1,000,000 bytes.
- `people`: `id`, `name`, optional `rel`, deterministic avatar `seed`.
- `tx`: `id`, person `pid`, kind `k` (`lent`, `borrowed`, `received`, `paid`), positive integer-paisa `a`, local calendar `d`, optional `due`, note `n`, account `ac`.
- `accts`: `id`, `name`, type (`cash`, `bank`, `wallet`, `other`), nonnegative integer-paisa opening balance `open`.
- `xf`: `id`, source `f`, destination `t`, positive integer-paisa `a`, date `d`, note `n`.
- `sp`: `id`, category `c`, positive integer-paisa `a`, date `d`, note `n`, account `ac`.
- Other fields: last-used account `la`, `theme`, backup date `bk`, PIN hash `pin`, salt `ps`, and `onboarded`.
- Empty/missing `ac` on old entries or spending means the account was not tracked. Preserve that meaning.
- The session and linking preferences remain separate at `hisaab-auth.v1` and `hisaab-cloud.v1`. Never log or export session credentials.

## Financial invariants

Person balance = lent + paid back − borrowed − received. Positive means owed to you. Account balance = opening balance − lent − paid back + borrowed + received + incoming transfers − outgoing transfers − spending.

Transfers change two accounts without changing their combined total or spending. Balances are derived, never stored. Repayments apply to oldest opposing entries when calculating what remains due. Use integer paisa throughout.

`test/fixtures/representative.json` is synthetic. It exercises all four entry kinds, decimal rupees, two accounts, a transfer, spending, and a legacy untracked entry. Its expected person balances are 61,284 and −40,000 paisa; account balances are 952,605 and 2,015,000 paisa.

## Safe loading and replacement

`shared/backup.js` validates without dropping, truncating, or rewriting records. Unsupported versions, malformed dates, invalid references, duplicate IDs, and invalid amounts require recovery. The original saved bytes remain untouched; the recovery screen can download them. Missing optional legacy collections remain supported.

Restoring validates before any replacement. The review shows record counts. A previous copy is kept in `hisaab-recovery.v1`, with a reason/date and the exact original JSON string. Settings → Previous device copies downloads individual copies. Copies are not automatically pruned. If preservation fails because storage is full, replacement stops.

Device replacement pauses automatic cloud sync before writing the new copy. Clearing device data also preserves a copy and leaves cloud records unchanged. Choosing the device copy over a fetched cloud conflict first preserves the fetched cloud payload, then uses its expected revision. This is snapshot replacement, not record merging.

Demo mode changes memory only, pauses scheduled sync, and restores the real in-memory state when closed. A refresh opens the actual saved data. No sample changes are written into the real key.

Local persistence throws on failure, restores the last durable state in memory, leaves the form draft open, and stops success feedback. A recovery-blocked copy cannot be synced. The PIN is a privacy screen, not encryption. Destructive forgotten-PIN reset is disabled pending an authenticated, verified recovery design; forgotten-PIN help never erases records.

## Evidence and remaining work

Automated checks cover backup round trips, legacy input, invalid input preservation, storage-write failure, account-only sync protection, sample isolation, restore preservation, financial reconciliation, delete/Undo, reload, and mocked cloud conflicts. Browser checks demonstrated sample isolation after refresh, synthetic file restore/reload, expected account totals, backup download, and access to preserved previous copies.

These are local and mocked checks. Live Supabase behavior, complete browser form parity, multi-tab write conflicts, secure account switching, authenticated PIN recovery, normalized storage migration, device storage eviction, and a production backup/restore exercise remain release work. Recovery copies are sensitive local data and should be included in a future complete deletion/privacy review.
