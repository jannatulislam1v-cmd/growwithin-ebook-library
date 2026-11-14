# Phase 4 — Book ratings and reviews

## Inspection results
- Verified database baseline: **16 published books, one administrator, 52 Likes, 51 Loves, 11 Favorites, 216 legacy opens**, no duplicate interaction groups and no ratings/review structures.
- Phase 3 code and database ownership/uniqueness safeguards exist. Existing local tests passed: **3 files, 14 tests**; these do not prove live authorization.
- Read-only browser checks confirmed real Like/Love counts, all three guest prompts with Log In/Create Account/Cancel, three saved Favorites in the authorized Account, administrator dashboard access and an actual PDF page on mobile. No overflow/runtime errors observed. Tests intercepted open counting only in the browser; the total stayed 216.
- Library pagination explains its 12-card first page. Authenticated reaction writes, two-reader isolation and cross-login/device persistence were not freshly tested; no records were changed.
- Preview/live share Lovable Cloud; isolation and current backup coverage for all 16 books remain unverified. Every PDF/cover was not rechecked. No application code, accounts, permissions or database records were changed.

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

## Staged implementation after approval
1. Record existing book/settings/file/interaction fingerprints and administrator identity read-only; check backup coverage. Apply only the new schema and verify grants/RLS before connecting the interface. Existing published code must keep working.
2. Implement ratings first, including concrete rule tests and batched card summaries; verify calculations before adding reviews.
3. Add public paginated reviews and owner forms, then administrator moderation. Verify owner edits never unhide a moderated review.
4. Run regression/security checks and compare baselines. Report concurrent live changes honestly, without overwriting them.

## Testing and live-data boundaries
- Test concrete rules locally and with controlled sessions: ratings 1/5 accepted and 0/6/fractions rejected; text length boundaries; arithmetic averages/counts; duplicate/concurrent submissions; owner edits/deletes; unauthorized access; hidden-review privacy; and administrator hide/restore/delete. Local tests alone do not prove deployed authorization. Do not modify the administrator account or existing content.
- **Plan approval does not authorize creating/deleting test accounts or modifying existing readers' ratings/reviews/interactions.** Request separate permission for two temporary readers if suitable controlled test sessions are unavailable. Use only new test content for those accounts; cleanup only explicitly authorized test data. Stop/report any blocked authenticated tests.
- Check persistence after reload/fresh browser, two-reader isolation, existing reactions/Favorites, guest prompts, Library, PDF reading/download visibility, Account and dashboard. Intercept legacy open counting only inside the test browser. Compare preservation fingerprints; report concurrent live changes rather than overwriting them. File presence does not prove backup readability.
- No publishing/deployment. New schema affects the shared live database immediately even without publishing; this is why approval is required first.

## Risks, recovery and exclusions
- Public reviews introduce spam and public display-name attribution; limits, throttling and moderation reduce but cannot eliminate abuse. Inspect direct requests for identity/hidden-review exposure. Keep existing profile/file boundaries unchanged, refresh authoritative summaries after writes, and add no fingerprinting or realtime service.
- If Phase 4 fails, disable/revert only its interface and, if necessary, restrict only the new write entry points. Retain the additive tables/data for diagnosis/recovery. Do not drop tables, restore the whole database over live changes, delete books or alter existing permissions as routine rollback.
- No comments, replies, notifications, payments, popularity analytics or unrelated features. No automatic publishing.

## Approval requested
Approve the Phase 4 interface additions and **two additive tables, their constraints/grants/RLS, bounded public summary/review functions and administrator moderation rules** described above. The proposed 10–2,000-character limit, review-requires-rating/removal behavior, and text-only moderation are included in this approval. Temporary-account changes require a separate explicit approval. Implementation begins only after this plan is approved; the final detailed report will separate tested, failed and blocked checks.