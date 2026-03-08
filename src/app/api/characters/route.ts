import { NextRequest, NextResponse } from "next/server";
import type { Character } from "@/lib/types";

// In-memory character store (persists for server lifetime)
const characters: Map<string, Character> = new Map();

export async function GET() {
    const allCharacters = Array.from(characters.values()).sort(
        (a, b) => b.createdAt - a.createdAt
    );
    return NextResponse.json({ characters: allCharacters });
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { name, description, referenceImageUrl, traits } = body;

        if (!name || !description) {
            return NextResponse.json(
                { error: "Name and description are required" },
                { status: 400 }
            );
        }

        const id = name.toLowerCase().replace(/\s+/g, "-");
        const character: Character = {
            id,
            name,
            description: traits ? `${description}. Key traits: ${traits}` : description,
            referenceImageUrl: referenceImageUrl || "",
            createdAt: Date.now(),
        };

        characters.set(id, character);

        return NextResponse.json({ character });
    } catch (error) {
        console.error("[API] Character save error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to save character" },
            { status: 500 }
        );
    }
}
