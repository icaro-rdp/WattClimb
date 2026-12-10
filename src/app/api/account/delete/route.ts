import { NextResponse, type NextRequest } from "next/server";
import { performAccountDeletion } from "@/lib/supabase/account-delete";
import {
  createAdminSupabaseClient,
  createServerSupabaseClient,
} from "@/lib/supabase/server";

async function parseConfirmed(request: NextRequest): Promise<boolean> {
  try {
    const body = (await request.json()) as { confirm?: unknown } | null;
    return body?.confirm === true;
  } catch {
    return false;
  }
}

async function handleDelete(request: NextRequest) {
  const confirmed = await parseConfirmed(request);
  const [sessionClient, adminClient] = await Promise.all([
    createServerSupabaseClient(),
    Promise.resolve(createAdminSupabaseClient()),
  ]);

  const result = await performAccountDeletion(
    { sessionClient, adminClient },
    confirmed
  );

  return NextResponse.json(result.body, { status: result.status });
}

export async function POST(request: NextRequest) {
  return handleDelete(request);
}

export async function DELETE(request: NextRequest) {
  return handleDelete(request);
}
