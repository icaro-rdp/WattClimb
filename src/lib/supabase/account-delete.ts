import type { SupabaseClient } from "@supabase/supabase-js";

export interface AccountDeleteDeps {
  sessionClient: {
    auth: {
      getUser: () => Promise<{
        data: { user: { id: string } | null };
        error: { message: string } | null;
      }>;
      signOut: () => Promise<{ error: { message: string } | null }>;
    };
  } | null;
  adminClient: SupabaseClient | null;
}

export interface AccountDeleteResult {
  status: 200 | 400 | 401 | 500 | 503;
  body: { deleted?: true; error?: string };
}

export async function performAccountDeletion(
  deps: AccountDeleteDeps,
  confirmed: boolean
): Promise<AccountDeleteResult> {
  if (!confirmed) {
    return {
      status: 400,
      body: { error: "Explicit confirmation ({ confirm: true }) is required." },
    };
  }

  if (!deps.sessionClient || !deps.adminClient) {
    return {
      status: 503,
      body: { error: "Supabase admin client is not configured." },
    };
  }

  const { data, error: userError } = await deps.sessionClient.auth.getUser();
  if (userError || !data.user) {
    return {
      status: 401,
      body: { error: "Authentication required." },
    };
  }

  const userId = data.user.id;

  const { error: profileError } = await deps.adminClient
    .from("rider_profiles")
    .delete()
    .eq("user_id", userId);
  if (profileError) {
    return {
      status: 500,
      body: { error: `Failed to delete rider_profiles: ${profileError.message}` },
    };
  }

  const { error: accessError } = await deps.adminClient
    .from("user_access")
    .delete()
    .eq("user_id", userId);
  if (accessError) {
    return {
      status: 500,
      body: { error: `Failed to delete user_access: ${accessError.message}` },
    };
  }

  const { error: authError } =
    await deps.adminClient.auth.admin.deleteUser(userId);
  if (authError) {
    return {
      status: 500,
      body: { error: `Failed to delete auth user: ${authError.message}` },
    };
  }

  await deps.sessionClient.auth.signOut();

  return {
    status: 200,
    body: { deleted: true },
  };
}
