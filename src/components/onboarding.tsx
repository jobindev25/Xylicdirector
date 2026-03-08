"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Clapperboard, Mic, Sparkles } from "lucide-react";

interface OnboardingProps {
    onStart: () => void;
}

export function Onboarding({ onStart }: OnboardingProps) {
    const [isTransitioning, setIsTransitioning] = useState(false);

    const handleStart = () => {
        setIsTransitioning(true);
        setTimeout(onStart, 600);
    };

    return (
        <div
            className={cn(
                "fixed inset-0 z-[100] flex items-center justify-center",
                "bg-black transition-opacity duration-600",
                isTransitioning && "opacity-0"
            )}
        >
            {/* Background effects */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-[128px] animate-pulse" />
                <div
                    className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/5 rounded-full blur-[128px] animate-pulse"
                    style={{ animationDelay: "1s" }}
                />
                {/* Film grain overlay */}
                <div className="absolute inset-0 opacity-[0.03] bg-[url('data:image/svg+xml,%3Csvg viewBox=%220 0 256 256%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noise%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%224%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noise)%22/%3E%3C/svg%3E')]" />
            </div>

            {/* Content */}
            <div className="relative text-center max-w-lg px-6">
                {/* Logo */}
                <div className="flex justify-center mb-8">
                    <div className="relative">
                        <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl blur-xl opacity-20 scale-150" />
                        <div className="relative h-20 w-20 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 flex items-center justify-center">
                            <Clapperboard className="h-10 w-10 text-amber-400" />
                        </div>
                    </div>
                </div>

                {/* Title */}
                <h1 className="text-4xl font-bold text-white tracking-tight mb-3">
                    Xylic Director
                </h1>
                <p className="text-zinc-500 text-sm font-medium uppercase tracking-[0.25em] mb-6">
                    Voice-First AI Filmmaking
                </p>

                {/* Description */}
                <p className="text-zinc-400 text-sm leading-relaxed mb-10 max-w-sm mx-auto">
                    Talk to your AI co-director. Describe characters, envision scenes,
                    shoot video clips — all through your voice. No buttons needed.
                </p>

                {/* Features */}
                <div className="grid grid-cols-3 gap-4 mb-12">
                    {[
                        { icon: Mic, label: "Voice-Driven", description: "Just talk" },
                        { icon: Sparkles, label: "AI Generation", description: "Images & video" },
                        { icon: Clapperboard, label: "Continuity", description: "Never miss a detail" },
                    ].map(({ icon: Icon, label, description }) => (
                        <div key={label} className="text-center">
                            <div className="h-10 w-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center mx-auto mb-2">
                                <Icon className="h-4 w-4 text-zinc-500" />
                            </div>
                            <p className="text-xs text-zinc-400 font-medium">{label}</p>
                            <p className="text-[10px] text-zinc-600">{description}</p>
                        </div>
                    ))}
                </div>

                {/* Start button */}
                <Button
                    size="lg"
                    onClick={handleStart}
                    className={cn(
                        "rounded-full px-10 py-6 text-sm font-semibold tracking-wide",
                        "bg-gradient-to-r from-amber-500 to-orange-500",
                        "hover:from-amber-400 hover:to-orange-400",
                        "text-black shadow-lg shadow-amber-500/20",
                        "transition-all duration-300 hover:scale-105 hover:shadow-amber-500/30"
                    )}
                >
                    <Mic className="h-4 w-4 mr-2" />
                    Start Directing
                </Button>

                <p className="text-[10px] text-zinc-700 mt-4">
                    Microphone permission required
                </p>
            </div>
        </div>
    );
}
