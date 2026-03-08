import { NextRequest, NextResponse } from "next/server";
import { ai } from "@/lib/genai";
import { IMAGE_MODEL } from "@/lib/models";

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { prompt, style = "cinematic", aspectRatio = "16:9" } = body;

        if (!prompt || typeof prompt !== "string") {
            return NextResponse.json(
                { error: "Prompt is required" },
                { status: 400 }
            );
        }

        const fullPrompt = `Generate a high-quality image in ${aspectRatio} aspect ratio: ${prompt}. Style: ${style}, high quality, detailed, professional ${style === "cinematic" ? "film still" : "illustration"}`;

        const response = await ai.models.generateContent({
            model: IMAGE_MODEL,
            contents: fullPrompt,
            config: {
                responseModalities: ["Image"],
            },
        });

        const parts = response.candidates?.[0]?.content?.parts;
        const imagePart = parts?.find((p: any) => p.inlineData?.mimeType?.startsWith("image/"));

        if (!imagePart?.inlineData?.data) {
            return NextResponse.json(
                { error: "No image generated" },
                { status: 500 }
            );
        }

        const mimeType = imagePart.inlineData.mimeType || "image/png";
        const base64 = imagePart.inlineData.data;
        const dataUri = `data:${mimeType};base64,${base64}`;

        return NextResponse.json({
            imageUrl: dataUri,
            prompt: fullPrompt,
        });
    } catch (error) {
        console.error("[API] Image generation error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Image generation failed" },
            { status: 500 }
        );
    }
}
