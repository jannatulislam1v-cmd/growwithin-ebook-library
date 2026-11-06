# Phase 4 — Book ratings and reviews

## Current inspection: verified versus unverified
- The shared database currently has **16 published books**, one administrator, **52 Likes, 51 Loves and 11 Favorites**, and **216 legacy opens**. No rating or review tables/functions exist. Existing interaction records have no duplicate reader/book/kind groups.
- Phase 3 implements ownership-protected Like/Love/Favorite records, database uniqueness, public count-only summaries, book-detail controls and Account Favorites. The existing local suites passed: **3 files, 14 tests**; these are not live authorization tests.
- Read-only browser checks using the available authorized session confirmed Account Favorites loaded with three saved book links and administrator dashboard access. Guest Like, Love and Favorite attempts each showed Log In, Create Account and Cancel. The mobile PDF rendered an actual page; no horizontal overflow or observed runtime errors occurred. Reading tests intercepted the legacy open-counter request only in the test browser; the database total remained 216.
- The Library shows 12 cards per page by design; its existing pagination handles the 16-book collection. This is not missing book data.
- Authenticated Like/Unlike, Love/Unlove, Favorite add/remove, two-reader isolation and logout/device persistence were not newly exercised because this inspection made no writes. Their code and database safeguards exist, but do not describe all Phase 3 write flows as freshly verified.
- Preview and published website share Lovable Cloud. No isolated test backend is verified. The current inspection did not reverify every stored PDF/cover or latest external backup coverage for all 16 books. No existing records, accounts, permissions or application code were changed.

## Reader experience
1. Add an accessible **1–5-star selector** on published book details. Show the reader's saved choice, update action and remove action. Only whole-star values are accepted; pending requests cannot be double-submitted.
2. Display a compact average and rating count on existing book cards and detail pages. Calculate from saved ratings, show one decimal only for display, and show “No ratings yet” rather than an invented score. Batch card summaries rather than one request per card; preserve covers, links and layout.
3. Add an unframed reviews section below existing book content, with reader display name, current rating, plain-text review and date. Edited entries also indicate their update date. Load newest first with pagination, loading/empty/error/retry states.
4. Readers can submit one review per book after selecting a rating, edit it or delete it independently of their rating. Proposed review limit: **10–2,000 trimmed characters**, including Bengali/Unicode text. No HTML, images, links-as-actions or replies are introduced.
5. Keep one authoritative rating associated with each review: updating the rating updates the stars shown beside the review. Removing a rating when it has a review asks for confirmation because it also removes that reader's review. Deleting review text alone leaves the rating intact.
6. Guests retain all existing browsing, reading and permitted downloads. Rating/review attempts reuse the current Log In/Create Account/Cancel prompt and validated return-to-book destination. No action is automatically submitted after sign-in.
7. Reuse the GROW WITHIN editorial tokens, existing buttons/forms/dialogs, keyboard-accessible stars with named values, mobile tap targets and reduced-motion behavior. Do not redesign Home, Library, the reader or Account.

## Administrator moderation
- Add a **Reviews** view within the existing administrator dashboard, keeping book totals, uploads, editing, publishing and deletion unchanged.
- Show book, public display name, rating, text, dates and visible/hidden status. Provide book/status filters and paginated results.
- Administrators can hide, restore or delete review text, with confirmation for permanent deletion. They cannot change a reader's rating or author identity.
- Hidden reviews disappear from public listings but remain readable/editable/deletable by their owner and visible to administrators. Owner edits do **not** unhide a moderated review; only an administrator can restore it.
- Hiding/deleting review text does not remove the independently submitted star rating; rating averages therefore include all saved ratings. This boundary keeps review moderation from silently rewriting readers' ratings.
- Readers never gain moderation privileges. No admin bootstrap, new roles, role changes or authentication-setting changes.

## Technical changes requiring approval
### Additive database structures
- Add separate `book_ratings` and `book_reviews` tables. Each has a unique reader/book pair; ratings store an integer score, timestamps and existing book reference. Reviews store plain text, timestamps, moderation state and the reader/book reference to a rating. No duplicate email, password, avatar or role fields.
- Integer score constraint: **1 through 5**, inclusive. Text constraint: **10 through 2,000 trimmed characters**. Unique constraints enforce one rating and one review per reader/book even under concurrent requests.
- Reader IDs are plain UUIDs, not new foreign keys to managed authentication tables. Existing book records are referenced, never rewritten. Removing a rating cascades only to its associated new review after UI confirmation. A future existing-admin book deletion may cascade only to the associated new rating/review rows, as Phase 3 already does for interactions; no book deletion is part of implementation/testing.
- Create required explicit grants, then enable RLS and policies. Add useful book/date indexes. No alterations to existing book, profile, role, interaction, storage or file-link rules.

### Security and public reads
- Guests receive no write privileges. Readers can read their own new rows (including hidden reviews), insert only for themselves on published books with PDFs, and edit/delete only their own content. They may remove their own content after a book is unpublished.
- Protect ownership/book references, creation times and moderation fields using restricted writable columns and database-side validation/triggers. Readers cannot set/unset hidden state, change ownership or bypass publication checks. Administrator-only moderation is verified against the existing protected role lookup at the database boundary, never only by the dashboard.
- Keep `profiles` private: do not broaden profile SELECT access. A narrowly scoped public review function returns **only** review text, dates, rating and the display name intended for public attribution, plus an opaque review reference and an own-review flag when authenticated. It never returns account UUIDs, emails, roles, Favorites or private storage paths. Explain at submission that the display name and review will be public; render display names/text as escaped text.
- Separate public summary functions return rating averages/counts only for eligible published books. Compute `AVG` over numeric scores and `COUNT` from source records; never average already-rounded averages. Review listings expose only visible reviews for published books. Owner/admin fetches provide explicit hidden-row read paths.
- Use fixed search paths, explicit execution grants, qualified queries, bounded pagination and no dynamic SQL in privileged database functions. Existing clients, authentication and query caching remain authoritative; private query keys include reader IDs.
- Validate input in the form and at the database/server boundary. Debounce/lock submissions, bound request payloads and enforce database-side per-reader write throttling for new content mutations to reduce flooding; allow moderation/cleanup without unsafe browser-only authorization. One-per-account does not mean one-per-person and does not eliminate multi-account abuse.
- Follow existing database/client architecture without new services or dependencies. If a server function is needed, follow the platform's current server-runtime/auth rules before adding it.

## Staged implementation after approval
1. **Baseline and migration:** record read-only fingerprints of current book IDs/slugs/settings/file references, existing interaction rows and administrator identity; check latest backup inventory. Apply only the new schema/functions/policies. Verify they exist and inspect grants/RLS before connecting the interface. Existing published code must continue to work immediately.
2. **Ratings first:** add data helpers, concrete rule tests, detail controls and batch card summaries. Verify accurate averages/counts and empty/error behavior before reviews.
3. **Reviews:** add the public paginated section and owner create/edit/delete paths, disclosure, validation and guest prompt.
4. **Moderation:** add the dashboard view and authorization-protected hide/restore/delete actions. Verify owner edits cannot restore hidden content.
5. **Regression and completion report:** run focused and existing tests, browser checks and security review; compare preservation baselines and report concurrent live changes honestly.

## Testing and live-data boundaries
- Local tests will assert concrete rules: valid 1/5 stars; rejected 0/6/fractions; one reader/book record; update/remove behavior; exact length boundaries; arithmetic averages/counts; hidden-review rules; owner-only actions and admin denial. Tests stay in the project and do not claim to prove deployed RLS.
- End-to-end checks require controlled reader sessions: submit/update/remove rating, submit/edit/delete review, concurrent duplicate attempts, forbidden owner/identity/moderation changes, public privacy checks, hidden/restore/delete flows, persistence after reload and a fresh browser context, and two-reader isolation.
- Verify actual administrator moderation through an authorized administrator session; do not modify the administrator account/password/profile or existing content.
- **Plan approval does not authorize creating/deleting test accounts or modifying existing readers' ratings/reviews/interactions.** Request separate permission for two temporary readers if suitable controlled test sessions are unavailable. Use only new test content for those accounts; cleanup only explicitly authorized test data. Stop/report any blocked authenticated tests.
- Regression checks: existing Like/Love/Favorites flows using controlled test rows, saved Favorites readback, guest prompts, Library pagination/search/cards, details, guest PDF rendering and unchanged download visibility, Account and administrator dashboard. Block only the legacy open-counter request inside the automated test browser so tests do not inflate opens.
- Compare existing book/interaction fingerprints, administrator and file references before/after. A shared live site may change concurrently; do not overwrite or “repair” user changes. Presence/reference checks do not prove every backup file is readable.
- No publishing/deployment. New schema affects the shared live database immediately even without publishing; this is why approval is required first.

## Risks, recovery and exclusions
- New public reviews introduce spam and public display-name attribution. Length limits, authentication, ownership protection, throttling and moderation reduce but cannot eliminate abuse. No fingerprinting or private identity publication.
- Incorrect RLS/privileged functions could expose hidden reviews or identity information. Inspect and test direct requests, not just buttons. The existing profile/private-file boundaries stay unchanged.
- Keep moderation text-only and rating-removal behavior explicit to avoid misleading averages or orphaned reviews. Prevent stale summaries by authoritative refresh after writes; no new realtime service is included.
- If Phase 4 fails, disable/revert only its interface and, if necessary, restrict only the new write entry points. Retain the additive tables/data for diagnosis/recovery. Do not drop tables, restore the whole database over live changes, delete books or alter existing permissions as routine rollback.
- No comments, replies, notifications, payments, popularity analytics or unrelated features. No automatic publishing.

## Approval requested
Approve the Phase 4 interface additions and **two additive tables, their constraints/grants/RLS, bounded public summary/review functions and administrator moderation rules** described above. The proposed 10–2,000-character limit, review-requires-rating/removal behavior, and text-only moderation are included in this approval. Temporary-account changes require a separate explicit approval. Implementation begins only after this plan is approved; the final detailed report will separate tested, failed and blocked checks.