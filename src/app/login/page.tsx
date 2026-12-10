import { LoginCard } from "@/components/organisms/LoginCard";
import { getAccessMode } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    error?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const accessMode = getAccessMode();
  const nextPath =
    params.next && /^\/(?!\/)/.test(params.next) ? params.next : "/";

  return (
    <LoginCard
      accessMode={accessMode}
      nextPath={nextPath}
      errorCode={params.error ?? null}
    />
  );
}
