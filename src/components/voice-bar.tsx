"use client";

import { cn } from "@/lib/utils";
import { Mic, MicOff, Monitor, MonitorOff, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";

interface VoiceBarProps {
    isMicActive: boolean;
    isConnected: boolean;
    isCapturing: boolean;
    isGenerating: boolean;
    onMicToggle: () => void;
    onScreenToggle: () => void;
    onConnectionToggle: () => void;
}

export function VoiceBar({
    isMicActive,
    isConnected,
    isCapturing,
    isGenerating,
    onMicToggle,
    onScreenToggle,
    onConnectionToggle,
}: VoiceBarProps) {
    return (
        <div className="fixed bottom-0 left-0 right-0 z-50">
            <div className="mx-auto max-w-2xl px-4 pb-6">
                <div
                    className={cn(
                        "flex items-center justify-center gap-3 rounded-2xl border px-6 py-3",
                        "bg-black/80 backdrop-blur-xl border-white/10",
                        "shadow-[0_0_30px_rgba(0,0,0,0.5)]",
                        "transition-all duration-300",
                        isGenerating && "border-amber-500/50 shadow-[0_0_30px_rgba(245,158,11,0.2)]"
                    )}
                >
                    {/* Connection toggle */}
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className={cn(
                                    "rounded-full h-10 w-10 transition-all",
                                    isConnected
                                        ? "text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                                        : "text-zinc-500 hover:text-white hover:bg-white/10"
                                )}
                                onClick={onConnectionToggle}
                            >
                                {isConnected ? (
                                    <Wifi className="h-5 w-5" />
                                ) : (
                                    <WifiOff className="h-5 w-5" />
                                )}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {isConnected ? "Disconnect from Director" : "Connect to Director"}
                        </TooltipContent>
                    </Tooltip>

                    {/* Waveform / status indicator */}
                    <div className="flex items-center gap-1 px-4">
                        {isGenerating ? (
                            <div className="flex items-center gap-2">
                                <div className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                                <span className="text-xs text-amber-400 font-medium tracking-wide">
                                    GENERATING
                                </span>
                            </div>
                        ) : isMicActive && isConnected ? (
                            <div className="flex items-center gap-[3px]">
                                {Array.from({ length: 12 }).map((_, i) => (
                                    <div
                                        key={i}
                                        className="w-[3px] rounded-full bg-emerald-400 animate-pulse"
                                        style={{
                                            height: `${8 + Math.random() * 16}px`,
                                            animationDelay: `${i * 0.08}s`,
                                            animationDuration: `${0.4 + Math.random() * 0.3}s`,
                                        }}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <div
                                    className={cn(
                                        "h-2 w-2 rounded-full",
                                        isConnected ? "bg-emerald-400" : "bg-zinc-600"
                                    )}
                                />
                                <span className="text-xs text-zinc-500 font-medium tracking-wide">
                                    {isConnected ? "LISTENING" : "OFFLINE"}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Mic toggle */}
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                disabled={!isConnected}
                                className={cn(
                                    "rounded-full h-12 w-12 transition-all",
                                    isMicActive
                                        ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 ring-2 ring-emerald-500/30"
                                        : "text-zinc-500 hover:text-white hover:bg-white/10"
                                )}
                                onClick={onMicToggle}
                            >
                                {isMicActive ? (
                                    <Mic className="h-5 w-5" />
                                ) : (
                                    <MicOff className="h-5 w-5" />
                                )}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {isMicActive ? "Mute microphone" : "Unmute microphone"}
                        </TooltipContent>
                    </Tooltip>

                    {/* Screen share toggle */}
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                disabled={!isConnected}
                                className={cn(
                                    "rounded-full h-10 w-10 transition-all",
                                    isCapturing
                                        ? "text-blue-400 hover:text-blue-300 hover:bg-blue-500/10"
                                        : "text-zinc-500 hover:text-white hover:bg-white/10"
                                )}
                                onClick={onScreenToggle}
                            >
                                {isCapturing ? (
                                    <Monitor className="h-5 w-5" />
                                ) : (
                                    <MonitorOff className="h-5 w-5" />
                                )}
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            {isCapturing ? "Stop screen sharing" : "Share your screen"}
                        </TooltipContent>
                    </Tooltip>
                </div>
            </div>
        </div>
    );
}
