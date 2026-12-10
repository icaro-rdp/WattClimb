import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { performAccountDeletion } from "@/lib/supabase/account-delete";

describe("performAccountDeletion", () => {
  it("requires explicit confirmation", async () => {
    const result = await performAccountDeletion(
      { sessionClient: null, adminClient: null },
      false
    );
    expect(result.status).toBe(400);
  });

  it("returns 503 when Supabase clients are unconfigured", async () => {
    const result = await performAccountDeletion(
      { sessionClient: null, adminClient: null },
      true
    );
    expect(result.status).toBe(503);
  });

  it("returns 401 when no user session is active", async () => {
    const sessionClient = {
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: null },
          error: null,
        })),
        signOut: vi.fn(async () => ({ error: null })),
      },
    };
    const adminClient = {} as SupabaseClient;

    const result = await performAccountDeletion(
      { sessionClient, adminClient },
      true
    );
    expect(result.status).toBe(401);
  });

  it("deletes rider_profiles, user_access, auth user, and signs out on valid request", async () => {
    const operations: string[] = [];

    const sessionClient = {
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: "user-123" } },
          error: null,
        })),
        signOut: vi.fn(async () => {
          operations.push("signOut");
          return { error: null };
        }),
      },
    };

    const adminClient = {
      from(table: string) {
        return {
          delete() {
            return {
              async eq(col: string, val: string) {
                operations.push(`delete:${table}:${col}=${val}`);
                return { error: null };
              },
            };
          },
        };
      },
      auth: {
        admin: {
          async deleteUser(userId: string) {
            operations.push(`deleteUser:${userId}`);
            return { data: { user: null }, error: null };
          },
        },
      },
    } as unknown as SupabaseClient;

    const result = await performAccountDeletion(
      { sessionClient, adminClient },
      true
    );

    expect(result).toEqual({ status: 200, body: { deleted: true } });
    expect(operations).toEqual([
      "delete:rider_profiles:user_id=user-123",
      "delete:user_access:user_id=user-123",
      "deleteUser:user-123",
      "signOut",
    ]);
  });
});
