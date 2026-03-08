"use client";

import { useCallback, useRef, useState } from "react";
import type { Asset, WsServerMessage, TranscriptMessage } from "@/lib/types";
import { useAudioPlayer } from "./use-audio-player";

interface UseLiveSessionReturn {
    connect: () => void;
    disconnect: () => void;
    sendAudio: (chunk: ArrayBuffer) => void;
    sendFrame: (blob: Blob) => void;
    isConnected: boolean;
    isGenerating: boolean;
    transcript: TranscriptMessage[];
    assets: Asset[];
}

export function useLiveSession(): UseLiveSessionReturn {
    const [isConnected, setIsConnected] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const wsRef = useRef<WebSocket | null>(null);
    const { playChunk, stop: stopAudio } = useAudioPlayer();

    const addTranscript = useCallback((role: "user" | "director", text: string) => {
        setTranscript((prev) => [
            ...prev,
            { role, text, timestamp: Date.now() },
        ]);
    }, []);

    const connect = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;

        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);

        ws.onopen = () => {
            setIsConnected(true);
            console.log("[LiveSession] Connected");
        };

        ws.onmessage = (event) => {
            try {
                const message: WsServerMessage = JSON.parse(event.data);

                switch (message.type) {
                    case "transcript":
                        addTranscript("director", message.text);
                        break;

                    case "audio":
                        playChunk(message.data);
                        break;

                    case "asset":
                        setAssets((prev) => [...prev, message.asset]);
                        setIsGenerating(false);
                        break;

                    case "status":
                        if (message.status === "generating") {
                            setIsGenerating(true);
                        } else if (message.status === "connected") {
                            setIsConnected(true);
                        }
                        break;

                    case "error":
                        console.error("[LiveSession] Error:", message.message);
                        setIsGenerating(false);
                        break;
                }
            } catch (e) {
                console.error("[LiveSession] Failed to parse message:", e);
            }
        };

        ws.onclose = () => {
            setIsConnected(false);
            console.log("[LiveSession] Disconnected");
        };

        ws.onerror = (error) => {
            console.error("[LiveSession] WebSocket error:", error);
        };

        wsRef.current = ws;
    }, [addTranscript, playChunk]);

    const disconnect = useCallback(() => {
        wsRef.current?.close();
        wsRef.current = null;
        stopAudio();
        setIsConnected(false);
        setIsGenerating(false);
    }, [stopAudio]);

    const sendAudio = useCallback((chunk: ArrayBuffer) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;

        // Convert ArrayBuffer to base64
        const bytes = new Uint8Array(chunk);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        wsRef.current.send(JSON.stringify({ type: "audio", data: base64 }));
    }, []);

    const sendFrame = useCallback(async (blob: Blob) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;

        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binary);

        wsRef.current.send(JSON.stringify({ type: "frame", data: base64 }));
    }, []);

    return {
        connect,
        disconnect,
        sendAudio,
        sendFrame,
        isConnected,
        isGenerating,
        transcript,
        assets,
    };
}
