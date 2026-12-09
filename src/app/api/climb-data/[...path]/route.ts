import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  isLocalClimbDataRouteEnabled,
  parseClimbDataRoutePath,
  resolveLocalDatasetDir,
} from "@/lib/data/local-dataset";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  if (!isLocalClimbDataRouteEnabled()) {
    return NextResponse.json(
      { error: "Local Climb data route is disabled in production" },
      { status: 404 }
    );
  }

  const { path: segments } = await context.params;
  const parsed = parseClimbDataRoutePath(segments);

  if (!parsed) {
    return NextResponse.json(
      { error: "Invalid Climb data path" },
      { status: 400 }
    );
  }

  const { dir, source } = resolveLocalDatasetDir();

  if (parsed.kind === "manifest") {
    const manifestPath = path.join(dir, "manifest.json");
    try {
      const content = await fs.readFile(manifestPath, "utf-8");
      return new NextResponse(content, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "X-WattClimb-Data-Source": source,
        },
      });
    } catch {
      return NextResponse.json(
        { error: "Climb manifest not found" },
        { status: 404 }
      );
    }
  }

  const chunkPath = path.join(
    dir,
    "v1",
    parsed.buildId,
    "chunks",
    `${parsed.cellKey}.json.gz`
  );

  try {
    const bytes = await fs.readFile(chunkPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/gzip",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-WattClimb-Data-Source": source,
      },
    });
  } catch {
    return NextResponse.json(
      { error: `Climb chunk ${parsed.cellKey} not found` },
      { status: 404 }
    );
  }
}
