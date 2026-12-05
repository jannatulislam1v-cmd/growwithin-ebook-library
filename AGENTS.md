<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Book files live in private storage; a same-origin route rechecks publication and download rules on every request, including PDF ranges, and verifies the current administrator role before serving drafts, so signed storage links never reach browsers.
- Admin = row in `user_roles`, granted only out-of-band (no app code path, no self-service setup); `claim_first_admin` is a read-only check and `one_admin_role` index enforces a single admin — so reader sign-up can never yield admin rights.
- Reader accounts: `profiles` holds display name only (own-row RLS, created by an auth.users trigger); reader pages are /login, /register, /forgot-password, /reset-password and gated /account; future reader actions use `useRequireReader` + `SignInPrompt` from src/lib/reader-auth.tsx.
- Keep `pdfjs-dist` on v4: v5+/v6 use JS features missing in many phone browsers.
- Library and book details use scoped editorial theme tokens and the optional editorial BookCard variant; keep the default card presentation for Home and leave management/reader styling independent.
- Book reactions use a separate ownership-RLS table and narrow aggregate-count RPC; private query keys include reader IDs, keeping identities and Favorites private while counts are public.
- Ratings and reviews use separate ownership-RLS tables; reviews reference ratings, public reads use identity-minimal RPCs, and moderation changes review text visibility only so ratings stay independent. Card summaries batch mounted requests to avoid per-card RPCs.
