import { NextResponse } from "next/server";
import { getCombinedInsights } from "@/lib/youtube";

interface AnalyzeRequest {
  channelUrls?: string[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AnalyzeRequest;
    const channelUrls = body.channelUrls ?? [];
    if (!Array.isArray(channelUrls) || channelUrls.length === 0) {
      return NextResponse.json(
        { error: "channelUrls must include at least one URL" },
        { status: 400 }
      );
    }

    const insights = await getCombinedInsights(channelUrls);
    return NextResponse.json({ insights });
  } catch (error) {
    console.error("[analyze] Failed to process request", error);
    return NextResponse.json(
      { error: "Unable to analyze the provided channels" },
      { status: 500 }
    );
  }
}
