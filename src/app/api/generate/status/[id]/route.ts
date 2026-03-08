import { NextRequest, NextResponse } from "next/server";
import { ai } from "@/lib/genai";
import type { GenerateVideosOperation } from "@google/genai";

export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        if (!id) {
            return NextResponse.json(
                { error: "Operation ID is required" },
                { status: 400 }
            );
        }

        // Construct a minimal operation object with just the name
        const operationStub = { name: id } as GenerateVideosOperation;

        const operation = await ai.operations.getVideosOperation({
            operation: operationStub,
        });

        if (!operation) {
            return NextResponse.json(
                { error: "Operation not found" },
                { status: 404 }
            );
        }

        if (operation.done) {
            const video = operation.response?.generatedVideos?.[0];

            if (video?.video?.uri) {
                return NextResponse.json({
                    status: "succeeded",
                    videoUrl: video.video.uri,
                });
            }

            return NextResponse.json({
                status: "failed",
                error: "No video in completed operation",
            });
        }

        return NextResponse.json({
            status: "processing",
        });
    } catch (error) {
        console.error("[API] Status poll error:", error);
        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : "Status check failed",
            },
            { status: 500 }
        );
    }
}
