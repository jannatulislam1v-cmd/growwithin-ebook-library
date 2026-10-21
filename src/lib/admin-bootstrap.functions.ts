import { createServerFn } from "@tanstack/react-start";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * One-time administrator bootstrap.
 *
 * Creates the very first admin account (email + password) and grants it the
 * admin role. Runs entirely server-side with the privileged client, so it
 * works even though public sign-up is disabled. It refuses to do anything
 * once an admin exists, and the `one_admin_role` unique index makes the
 * single-admin guarantee atomic even under concurrent calls.
 */
export const bootstrapAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string; password: string }) => input)
  .handler(async ({ data }) => {
    const email = (data.email ?? "").trim().toLowerCase();
    const password = data.password ?? "";

    if (!EMAIL_RE.test(email)) {
      throw new Error("Please enter a valid email address.");
    }
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: adminExists, error: existsError } = await supabaseAdmin.rpc("admin_exists");
    if (existsError) throw new Error("Could not check setup status. Please try again.");
    if (adminExists) {
      throw new Error("Setup is already complete. Please sign in instead.");
    }

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError || !created.user) {
      throw new Error(createError?.message ?? "Could not create the account. Please try again.");
    }

    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: created.user.id, role: "admin" });

    if (roleError) {
      // Roll back the account so setup can be retried cleanly.
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not grant administrator access. Please try again.");
    }

    return { ok: true as const };
  });
