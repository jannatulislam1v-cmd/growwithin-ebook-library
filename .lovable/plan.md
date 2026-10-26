# Phase 2 — Secure reader accounts

## Verified current state
- The live database contains **12 published books and one administrator**. No books or accounts were changed during this inspection.
- The app uses existing Lovable Cloud email/password authentication. `/auth` is currently an administrator-only sign-in page; there are no reader registration or password-reset pages.
- Administrator authorization uses the separate `user_roles` table. Existing book policies allow visitors and signed-in readers to read published books, while management actions require the admin role.
- A database unique index permits only one administrator.
- **Security conflict:** `claim_first_admin` still grants admin to any signed-in account if the administrator row is ever absent. The public bootstrap function can also create an admin when none exists. These are not acceptable fallback mechanisms once reader registration is enabled.
- You confirmed that reader profiles should contain **a display name only**.

## Proposed minimum implementation
### 1. Secure the existing administrator boundary first
- Preserve the administrator's account, password, role row and dashboard access.
- Change the legacy `claim_first_admin` function to check the caller's existing admin role only, never assign one. This preserves its current use by the administrator sign-in page without allowing escalation.
- Permanently retire public first-admin creation now that setup is complete. Do not reopen setup automatically if an admin role is missing; recovery must be an owner-controlled process, not reader registration.
- Do not alter existing book or storage access policies. Verify all other role-assignment paths before enabling sign-up.

### 2. Add private display-name profiles
- Add only a new `profiles` table with account ID, display name and timestamps; no passwords, email copies, avatar fields or roles.
- Explicit grants and row-level policies let each signed-in user read/update their own profile only. Guests cannot read profiles; users cannot change ownership or create roles.
- Use a small, validated account-creation trigger to create profiles for new accounts. Keep it independent of role assignment and test failure handling because a broken trigger can block registration.
- Existing accounts remain untouched. The existing administrator need not have a profile; the profile page can safely create their own optional profile if requested later.

### 3. Reader account pages using current infrastructure
- Add `/login`, `/register`, `/forgot-password`, `/reset-password` and a protected `/account` page. Keep `/auth` for administrator sign-in and preserve its existing credentials.
- Registration collects display name, email, password and confirmation. Enable public **reader** sign-up only after the administrator boundary is secured; retain email confirmation, leaked-password protection and disabled anonymous account creation.
- Successful registration shows a check-your-email state, not a signed-in state. Provide safe handling of duplicate registration, invalid credentials and resend attempts without revealing whether an email has an account.
- Password recovery sends a standard recovery link and opens a public password-reset form. Verify the recovery context, handle invalid/expired links and update the password through the authentication provider.
- Add account-aware header navigation with Log In/Create Account when signed out and Account/Log Out when signed in. Reuse the existing shared session listener; clear protected cached data on logout.
- Validate same-site return destinations. After login, return to the originating book where practical; never automatically submit a future interaction.
- Prepare a reusable sign-in prompt/check for future interactions, but expose no Like, Favorite, Review or Comment buttons yet.
- No social providers are added in this minimum email/password phase.

## Safety and testing gates
1. Record an unchanged book baseline (IDs, slugs, settings, file references and counts), preserve the existing external backup and verify an isolated test environment before disruptive testing.
2. Test the role-check and profile rules: a reader cannot assign roles, access drafts, read another profile, manage books or reach privileged storage. Neither first-admin endpoint may grant a reader admin, including the missing-admin scenario tested only in isolation.
3. Test registration, email confirmation, duplicate/invalid input, login, logout, display-name editing and password recovery with dedicated disposable reader accounts. Never reset the owner's password or delete their role to test recovery.
4. Verify the existing administrator session can access the dashboard. A fresh password sign-in may require an owner-performed check; no administrator credentials will be requested or printed.
5. Verify guest Library → Details → PDF reader and existing download visibility. Intercept only the legacy open-counter request in automated checks so tests do not change book counts; leave app counting behavior unchanged.
6. Test small-phone and desktop layouts, session refresh, protected navigation after logout, and invalid recovery links. Report actual email delivery separately from source-code checks.

## Unknowns to resolve before activation
- Confirm hosted email/password, signup, confirmation, leaked-password and anonymous-account settings before changing any configuration; do not guess unrelated values.
- Confirm recovery/verification redirect settings and email delivery. Some hosted settings require the owner to check **More → Users → Auth settings**. Do not promise delivery without testing it.
- Preview and published app currently share a backend: enabling signup and applying a migration can affect the live service even without publishing. Use an isolated draft/test backend where available. If isolation is unavailable, return for approval of a bounded shared-backend test/activation sequence before applying changes.
- Check existing account-creation triggers, auth quotas and provider rate limits. Avoid custom password/email systems or costly services.

## Rollback and preservation
- No existing book columns, rows, file paths, PDFs, covers, open counts or storage permissions change.
- If reader accounts must be paused, disable new signup and hide reader registration while keeping existing administrator and guest reading working. Keep created profiles/accounts rather than deleting data.
- **Never restore the unsafe administrator-claim behavior as a rollback.** Keep security hardening even if the reader interface is reverted.
- Leave additive profile schema in place if rolling back the interface. A full database restore is a last resort, not a normal rollback.
- No publishing or deployment is included; approval to implement is not approval to publish.

## Approval requested
Approve this Phase 2 plan, including **the new private profile table, public reader signup configuration, and retiring automatic administrator claiming/setup**. Implementation begins only after approval and the environment/security gates above.