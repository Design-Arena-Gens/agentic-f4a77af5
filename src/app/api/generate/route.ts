import { NextResponse } from "next/server";
import {
  getCombinedInsights,
  getVideoSeoSource,
  generateSeoPackage,
} from "@/lib/youtube";

interface GenerateRequest {
  channelUrls?: string[];
  videoUrl?: string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequest;
    const channelUrls = body.channelUrls ?? [];
    const videoUrl = body.videoUrl?.trim();

    if (!videoUrl) {
      return NextResponse.json(
        { error: "videoUrl is required" },
        { status: 400 }
      );
    }
    if (!channelUrls.length) {
      return NextResponse.json(
        { error: "At least one channel URL is required" },
        { status: 400 }
      );
    }

    const [insights, video] = await Promise.all([
      getCombinedInsights(channelUrls),
      getVideoSeoSource(videoUrl),
    ]);
    const seo = generateSeoPackage(video, insights);
    return NextResponse.json({ seo, insights, video });
  } catch (error) {
    console.error("[generate] Failed to process request", error);
    return NextResponse.json(
      { error: "Unable to generate SEO package" },
      { status: 500 }
    );
  }
}
