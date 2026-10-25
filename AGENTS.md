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

- Book files live in private storage; visitors get signed links only from `getPublishedFileUrl` (server checks published/download flags), admins read storage directly via RLS — keeps unpublished files unreachable.
- Admin = row in `user_roles`; the one-time first admin is created by the `bootstrapAdmin` server function (refuses once an admin exists), and the `one_admin_role` partial unique index enforces a single admin atomically. Public sign-up stays disabled — no public admin registration.
- Keep `pdfjs-dist` on v4: v5+/v6 use JS features missing in many phone browsers.
- Library and book details use scoped editorial theme tokens and the optional editorial BookCard variant; keep the default card presentation for Home and leave management/reader styling independent.
