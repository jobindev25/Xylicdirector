"use client";

import { cn } from "@/lib/utils";
import { AssetCard } from "./asset-card";
import type { Asset } from "@/lib/types";
import { Clapperboard, Sparkles } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogTitle,
} from "@/components/ui/dialog";
import { useState } from "react";

interface CanvasProps {
    assets: Asset[];
    isGenerating: boolean;
}

export function Canvas({ assets, isGenerating }: CanvasProps) {
    const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

    return (
        <>
            <div className="min-h-screen pb-32 pt-20 px-6 md:px-12">
                {/* Header */}
                <div className="max-w-7xl mx-auto mb-8">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex items-center justify-center border border-amber-500/10">
                            <Clapperboard className="h-5 w-5 text-amber-400" />
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-white tracking-tight">
                                Xylic Director
                            </h1>
                            <p className="text-[11px] text-zinc-600 uppercase tracking-[0.2em]">
                                Voice-First AI Filmmaking
                            </p>
                        </div>
                    </div>
                </div>

                {/* Asset Grid */}
                <div className="max-w-7xl mx-auto">
                    {assets.length === 0 && !isGenerating ? (
                        <EmptyState />
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {assets.map((asset) => (
                                <AssetCard
                                    key={asset.id}
                                    asset={asset}
                                    onClick={() => setSelectedAsset(asset)}
                                />
                            ))}

                            {/* Generating placeholder */}
                            {isGenerating && <GeneratingCard />}
                        </div>
                    )}
                </div>
            </div>

            {/* Lightbox */}
            <Dialog
                open={!!selectedAsset}
                onOpenChange={() => setSelectedAsset(null)}
            >
                <DialogContent className="max-w-4xl bg-black/95 border-white/10 p-2">
                    <DialogTitle className="sr-only">
                        {selectedAsset?.label || "Asset Preview"}
                    </DialogTitle>
                    {selectedAsset && (
                        <div>
                            {selectedAsset.type === "video" ? (
                                <video
                                    src={selectedAsset.url}
                                    controls
                                    autoPlay
                                    className="w-full rounded-lg"
                                />
                            ) : (
                                <img
                                    src={selectedAsset.url}
                                    alt={selectedAsset.label}
                                    className="w-full rounded-lg"
                                />
                            )}
                            <div className="p-4">
                                <p className="text-sm text-white font-medium">
                                    {selectedAsset.label}
                                </p>
                                <p className="text-xs text-zinc-500 mt-1">
                                    {selectedAsset.prompt}
                                </p>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
            <div className="relative mb-6">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-violet-500/10 rounded-full blur-3xl scale-150" />
                <div className="relative h-20 w-20 rounded-2xl bg-zinc-900/50 border border-white/5 flex items-center justify-center">
                    <Sparkles className="h-8 w-8 text-zinc-700" />
                </div>
            </div>
            <h2 className="text-xl font-semibold text-zinc-400 mb-2">
                Your set is empty
            </h2>
            <p className="text-sm text-zinc-600 max-w-md leading-relaxed">
                Connect to the Director and start talking. Describe your characters,
                envision your scenes — the Director will bring them to life.
            </p>
            <div className="flex items-center gap-2 mt-6 text-xs text-zinc-700">
                <div className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
                Click the connection icon below to begin
                <div className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
            </div>
        </div>
    );
}

function GeneratingCard() {
    return (
        <div
            className={cn(
                "rounded-xl overflow-hidden border border-amber-500/20",
                "bg-zinc-900/50 animate-pulse"
            )}
        >
            <div className="aspect-video bg-gradient-to-br from-amber-500/5 to-violet-500/5 flex items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                    <div className="relative">
                        <div className="h-10 w-10 rounded-full border-2 border-amber-500/30 border-t-amber-400 animate-spin" />
                    </div>
                    <span className="text-xs text-amber-400/60 font-medium tracking-wider uppercase">
                        Generating...
                    </span>
                </div>
            </div>
            <div className="p-3">
                <div className="h-3 w-2/3 rounded bg-zinc-800" />
            </div>
        </div>
    );
}
