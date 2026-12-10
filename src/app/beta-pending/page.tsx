import { BetaPendingCard } from "@/components/organisms/BetaPendingCard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function BetaPendingPage() {
  let email: string | null = null;
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data } = await supabase.auth.getUser();
    email = data.user?.email ?? null;
  }

  return <BetaPendingCard email={email} />;
}
