"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Character } from "@/lib/types";
import { X, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CharacterBibleProps {
    characters: Character[];
    isOpen: boolean;
    onClose: () => void;
}

export function CharacterBible({
    characters,
    isOpen,
    onClose,
}: CharacterBibleProps) {
    return (
        <div
            className={cn(
                "fixed top-0 right-0 h-full w-96 z-50",
                "bg-zinc-950/95 backdrop-blur-2xl border-l border-white/10",
                "transform transition-transform duration-500 ease-out",
                "shadow-[-20px_0_60px_rgba(0,0,0,0.5)]",
                isOpen ? "translate-x-0" : "translate-x-full"
            )}
        >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                        <Users className="h-4 w-4 text-amber-400" />
                    </div>
                    <div>
                        <h2 className="text-sm font-semibold text-white">Character Bible</h2>
                        <p className="text-[10px] text-zinc-500 uppercase tracking-wider">
                            {characters.length} character{characters.length !== 1 ? "s" : ""}
                        </p>
                    </div>
                </div>
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-zinc-500 hover:text-white rounded-full"
                    onClick={onClose}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>

            {/* Character list */}
            <div className="p-4 space-y-4 overflow-y-auto h-[calc(100%-80px)]">
                {characters.length === 0 ? (
                    <div className="text-center py-12">
                        <Users className="h-10 w-10 text-zinc-700 mx-auto mb-3" />
                        <p className="text-sm text-zinc-600">No characters yet</p>
                        <p className="text-xs text-zinc-700 mt-1">
                            Describe a character and the Director will generate them
                        </p>
                    </div>
                ) : (
                    characters.map((char) => (
                        <CharacterCard key={char.id} character={char} />
                    ))
                )}
            </div>
        </div>
    );
}

function CharacterCard({ character }: { character: Character }) {
    const [expanded, setExpanded] = useState(false);

    return (
        <div
            className={cn(
                "rounded-xl overflow-hidden border border-white/5",
                "bg-white/[0.02] hover:bg-white/[0.04]",
                "transition-all duration-200 cursor-pointer"
            )}
            onClick={() => setExpanded(!expanded)}
        >
            {/* Reference image */}
            {character.referenceImageUrl && (
                <div className="aspect-[3/2] overflow-hidden">
                    <img
                        src={character.referenceImageUrl}
                        alt={character.name}
                        className="w-full h-full object-cover"
                    />
                </div>
            )}

            <div className="p-4">
                <h3 className="text-sm font-semibold text-white">{character.name}</h3>
                <p
                    className={cn(
                        "text-xs text-zinc-500 mt-1 leading-relaxed",
                        !expanded && "line-clamp-2"
                    )}
                >
                    {character.description}
                </p>
            </div>
        </div>
    );
}
