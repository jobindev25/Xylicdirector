import { NextRequest, NextResponse } from "next/server";
import { ai } from "@/lib/genai";
import { VIDEO_MODEL } from "@/lib/models";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { prompt } = body;

        if (!prompt || typeof prompt !== "string") {
            return NextResponse.json(
                { error: "Prompt is required" },
                { status: 400 }
            );
        }

        console.log(`[API] Generating video: model=${VIDEO_MODEL}, prompt="${prompt.substring(0, 80)}..."`);

        const operation = await ai.models.generateVideos({
            model: VIDEO_MODEL,
            prompt,
        });

        const operationName = operation.name;

        if (!operationName) {
            return NextResponse.json(
                { error: "Failed to start video generation" },
                { status: 500 }
            );
        }

        console.log(`[API] Video operation started: ${operationName}`);

        return NextResponse.json({
            operationId: operationName,
            status: "processing",
            prompt,
        });
    } catch (error) {
        console.error("[API] Video generation error:", error);
        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : "Video generation failed",
            },
            { status: 500 }
        );
    }
}
