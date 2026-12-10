import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationSql = readFileSync(
  path.resolve(
    process.cwd(),
    "supabase/migrations/20260501000000_init_auth_and_rider_profiles.sql"
  ),
  "utf8"
);

describe("Supabase SQL migration RLS guarantees", () => {
  it("enables RLS on both user_access and rider_profiles", () => {
    expect(migrationSql).toMatch(
      /alter table public\.user_access enable row level security/i
    );
    expect(migrationSql).toMatch(
      /alter table public\.rider_profiles enable row level security/i
    );
  });

  it("enforces SELECT-only user RLS on user_access to prevent self-promotion", () => {
    expect(migrationSql).toMatch(
      /revoke all on table public\.user_access from anon, authenticated/i
    );
    expect(migrationSql).toMatch(
      /grant select on table public\.user_access to authenticated/i
    );
    expect(migrationSql).toMatch(
      /create policy "user_access_select_own"\s+on public\.user_access\s+for select\s+to authenticated\s+using \(auth\.uid\(\) = user_id\)/i
    );
    expect(migrationSql).not.toMatch(
      /on public\.user_access\s+for\s+(insert|update|delete)/i
    );
  });

  it("enforces owner-only CRUD RLS policies on rider_profiles", () => {
    expect(migrationSql).toMatch(
      /on public\.rider_profiles\s+for select\s+to authenticated\s+using \(auth\.uid\(\) = user_id\)/i
    );
    expect(migrationSql).toMatch(
      /on public\.rider_profiles\s+for insert\s+to authenticated\s+with check \(auth\.uid\(\) = user_id\)/i
    );
    expect(migrationSql).toMatch(
      /on public\.rider_profiles\s+for update\s+to authenticated\s+using \(auth\.uid\(\) = user_id\)\s+with check \(auth\.uid\(\) = user_id\)/i
    );
    expect(migrationSql).toMatch(
      /on public\.rider_profiles\s+for delete\s+to authenticated\s+using \(auth\.uid\(\) = user_id\)/i
    );
  });
});
