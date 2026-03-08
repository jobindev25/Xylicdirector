"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { TranscriptMessage } from "@/lib/types";

interface TranscriptProps {
    messages: TranscriptMessage[];
}

export function Transcript({ messages }: TranscriptProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (containerRef.current) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [messages]);

    if (messages.length === 0) return null;

    // Show last 5 messages
    const recentMessages = messages.slice(-5);

    return (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 w-full max-w-2xl px-4">
            <div
                ref={containerRef}
                className="flex flex-col gap-2 max-h-48 overflow-y-auto scrollbar-hide"
            >
                {recentMessages.map((msg, i) => {
                    const isLatest = i === recentMessages.length - 1;
                    return (
                        <div
                            key={msg.timestamp + i}
                            className={cn(
                                "transition-all duration-500",
                                !isLatest && "opacity-40"
                            )}
                        >
                            <div
                                className={cn(
                                    "px-6 py-3 rounded-xl text-sm leading-relaxed max-w-lg mx-auto text-center",
                                    msg.role === "director"
                                        ? "bg-black/60 backdrop-blur-lg text-white border border-white/5"
                                        : "bg-white/5 backdrop-blur-lg text-zinc-400 border border-white/5"
                                )}
                            >
                                {msg.role === "director" && (
                                    <span className="text-amber-400 font-semibold text-xs uppercase tracking-widest block mb-1">
                                        Director
                                    </span>
                                )}
                                {msg.text}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
