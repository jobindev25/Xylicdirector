"use client";

import { useCallback, useRef, useState } from "react";

interface UseScreenCaptureReturn {
    startCapture: () => Promise<void>;
    stopCapture: () => void;
    isCapturing: boolean;
}

export function useScreenCapture(
    onFrame: (frameBlob: Blob) => void,
    fps: number = 1
): UseScreenCaptureReturn {
    const [isCapturing, setIsCapturing] = useState(false);
    const streamRef = useRef<MediaStream | null>(null);
    const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const startCapture = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
                video: { frameRate: 5 },
            });

            // Create hidden video element to play the stream
            const video = document.createElement("video");
            video.srcObject = stream;
            video.muted = true;
            await video.play();

            // Create canvas for frame extraction
            const canvas = document.createElement("canvas");
            canvas.width = 1280;
            canvas.height = 720;

            videoRef.current = video;
            canvasRef.current = canvas;
            streamRef.current = stream;

            // Capture frames at the specified FPS
            intervalRef.current = setInterval(() => {
                const ctx = canvas.getContext("2d");
                if (ctx && video.readyState >= 2) {
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    canvas.toBlob(
                        (blob) => {
                            if (blob) onFrame(blob);
                        },
                        "image/jpeg",
                        0.7
                    );
                }
            }, 1000 / fps);

            // Handle stream ending (user clicks "Stop sharing")
            stream.getVideoTracks()[0].addEventListener("ended", () => {
                stopCapture();
            });

            setIsCapturing(true);
        } catch (error) {
            console.error("[ScreenCapture] Failed to start:", error);
        }
    }, [onFrame, fps]);

    const stopCapture = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        videoRef.current?.pause();
        videoRef.current = null;
        canvasRef.current = null;
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsCapturing(false);
    }, []);

    return { startCapture, stopCapture, isCapturing };
}
