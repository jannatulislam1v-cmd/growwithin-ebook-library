# Library and Book Details enhancement
- [x] Inspect existing pages, fields, and reading behavior.
- [x] Refine Library and reusable editorial book cards.
- [x] Refine Book Details with existing metadata and related books.
- [x] Verify mobile/desktop search, navigation, reading, and download visibility.
- [x] Report scope and verification; do not publish.

# Phase 2 reader accounts
- [x] Complete available read-only environment, hosted-auth, admin-path and backup checks before approval.
- [ ] Confirm hosted HIBP settings and latest automatic backup timestamp (requires owner’s settings/backup-page evidence).
- [ ] Establish approved isolated testing or shared-backend test boundaries (no isolated backend currently verified).
- [x] Inspect authentication, role functions and current public access.
- [x] Approved: close admin loophole + reader profile list.
- [x] Implement profile table, admin hardening, reader pages, account-aware nav.
- [x] Turn on reader sign-up (email confirmation required).
- [x] Live test with temporary reader (deleted afterwards).
- [ ] Publish so email links land on the new pages (waiting for owner approval).
- [ ] Verify account flows, public reading and administrator separation safely.

# Phase 3 — Like, Love and Favorites
- [x] Inspect current books, reader authentication, schema and interface.
- [x] Obtain approval for the additive interaction schema and new security policies.
- [x] Add private reader interactions and public aggregate Like/Love counts.
- [x] Add book-detail controls, guest prompt and Account Favorites.
- [x] Run focused tests and guest prompt/security, mobile and PDF-reading checks.
- [ ] Verify authenticated toggles, database duplicates, two-reader isolation, cross-session Favorites and admin dashboard (blocked: authorized sessions or separate temporary-account permission required).
- [x] Report available results and limitations; do not publish.

# Phase 4 — Ratings and reviews
- [x] Inspect Phase 3, live schema, guest prompts, saved Favorites and administrator access without changing records.
- [x] Present the additive Phase 4 implementation and security plan.
- [x] Obtain explicit approval for new rating/review schema, security rules and moderation.
- [x] Implement approved rating summaries, reader reviews and dashboard moderation.
- [x] Run unit tests, guest Library/Details/prompt/PDF checks, and non-admin moderation denial check.
- [ ] Live authenticated write/edit/delete, two-reader isolation, and administrator moderation UI checks (blocked: no temporary test-account permission granted and no live admin browser session used for writes).
- [x] Deliver detailed completion/testing report; do not publish.