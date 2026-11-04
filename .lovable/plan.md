# Phase 3 — Like, Love and personal Favorites

## Inspection results
- The current database contains **14 books, all published**, one administrator role and two profiles. Preserve all current books, including the additional book beyond the 13 in the brief.
- Existing tables are `ebooks`, `profiles` and `user_roles`; no interaction table exists.
- Reader login, registration, recovery and the protected Account page already exist. The existing sign-in prompt supports return-to-book links and deliberately does not submit actions after login.
- Administrator authorization is separate from profiles. `claim_first_admin` is now a read-only check; role lookup is restricted to the caller. Existing book and private-file policies will remain untouched.
- The details page already has Read Now and permission-controlled Download buttons. Account already has profile editing and logout. Reuse these pages, existing buttons, editorial tokens and book-cover/card components.
- Prior investigation established a shared preview/live backend. No new isolated backend has been verified in this inspection. A separate preview address must not be treated as isolation.

## What readers will get
### Book details
- A compact, accessible action row below the existing reading/download actions: **Like** with a thumb icon and real count, **Love** with a heart and real count, and **Add to Favorites** with a bookmark icon.
- Clear selected states with `aria-pressed`, generous phone tap targets and restrained motion respecting reduced-motion settings.
- Like and Love are independent: a reader can select both, each at most once per book. Selecting an active action removes it.
- Prevent repeated clicks during a request. Confirm saved state and refresh authoritative counts after success; show a retryable error on failure rather than an invented count.
- Counts refresh after actions, on return to the page and on window focus. This phase does not add live streaming of other readers' actions.

### Guests
- Keep browsing, details, reading and currently permitted downloads available without login.
- Like/Love/Favorite attempts open the existing prompt, extended with an explicit **Cancel** option.
- Log In and Create Account carry the current book destination through existing validated return links. Readers must explicitly click the action again after login; nothing is automatically applied.
- Disable interactions briefly during session hydration to avoid a false guest prompt.

### Account Favorites
- Add an unframed Favorites section below the existing profile form without changing profile editing or logout.
- Show saved published books using existing covers, titles and book-detail links, plus an explicit remove action outside the card link.
- Database persistence makes Favorites available after logout/login and on another device. Do not use browser storage as the saved list.
- Include loading, empty, error/retry and removal-pending states. Unpublished/deleted books are not displayed and never expose private files; an unpublished favorite remains saved and can reappear if republished.

## Technical changes requiring approval
1. Add one separate `book_interactions` table with book ID, reader UUID, interaction kind (`like`, `love`, `favorite`) and creation timestamp. No email, display name, password, private file link or role is copied.
2. A composite primary key/unique constraint on reader + book + kind prevents duplicate records, including simultaneous requests. Kind is constrained to the three supported values. Reader UUID has no foreign key to managed auth tables.
3. Reference existing books without rewriting them. A book foreign key with cascading deletion cleans up only new interaction rows if the administrator later deletes that book through the unchanged workflow. No books are deleted during implementation/testing.
4. Grant authenticated users only the access required to select/insert/delete their own rows, then enable RLS and explicit ownership policies. Ownership comes from `auth.uid()`, never trusted UI input. No update privilege: toggles insert/delete and ownership cannot be changed.
5. New interactions may be created only for published books with a PDF. Readers can remove their own records even after a book is unpublished. Guests cannot access interaction rows or write anything.
6. Add a narrow aggregate database function returning only Like/Love totals for an available published book. Give visitors access to totals, never the underlying reader records or private Favorite totals. Use fixed search path, explicit execution grants, qualified queries and no dynamic SQL; carefully review its security-definer boundary.
7. Use the current browser database client, database authentication/RLS and React Query. Separate interaction helpers and a focused detail-action component from ebook/file helpers. Private query keys include user IDs, stay disabled when signed out, and must not leak cached state between accounts.
8. No changes to existing book/profile/role policies, auth settings, storage, file-link functions, reader controls, admin dashboard or upload/publish workflow. No new dependencies are expected.

## Risks and safeguards
- The additive migration can affect the shared live database immediately even without publishing. Only create the new table, its grants/policies/indexes and aggregate function after approval; do not edit existing records or security rules.
- RLS must protect identities while the aggregate function exposes counts. Test direct unauthorized requests, not just disabled buttons.
- Network failures and concurrent clicks can otherwise produce incorrect UI states. Use pending guards, database uniqueness and authoritative refetches; never treat unavailable counts as zero.
- Authentication transitions can otherwise show another account's cached Favorites. Scope private caches to the reader and verify logout/account-switch behavior.
- Preserve a read-only fingerprint of all existing book IDs, slugs, settings, file references and open counts before/after work. Check administrator role/account identity unchanged without exposing credentials. Flag any concurrent owner changes rather than overwriting them.
- Existing ordinary users can create multiple accounts; one-per-reader does not mean one-per-person. No unrelated anti-abuse analytics or fingerprinting is added.

## Verification and approval boundaries
### No existing account or book changes
- Run focused tests for each interaction rule, toggle state and guest no-auto-submit behavior; run the existing tests.
- Verify all six operations through the real UI, count changes after reload, duplicate rejection at the database, anonymous write denial and denial of another reader's read/delete/ownership-forgery attempts.
- Verify Favorites survive logout/login and read back in a fresh browser context simulating another device. Verify independently stored Like and Love states.
- Check desktop and Android-sized layouts, keyboard operation and clear active/inactive states.
- Exercise guest Library → Details → Reader and existing download visibility. Suppress only the legacy view-counter request within the test browser to avoid test-generated open-count changes; do not alter website counting.
- Verify administrator access using an available authorized session; if no session is available, report this as unverified and request an owner check rather than asking for passwords.

### Disposable test readers need explicit permission
- Full two-reader isolation testing needs two controlled reader sessions. **Approval of this plan does not permit creating/deleting accounts.** If suitable authorized test sessions are unavailable, request separate permission for two temporary reader accounts and their profiles before creating them.
- Use only new test interaction rows and clean up only those rows afterward. Never delete or modify existing reader/admin accounts, profiles or books. Remove temporary accounts only if separately authorized.
- Report any blocked tests honestly; do not describe signed-out or mocked checks as completed authenticated testing.

## Rollback and completion
- If a problem appears, remove/disable only the new interaction interface, keep the additive table/data in place, and preserve existing reading/login/admin flows. No table drops or full-database restore as routine rollback.
- Report completed work, concrete test results, blocked checks and any manual action required. No ratings, reviews, comments, notifications, payments or analytics.
- **No publishing or deployment.** Publishing requires separate explicit approval.

## Approval requested
Approve the Phase 3 additive interaction table, its new ownership policies and public aggregate-count function, plus the book-detail controls and Account Favorites section described above. Existing security rules and records remain unchanged. Temporary test-account creation/deletion is a separate permission gate.