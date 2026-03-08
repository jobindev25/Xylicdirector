"use client";

import { useCallback, useRef, useState } from "react";

interface UseMicrophoneReturn {
    startMic: () => Promise<void>;
    stopMic: () => void;
    isMicActive: boolean;
}

export function useMicrophone(
    onAudioData: (chunk: ArrayBuffer) => void
): UseMicrophoneReturn {
    const [isMicActive, setIsMicActive] = useState(false);
    const streamRef = useRef<MediaStream | null>(null);
    const contextRef = useRef<AudioContext | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);

    const startMic = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                },
            });

            const audioContext = new AudioContext({ sampleRate: 16000 });
            const source = audioContext.createMediaStreamSource(stream);

            // Use ScriptProcessorNode for PCM extraction
            // (AudioWorklet would be better for production but adds complexity)
            const processor = audioContext.createScriptProcessor(4096, 1, 1);

            processor.onaudioprocess = (event) => {
                const inputData = event.inputBuffer.getChannelData(0);
                // Convert float32 to int16 PCM
                const pcmData = new Int16Array(inputData.length);
                for (let i = 0; i < inputData.length; i++) {
                    const s = Math.max(-1, Math.min(1, inputData[i]));
                    pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
                }
                onAudioData(pcmData.buffer);
            };

            source.connect(processor);
            processor.connect(audioContext.destination);

            streamRef.current = stream;
            contextRef.current = audioContext;
            processorRef.current = processor;
            setIsMicActive(true);
        } catch (error) {
            console.error("[Microphone] Failed to start:", error);
        }
    }, [onAudioData]);

    const stopMic = useCallback(() => {
        processorRef.current?.disconnect();
        contextRef.current?.close();
        streamRef.current?.getTracks().forEach((t) => t.stop());
        processorRef.current = null;
        contextRef.current = null;
        streamRef.current = null;
        setIsMicActive(false);
    }, []);

    return { startMic, stopMic, isMicActive };
}
