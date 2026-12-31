import { NextResponse } from "next/server";
import { getPublicAppConfig } from "@/config/env";

export async function GET() {
  const config = getPublicAppConfig();

  return NextResponse.json(
    {
      status: "ok",
      service: "briefready",
      phase: "Phase 0 - Foundation",
      timestamp: new Date().toISOString(),
      config: {
        maxInputCharacters: config.maxInputCharacters,
        aiRequestTimeoutMs: config.aiRequestTimeoutMs,
        aiConfigured: config.aiConfigured,
      },
    },
    { status: 200 }
  );
}
