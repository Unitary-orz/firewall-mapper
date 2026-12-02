# Project Rules

- Service tokens (service object, service group, literal port) are expanded to their real ports before appearing in a port position, so a group or object name never sits where a port is expected. Use `serviceToPorts` (src/lib/access.ts) + `fmtPortList` (src/components/access/FocusRows.tsx) for display and `serviceRefKind` (src/lib/access.ts) to label the token's kind (服务对象 / 服务组 / 字面端口 / 通配).
- Disabled NAT rules stay hidden by default across lists, access relationships, node aggregates and reference previews behind the `cfg.showDisabled` display preference (src/lib/uiPrefs.ts); keep the cached access-layer getters keyed on that flag so toggling it does not reuse stale results.
- Destination-focused access paths use sibling source groups and retain the source in every five-stage row; this avoids nested frames and empty reserved source columns.
- Desktop access rows reserve the same policy-column width regardless of association status, so source, NAT, destination and service columns align across groups.
- Resolve built-in services through the shared fallback catalog after configured services/groups; never inject synthetic definitions into imported configuration lists or counts.
- Keep per-chain port presentation in a pure helper beside access components, separate from access matching; summarization must not alter policy association or candidate counts.
- Config sharing stores the raw config in `config_shares` (RLS on, no policies) and is reached only through server functions in `src/lib/shares.functions.ts` using the admin client; shared configs load into the store as a non-persisted session. Why: shared firewall configs are sensitive and must be gated by token + password + expiry server-side.
- Generate share passwords in a browser-safe helper using Web Crypto with rejection sampling, never Math.random; this keeps password generation secure and independently testable.
- Custom IP names (`src/lib/aliases.ts`, localStorage) are display-only and take top display priority via `ObjectName`; never feed them into access/policy matching. Why: the user wants friendly labels without changing association results.
- NAT summary addresses use non-interactive `ObjectName` inside their existing preview triggers. Why: aliases must stay consistent without nested triggers.
- Version number and release notes live in `src/lib/changelog.ts` (APP_VERSION + CHANGELOG); bump both together. Why: one source for the header badge and the notes dialog.
- Access-relationship export is built by the pure `buildAccessExportTables` (src/lib/accessExport.ts) from the page's final visible lines; it never re-runs matching. Why: export must match exactly what the current filters show.
- Focusing a source/destination object also lists paths whose object fully covers it (any, enclosing subnet/range), narrowed to the policies whose src/dst fully contains the focused object. Why: broad rules apply to it, but other sources' policies must not show as hits.
