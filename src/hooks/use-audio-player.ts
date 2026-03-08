"use client";

import { useCallback, useRef } from "react";

export function useAudioPlayer() {
    const contextRef = useRef<AudioContext | null>(null);
    const nextStartTimeRef = useRef<number>(0);

    const getContext = useCallback(() => {
        if (!contextRef.current || contextRef.current.state === "closed") {
            contextRef.current = new AudioContext({ sampleRate: 24000 });
            nextStartTimeRef.current = 0;
        }
        return contextRef.current;
    }, []);

    const playChunk = useCallback(
        (pcmBase64: string) => {
            const ctx = getContext();
            if (ctx.state === "suspended") {
                ctx.resume();
            }

            // Decode base64 to ArrayBuffer
            const binaryString = atob(pcmBase64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }

            // Convert int16 PCM to float32
            const int16 = new Int16Array(bytes.buffer);
            const float32 = new Float32Array(int16.length);
            for (let i = 0; i < int16.length; i++) {
                float32[i] = int16[i] / 32768;
            }

            // Create audio buffer and play
            const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
            audioBuffer.getChannelData(0).set(float32);

            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);

            // Schedule playback to avoid gaps
            const now = ctx.currentTime;
            const startTime = Math.max(now, nextStartTimeRef.current);
            source.start(startTime);
            nextStartTimeRef.current = startTime + audioBuffer.duration;
        },
        [getContext]
    );

    const stop = useCallback(() => {
        contextRef.current?.close();
        contextRef.current = null;
        nextStartTimeRef.current = 0;
    }, []);

    return { playChunk, stop };
}
