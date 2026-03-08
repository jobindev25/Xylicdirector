"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Canvas } from "@/components/canvas";
import { VoiceBar } from "@/components/voice-bar";
import { Transcript } from "@/components/transcript";
import { CharacterBible } from "@/components/character-bible";
import { Onboarding } from "@/components/onboarding";
import { useLiveSession } from "@/hooks/use-live-session";
import { useMicrophone } from "@/hooks/use-microphone";
import { useScreenCapture } from "@/hooks/use-screen-capture";
import type { Character } from "@/lib/types";

export default function Home() {
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [showCharacterBible, setShowCharacterBible] = useState(false);
  const [characters, setCharacters] = useState<Character[]>([]);
  const pendingMicStart = useRef(false);

  const {
    connect,
    disconnect,
    sendAudio,
    sendFrame,
    isConnected,
    isGenerating,
    transcript,
    assets,
  } = useLiveSession();

  const { startMic, stopMic, isMicActive } = useMicrophone(
    useCallback(
      (chunk: ArrayBuffer) => {
        sendAudio(chunk);
      },
      [sendAudio]
    )
  );

  const { startCapture, stopCapture, isCapturing } = useScreenCapture(
    useCallback(
      (blob: Blob) => {
        sendFrame(blob);
      },
      [sendFrame]
    )
  );

  // Fetch characters periodically when connected
  useEffect(() => {
    if (!isConnected) return;

    const fetchCharacters = async () => {
      try {
        const res = await fetch("/api/characters");
        const data = await res.json();
        if (data.characters) {
          setCharacters(data.characters);
        }
      } catch (e) {
        console.error("Failed to fetch characters:", e);
      }
    };

    fetchCharacters();
    const interval = setInterval(fetchCharacters, 5000);
    return () => clearInterval(interval);
  }, [isConnected]);

  // Auto-start mic once connected
  useEffect(() => {
    if (isConnected && pendingMicStart.current) {
      pendingMicStart.current = false;
      startMic();
    }
  }, [isConnected, startMic]);

  const handleStart = useCallback(() => {
    setShowOnboarding(false);
    pendingMicStart.current = true;
    connect();
  }, [connect]);

  const handleMicToggle = useCallback(() => {
    if (isMicActive) {
      stopMic();
    } else {
      startMic();
    }
  }, [isMicActive, startMic, stopMic]);

  const handleScreenToggle = useCallback(() => {
    if (isCapturing) {
      stopCapture();
    } else {
      startCapture();
    }
  }, [isCapturing, startCapture, stopCapture]);

  const handleConnectionToggle = useCallback(() => {
    if (isConnected) {
      stopMic();
      stopCapture();
      disconnect();
    } else {
      connect();
    }
  }, [isConnected, connect, disconnect, stopMic, stopCapture]);

  return (
    <main className="min-h-screen bg-black relative">
      {/* Film grain overlay */}
      <div className="film-grain" />

      {/* Onboarding */}
      {showOnboarding && <Onboarding onStart={handleStart} />}

      {/* Main canvas */}
      {!showOnboarding && (
        <>
          <Canvas assets={assets} isGenerating={isGenerating} />

          {/* Transcript overlay */}
          <Transcript messages={transcript} />

          {/* Character Bible */}
          <CharacterBible
            characters={characters}
            isOpen={showCharacterBible}
            onClose={() => setShowCharacterBible(false)}
          />

          {/* Voice Bar */}
          <VoiceBar
            isMicActive={isMicActive}
            isConnected={isConnected}
            isCapturing={isCapturing}
            isGenerating={isGenerating}
            onMicToggle={handleMicToggle}
            onScreenToggle={handleScreenToggle}
            onConnectionToggle={handleConnectionToggle}
          />
        </>
      )}
    </main>
  );
}
