"use client";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { Asset } from "@/lib/types";
import { ImageIcon, Film, User } from "lucide-react";

interface AssetCardProps {
    asset: Asset;
    onClick?: () => void;
}

export function AssetCard({ asset, onClick }: AssetCardProps) {
    const isVideo = asset.type === "video";

    return (
        <div
            className={cn(
                "group relative rounded-xl overflow-hidden cursor-pointer",
                "bg-zinc-900/50 border border-white/5",
                "hover:border-white/20 hover:shadow-lg hover:shadow-white/5",
                "transition-all duration-300 hover:scale-[1.02]",
                "animate-in fade-in slide-in-from-bottom-4 duration-500"
            )}
            onClick={onClick}
        >
            {/* Thumbnail */}
            <div className="aspect-video relative overflow-hidden bg-zinc-800">
                {isVideo ? (
                    <video
                        src={asset.url}
                        className="w-full h-full object-cover"
                        muted
                        loop
                        onMouseEnter={(e) => (e.target as HTMLVideoElement).play()}
                        onMouseLeave={(e) => {
                            const vid = e.target as HTMLVideoElement;
                            vid.pause();
                            vid.currentTime = 0;
                        }}
                    />
                ) : (
                    <img
                        src={asset.url}
                        alt={asset.label}
                        className="w-full h-full object-cover"
                    />
                )}

                {/* Hover overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                {/* Type badge */}
                <Badge
                    variant="secondary"
                    className={cn(
                        "absolute top-2 right-2 text-[10px] font-bold uppercase tracking-wider",
                        "bg-black/60 backdrop-blur-md border-0",
                        isVideo ? "text-violet-400" : asset.characterName ? "text-amber-400" : "text-blue-400"
                    )}
                >
                    {isVideo ? (
                        <Film className="h-3 w-3 mr-1" />
                    ) : asset.characterName ? (
                        <User className="h-3 w-3 mr-1" />
                    ) : (
                        <ImageIcon className="h-3 w-3 mr-1" />
                    )}
                    {isVideo ? "Video" : asset.characterName ? "Character" : "Scene"}
                </Badge>
            </div>

            {/* Label */}
            <div className="p-3">
                <p className="text-xs text-zinc-400 font-medium truncate">
                    {asset.label}
                </p>
                {asset.characterName && (
                    <p className="text-[10px] text-amber-400/60 mt-0.5 uppercase tracking-wider">
                        {asset.characterName}
                    </p>
                )}
            </div>
        </div>
    );
}
