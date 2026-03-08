/**
 * Custom server for Xylic Director.
 * Wraps the Next.js standalone server and adds WebSocket support
 * for the Gemini Multimodal Live API proxy at /api/live.
 */

import { config as dotenvConfig } from "dotenv";
dotenvConfig({ path: ".env.local" });

// Prevent unhandled errors from crashing the server
process.on("uncaughtException", (err) => {
    console.error("[FATAL] Uncaught exception (server stayed alive):", err.message);
});
process.on("unhandledRejection", (reason) => {
    console.error("[FATAL] Unhandled rejection (server stayed alive):", reason);
});

import { createServer, IncomingMessage } from "http";
import { parse } from "url";
import next from "next";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { execSync } from "child_process";
import { join } from "path";
import { DIRECTOR_SYSTEM_PROMPT } from "./src/lib/system-prompt";
import { LIVE_TOOLS } from "./src/lib/tools";
import { LIVE_MODEL, IMAGE_MODEL } from "./src/lib/models";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// ── Initialize GenAI ───────────────────────────────────────
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    console.error("GEMINI_API_KEY not set. Exiting.");
    process.exit(1);
}

console.log(`[Server] API key loaded (first 8 chars): ${apiKey.substring(0, 8)}...`);
console.log(`[Server] API key length: ${apiKey.length}`);
const ai = new GoogleGenAI({ apiKey });
// Separate instance for video generation to avoid interfering with Live session
const videoAi = new GoogleGenAI({ apiKey });

// ── Resolve ffmpeg path ────────────────────────────────────
let ffmpegPath = "ffmpeg";
try {
    // Check if ffmpeg is on PATH
    execSync("ffmpeg -version", { stdio: "pipe", timeout: 5000 });
    console.log("[Server] ffmpeg found on PATH");
} catch {
    // Try common install locations (winget, chocolatey, manual)
    const candidates = [
        join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Links", "ffmpeg.exe"),
        "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe",
        "C:\\ffmpeg\\bin\\ffmpeg.exe",
    ];
    // Also search winget packages dir
    try {
        const wingetDir = join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
        if (existsSync(wingetDir)) {
            const found = execSync(
                `powershell -Command "Get-ChildItem '${wingetDir}' -Recurse -Filter ffmpeg.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName"`,
                { timeout: 10000, stdio: "pipe" }
            ).toString().trim();
            if (found) candidates.unshift(found);
        }
    } catch { /* ignore */ }

    for (const candidate of candidates) {
        if (candidate && existsSync(candidate)) {
            ffmpegPath = candidate;
            console.log(`[Server] ffmpeg found at: ${ffmpegPath}`);
            break;
        }
    }
    if (ffmpegPath === "ffmpeg") {
        console.warn("[Server] ffmpeg not found — video frame extraction will be disabled");
    }
}

// ── Types ──────────────────────────────────────────────────

interface ClientMessage {
    type: "audio" | "frame" | "connect" | "disconnect";
    data?: string; // base64
}

interface AssetPayload {
    id: string;
    type: "image" | "video";
    label: string;
    prompt: string;
    url: string;
    characterName?: string;
    createdAt: number;
}

// ── In-memory asset store (for multi-turn image editing) ───
const assetImageStore = new Map<string, { base64: string; mimeType: string }>();

// ── Function call handlers ─────────────────────────────────

async function handleFunctionCall(
    name: string,
    args: Record<string, unknown>,
    ws: WebSocket,
    liveSession?: any
): Promise<Record<string, unknown>> {
    console.log(`[Server] Function call: ${name}`, args);

    // Send generating status to client
    ws.send(
        JSON.stringify({
            type: "status",
            status: "generating",
            message: `Generating ${name}...`,
        })
    );

    switch (name) {
        case "generate_character_image":
        case "generate_scene_image": {
            const description =
                name === "generate_character_image"
                    ? (args.description as string)
                    : ((args.sceneDescription || args.scene_description || args.description || args.prompt) as string);
            const style = (args.style as string) || "cinematic";
            const characterName = args.characterName as string | undefined;
            const cameraAngle = args.cameraAngle as string | undefined;
            const aspectRatio = (args.aspectRatio || args.aspect_ratio) as string | undefined;

            // Default aspect ratios: 3:4 for characters (portrait), 16:9 for scenes
            const resolvedAspectRatio = aspectRatio || (name === "generate_character_image" ? "3:4" : "16:9");

            if (!description) {
                return { success: false, error: "No description provided for image generation" };
            }

            let fullPrompt = `Generate a high-quality image in ${resolvedAspectRatio} aspect ratio: ${description}`;
            if (style) fullPrompt += `. Style: ${style}, high quality, professional film still`;
            if (cameraAngle) fullPrompt += `. Camera: ${cameraAngle}`;

            try {
                // Retry logic for rate limits (429)
                let response;
                const maxRetries = 3;
                for (let attempt = 0; attempt <= maxRetries; attempt++) {
                    try {
                        response = await ai.models.generateContent({
                            model: IMAGE_MODEL,
                            contents: fullPrompt,
                            config: {
                                responseModalities: ["Image"],
                            },
                        });
                        break; // success
                    } catch (retryErr: any) {
                        if (retryErr.status === 429 && attempt < maxRetries) {
                            const waitSec = Math.min(5 * Math.pow(2, attempt), 60);
                            console.log(`[Server] Rate limited, retrying in ${waitSec}s (attempt ${attempt + 1}/${maxRetries})...`);
                            ws.send(JSON.stringify({
                                type: "status",
                                status: "generating",
                                message: `Rate limited, retrying in ${waitSec}s...`,
                            }));
                            await new Promise(r => setTimeout(r, waitSec * 1000));
                        } else {
                            throw retryErr;
                        }
                    }
                }

                // Extract image from generateContent response
                const parts = response?.candidates?.[0]?.content?.parts;
                const imagePart = parts?.find((p: any) => p.inlineData?.mimeType?.startsWith("image/"));

                if (!imagePart?.inlineData?.data) {
                    console.error("[Server] generateContent response:", JSON.stringify(response, null, 2));
                    return { success: false, error: "No image generated" };
                }

                const mimeType = imagePart.inlineData.mimeType || "image/png";
                const dataUri = `data:${mimeType};base64,${imagePart.inlineData.data}`;
                const label =
                    name === "generate_character_image"
                        ? `Character: ${characterName || "Unknown"}`
                        : `Scene: ${(description || "").substring(0, 50)}...`;

                const asset: AssetPayload = {
                    id: `asset-${Date.now()}`,
                    type: "image",
                    label,
                    prompt: fullPrompt,
                    url: dataUri,
                    characterName: characterName,
                    createdAt: Date.now(),
                };

                // Store image for potential editing later
                const imageBase64 = imagePart.inlineData.data;
                const storedMimeType = imagePart.inlineData.mimeType || "image/png";
                assetImageStore.set(asset.id, { base64: imageBase64, mimeType: storedMimeType });

                // Send asset to client for display
                ws.send(JSON.stringify({ type: "asset", asset }));

                // If it's a character image, also save to bible
                if (name === "generate_character_image" && characterName) {
                    try {
                        await saveCharacter(characterName, description, dataUri);
                    } catch (e) {
                        console.error("[Server] Failed to save character:", e);
                    }
                }

                console.log(`[Server] Image generated: ${asset.id} (${label})`);

                // Feed generated image back into Live session so Director can see it
                if (liveSession) {
                    try {
                        liveSession.sendClientContent({
                            turns: [{
                                role: "user",
                                parts: [
                                    { text: `[System: Here is the generated image for ${label}]` },
                                    { inlineData: { mimeType: storedMimeType, data: imageBase64 } }
                                ],
                            }],
                            turnComplete: false,
                        });
                        console.log(`[Server] Fed generated image back into Live session`);
                    } catch (feedErr) {
                        console.error(`[Server] Failed to feed image to Live session:`, feedErr);
                    }
                }

                return {
                    success: true,
                    assetId: asset.id,
                    label,
                    message: `Image generated successfully for ${label}. The image has been displayed to the user. If they want to edit it, use assetId: ${asset.id}`,
                };
            } catch (error) {
                console.error("[Server] Image gen error:", error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : "Generation failed",
                };
            }
        }

        case "edit_image": {
            console.log("[Server] edit_image raw args:", JSON.stringify(args, null, 2));

            // Flexibly extract assetId from any variation
            const assetId = (args.assetId || args.asset_id || args.assetid || args.imageId || args.image_id || args.id) as string;
            // Flexibly extract editPrompt from any variation
            const editPrompt = (args.editPrompt || args.edit_prompt || args.editprompt || args.prompt || args.description || args.text || args.instructions) as string;
            const editAspectRatio = (args.aspectRatio || args.aspect_ratio) as string | undefined;

            console.log("[Server] Parsed edit_image args:", { assetId, editPrompt, editAspectRatio });

            if (!editPrompt) {
                return { success: false, error: "editPrompt is required. Provide a description of what to change." };
            }

            // If no assetId, use the most recently stored image
            let targetAssetId = assetId;
            if (!targetAssetId) {
                const keys = Array.from(assetImageStore.keys());
                targetAssetId = keys[keys.length - 1]; // last generated image
                console.log(`[Server] No assetId provided, using most recent: ${targetAssetId}`);
            }

            if (!targetAssetId) {
                return { success: false, error: "No images available to edit. Generate an image first." };
            }

            const storedImage = assetImageStore.get(targetAssetId);
            if (!storedImage) {
                return {
                    success: false,
                    error: `Image not found for asset ${targetAssetId}. Available assets: ${Array.from(assetImageStore.keys()).join(", ")}`,
                };
            }

            try {
                const editText = editAspectRatio
                    ? `${editPrompt}. Generate in ${editAspectRatio} aspect ratio.`
                    : editPrompt;
                const editContents = [
                    { text: editText },
                    {
                        inlineData: {
                            mimeType: storedImage.mimeType,
                            data: storedImage.base64,
                        },
                    },
                ];

                const editResponse = await ai.models.generateContent({
                    model: IMAGE_MODEL,
                    contents: editContents,
                    config: {
                        responseModalities: [Modality.IMAGE],
                    },
                });

                const editParts = editResponse?.candidates?.[0]?.content?.parts;
                const editImagePart = editParts?.find((p: any) => p.inlineData?.mimeType?.startsWith("image/"));

                if (!editImagePart?.inlineData?.data) {
                    console.error("[Server] edit_image response:", JSON.stringify(editResponse, null, 2));
                    return { success: false, error: "Image editing failed — no image in response" };
                }

                const editMimeType = editImagePart.inlineData.mimeType || "image/png";
                const editDataUri = `data:${editMimeType};base64,${editImagePart.inlineData.data}`;

                const editAsset: AssetPayload = {
                    id: `asset-${Date.now()}`,
                    type: "image",
                    label: `Edited: ${editPrompt.substring(0, 40)}...`,
                    prompt: editPrompt,
                    url: editDataUri,
                    createdAt: Date.now(),
                };

                // Store the edited image for further edits
                assetImageStore.set(editAsset.id, { base64: editImagePart.inlineData.data, mimeType: editMimeType });

                // Feed edited image back into Live session so Director can see it
                if (liveSession) {
                    try {
                        liveSession.sendClientContent({
                            turns: [{
                                role: "user",
                                parts: [
                                    { text: `[System: Here is the edited image — ${editPrompt.substring(0, 60)}]` },
                                    { inlineData: { mimeType: editMimeType, data: editImagePart.inlineData.data } }
                                ],
                            }],
                            turnComplete: false,
                        });
                        console.log(`[Server] Fed edited image back into Live session`);
                    } catch (feedErr) {
                        console.error(`[Server] Failed to feed edited image to Live session:`, feedErr);
                    }
                }

                // Send to client
                ws.send(JSON.stringify({ type: "asset", asset: editAsset }));

                return {
                    success: true,
                    label: editAsset.label,
                    newAssetId: editAsset.id,
                    message: `Image edited successfully. The updated image has been displayed to the user.`,
                };
            } catch (error) {
                console.error("[Server] Image edit error:", error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : "Edit failed",
                };
            }
        }

        case "shoot_scene": {
            const prompt = (args.prompt || args.description) as string;

            try {
                console.log(`[Server] Generating video directly: "${prompt.substring(0, 80)}..."`);

                const operation = await videoAi.models.generateVideos({
                    model: "veo-3.1-generate-preview",
                    prompt,
                });

                const operationName = operation.name;

                if (operationName) {
                    // Start polling for completion
                    pollVideoOperation(operation, prompt, ws, liveSession);
                    return {
                        success: true,
                        status: "processing",
                        operationId: operationName,
                        message:
                            "Video generation started. It will appear on the canvas when ready.",
                    };
                }

                return { success: false, error: "Failed to start video generation — no operation ID returned" };
            } catch (error) {
                console.error("[Server] Video gen error:", error);
                return {
                    success: false,
                    error: error instanceof Error ? error.message : "Generation failed",
                };
            }
        }

        case "add_to_character_bible": {
            const name_ = args.name as string;
            const description = args.description as string;
            const traits = args.traits as string | undefined;

            try {
                await saveCharacter(name_, traits ? `${description}. Traits: ${traits}` : description, "");
                return {
                    success: true,
                    message: `${name_} saved to character bible.`,
                };
            } catch (error) {
                return {
                    success: false,
                    error: "Failed to save character",
                };
            }
        }

        default:
            return { error: `Unknown function: ${name}` };
    }
}

async function saveCharacter(
    name: string,
    description: string,
    referenceImageUrl: string
) {
    await fetch(`http://localhost:${port}/api/characters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, referenceImageUrl }),
    });
}

async function pollVideoOperation(
    initialOperation: any,
    prompt: string,
    ws: WebSocket,
    liveSession?: any
) {
    const maxAttempts = 60;
    let attempts = 0;
    let operation = initialOperation;

    const poll = async () => {
        attempts++;
        if (attempts > maxAttempts || ws.readyState !== WebSocket.OPEN) return;

        try {
            operation = await videoAi.operations.getVideosOperation({
                operation,
            });

            if (operation.done) {
                const video = operation.response?.generatedVideos?.[0];

                if (video?.video?.uri) {
                    // Download the video file so the browser can play it
                    const videoId = `video-${Date.now()}`;
                    const videoDir = join(process.cwd(), "public", "videos");
                    if (!existsSync(videoDir)) mkdirSync(videoDir, { recursive: true });
                    const videoPath = join(videoDir, `${videoId}.mp4`);

                    try {
                        console.log(`[Server] Downloading video from: ${video.video.uri}`);
                        // Fetch the video using the API key
                        const videoUrl = `${video.video.uri}&key=${apiKey}`;
                        const videoResponse = await fetch(videoUrl);
                        if (videoResponse.ok) {
                            const buffer = Buffer.from(await videoResponse.arrayBuffer());
                            writeFileSync(videoPath, buffer);
                            console.log(`[Server] Video saved: ${videoPath} (${buffer.length} bytes)`);
                        } else {
                            console.error(`[Server] Video download failed: ${videoResponse.status}`);
                        }
                    } catch (dlErr) {
                        console.error("[Server] Video download error:", dlErr);
                    }

                    const localUrl = `/videos/${videoId}.mp4`;
                    const asset: AssetPayload = {
                        id: `asset-${Date.now()}`,
                        type: "video",
                        label: `Scene: ${prompt.substring(0, 50)}...`,
                        prompt,
                        url: localUrl,
                        createdAt: Date.now(),
                    };

                    ws.send(JSON.stringify({ type: "asset", asset }));
                    ws.send(
                        JSON.stringify({
                            type: "transcript",
                            role: "director",
                            text: "Scene is ready! Take a look at the canvas.",
                        })
                    );
                    console.log(`[Server] Video ready and served at: ${localUrl}`);

                    // Feed video frames back into Live session so Director can see the result
                    if (liveSession) {
                        try {
                            const framesDir = join(process.cwd(), "public", "videos", `${videoId}-frames`);
                            mkdirSync(framesDir, { recursive: true });
                            try {
                                // Get video duration first for time-based frame extraction
                                let videoDuration = 10; // fallback duration
                                try {
                                    const durationOutput = execSync(
                                        `"${ffmpegPath}" -i "${videoPath}" -f null - 2>&1 | findstr "Duration"`,
                                        { timeout: 10000, stdio: 'pipe', encoding: 'utf8' }
                                    ).toString();
                                    const durationMatch = durationOutput.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
                                    if (durationMatch) {
                                        const [, hours, minutes, seconds] = durationMatch;
                                        videoDuration = parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseFloat(seconds);
                                        console.log(`[Server] Video duration: ${videoDuration}s`);
                                    }
                                } catch (durationErr) {
                                    console.warn(`[Server] Failed to get video duration, using fallback: ${videoDuration}s`);
                                }

                                // Extract 4 time-based frames: first, 33%, 66%, last
                                const timestamps = [
                                    0,                                    // First frame
                                    Math.max(0.1, videoDuration * 0.33), // 33% through
                                    Math.max(0.2, videoDuration * 0.66), // 66% through  
                                    Math.max(0.3, videoDuration - 0.1)   // Last frame (0.1s before end)
                                ];

                                // Extract each frame at specific timestamps
                                for (let i = 0; i < timestamps.length; i++) {
                                    const frameNum = String(i + 1).padStart(2, '0');
                                    const timestamp = timestamps[i];
                                    const framePath = join(framesDir, `frame_${frameNum}.jpg`);
                                    
                                    try {
                                        execSync(
                                            `"${ffmpegPath}" -i "${videoPath}" -vf "scale=512:-1" -frames:v 1 -ss ${timestamp} "${framePath}" -y`,
                                            { timeout: 10000, stdio: 'pipe' }
                                        );
                                        console.log(`[Server] Extracted frame ${frameNum} at ${timestamp.toFixed(1)}s`);
                                    } catch (frameErr) {
                                        console.warn(`[Server] Failed to extract frame ${frameNum} at ${timestamp.toFixed(1)}s:`, (frameErr as Error).message);
                                    }
                                }

                                // Send each frame to the Live session
                                const frameFiles = ['frame_01.jpg', 'frame_02.jpg', 'frame_03.jpg', 'frame_04.jpg'];
                                let framesSent = 0;
                                for (const frameFile of frameFiles) {
                                    const framePath = join(framesDir, frameFile);
                                    if (existsSync(framePath)) {
                                        const frameData = readFileSync(framePath).toString('base64');
                                        liveSession.sendRealtimeInput({
                                            video: {
                                                data: frameData,
                                                mimeType: "image/jpeg",
                                            },
                                        });
                                        framesSent++;
                                    }
                                }

                                // Send a text summary
                                liveSession.sendClientContent({
                                    turns: [{
                                        role: "user",
                                        parts: [{
                                            text: `[System: Video generated and ready. ${framesSent} key frames have been sent for your review. The video is now playing for the user.]`,
                                        }],
                                    }],
                                    turnComplete: false,
                                });
                                console.log(`[Server] Fed ${framesSent} video frames back into Live session`);
                            } catch (ffmpegErr: any) {
                                // ffmpeg not available or failed — fallback to text-only
                                console.warn(`[Server] ffmpeg frame extraction failed (falling back to text-only):`, ffmpegErr.message);
                                liveSession.sendClientContent({
                                    turns: [{
                                        role: "user",
                                        parts: [{
                                            text: `[System: Video generated and is now playing for the user. Frame extraction unavailable — describe based on the original prompt: "${prompt.substring(0, 100)}"]`,
                                        }],
                                    }],
                                    turnComplete: false,
                                });
                            }
                        } catch (feedErr) {
                            console.error(`[Server] Failed to feed video to Live session:`, feedErr);
                        }
                    }
                } else {
                    console.error("[Server] Video done but no URI");
                    ws.send(
                        JSON.stringify({
                            type: "error",
                            message: "Video completed but no output was produced.",
                        })
                    );
                }
            } else {
                console.log(`[Server] Video poll #${attempts}: still processing...`);
                setTimeout(poll, 5000);
            }
        } catch (error) {
            console.error("[Server] Video poll error:", error);
            if (attempts < maxAttempts) {
                setTimeout(poll, 10000);
            }
        }
    };

    setTimeout(poll, 10000);
}

// ── WebSocket handler ──────────────────────────────────────

async function handleWebSocket(ws: WebSocket) {
    console.log("[Server] New WebSocket client connected");

    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let sessionHandle: string | null = null; // For session resumption
    let isReconnecting = false;

    // Safe send wrapper — only sends if client WS is still open
    const safeSend = (data: string) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(data);
        }
    };

    // Extracted into a function for session resumption / auto-reconnect
    async function connectLiveSession() {
        liveSession = await ai.live.connect({
            model: LIVE_MODEL,
            config: {
                systemInstruction: DIRECTOR_SYSTEM_PROMPT,
                tools: [{
                    functionDeclarations: LIVE_TOOLS.map((tool) => ({
                        name: tool.name,
                        description: tool.description,
                        parameters: tool.parameters,
                    })) as any,
                }],
                responseModalities: [Modality.AUDIO],
                // Enable context window compression for unlimited session length
                contextWindowCompression: {
                    slidingWindow: {},
                },
                // Enable session resumption for auto-reconnect on server resets
                sessionResumption: {
                    handle: sessionHandle ?? undefined,
                },
            },
            callbacks: {
                onopen: () => {
                    console.log("[Live] Session opened — waiting before initial greeting");
                    safeSend(
                        JSON.stringify({
                            type: "status",
                            status: "connected",
                            message: "Director is ready",
                        })
                    );

                    // Delay the initial message — the Live session needs
                    // a moment to stabilize before accepting client content
                    setTimeout(() => {
                        if (liveSession) {
                            console.log("[Live] Sending initial greeting now");
                            liveSession.sendClientContent({
                                turns: [{
                                    role: "user",
                                    parts: [{ text: "Hello Director, I'm ready to start. Please greet me briefly and ask what kind of film I want to make today." }],
                                }],
                                turnComplete: true,
                            });
                        }
                    }, 2000);
                },
                onmessage: async (message) => {
                    try {
                        // Handle server content (audio + text responses)
                        if (message.serverContent) {
                            const parts = message.serverContent.modelTurn?.parts;
                            if (parts) {
                                for (const part of parts) {
                                    if (part.text) {
                                        ws.send(
                                            JSON.stringify({
                                                type: "transcript",
                                                role: "director",
                                                text: part.text,
                                            })
                                        );
                                    }
                                    if (part.inlineData) {
                                        ws.send(
                                            JSON.stringify({
                                                type: "audio",
                                                data: part.inlineData.data,
                                            })
                                        );
                                    }
                                }
                            }
                        }

                        // Handle tool calls from the AI
                        if (message.toolCall) {
                            const calls = message.toolCall.functionCalls;
                            if (calls) {
                                const responses = [];
                                for (const call of calls) {
                                    const result = await handleFunctionCall(
                                        call.name!,
                                        (call.args as Record<string, unknown>) || {},
                                        ws,
                                        liveSession
                                    );
                                    responses.push({
                                        id: call.id,
                                        name: call.name,
                                        response: result,
                                    });
                                }

                                // Send function responses back to Gemini
                                if (liveSession) {
                                    liveSession.sendToolResponse({
                                        functionResponses: responses,
                                    });
                                }
                            }
                        }

                        // Handle session resumption updates
                        if ((message as any).sessionResumptionUpdate) {
                            const update = (message as any).sessionResumptionUpdate;
                            if (update.resumable && update.newHandle) {
                                sessionHandle = update.newHandle;
                                console.log(`[Live] Session resumption handle updated`);
                            }
                        }

                        // Handle GoAway message — server is about to disconnect
                        if ((message as any).goAway) {
                            const timeLeft = (message as any).goAway.timeLeft;
                            console.log(`[Live] GoAway received — time left: ${timeLeft}`);
                            safeSend(
                                JSON.stringify({
                                    type: "status",
                                    status: "warning",
                                    message: `Session will reset shortly. Don't worry — your conversation will resume automatically.`,
                                })
                            );
                        }
                    } catch (e) {
                        console.error("[Live] Message handling error:", e);
                    }
                },
                onerror: (error) => {
                    console.error("[Live] Session error:", error);
                    safeSend(
                        JSON.stringify({
                            type: "error",
                            message: "Director encountered an error. Try reconnecting.",
                        })
                    );
                },
                onclose: (event) => {
                    const code = (event as CloseEvent)?.code;
                    const reason = (event as CloseEvent)?.reason;
                    console.log(`[Live] Session closed. Code: ${code} Reason: ${reason}`);
                    liveSession = null;

                    // Auto-reconnect using session resumption if we have a handle
                    if (sessionHandle && !isReconnecting && ws.readyState === WebSocket.OPEN) {
                        isReconnecting = true;
                        console.log(`[Live] Auto-reconnecting with session handle...`);
                        safeSend(
                            JSON.stringify({
                                type: "status",
                                status: "reconnecting",
                                message: "Reconnecting to Director...",
                            })
                        );
                        // Reconnect after a short delay
                        setTimeout(async () => {
                            try {
                                await connectLiveSession();
                                isReconnecting = false;
                                console.log(`[Live] Session resumed successfully`);
                            } catch (err) {
                                isReconnecting = false;
                                console.error(`[Live] Reconnection failed:`, err);
                                safeSend(
                                    JSON.stringify({
                                        type: "status",
                                        status: "disconnected",
                                        message: "Director session ended. Please reconnect.",
                                    })
                                );
                            }
                        }, 2000);
                    } else {
                        safeSend(
                            JSON.stringify({
                                type: "status",
                                status: "disconnected",
                                message: "Director session ended",
                            })
                        );
                    }
                },
            },
        });
    }

    try {
        await connectLiveSession();
    } catch (error) {
        console.error("[Server] Failed to connect to Live API:", error);
        console.error("[Server] Error stack:", (error as Error)?.stack);
        console.error("[Server] Error stringified:", JSON.stringify(error, Object.getOwnPropertyNames(error as object), 2));
        ws.send(
            JSON.stringify({
                type: "error",
                message: "Failed to connect to the Director. Check your API key.",
            })
        );
        ws.close();
        return;
    }

    // Handle messages from the browser client
    ws.on("message", async (raw) => {
        try {
            const msg: ClientMessage = JSON.parse(raw.toString());

            switch (msg.type) {
                case "audio":
                    // Forward audio to Gemini Live API
                    if (liveSession && msg.data) {
                        liveSession.sendRealtimeInput({
                            audio: {
                                data: msg.data,
                                mimeType: "audio/pcm;rate=16000",
                            },
                        });
                    }
                    break;

                case "frame":
                    // Forward screen capture frame to Gemini Live API
                    if (liveSession && msg.data) {
                        liveSession.sendRealtimeInput({
                            video: {
                                data: msg.data,
                                mimeType: "image/jpeg",
                            },
                        });
                    }
                    break;

                case "disconnect":
                    liveSession?.close();
                    break;
            }
        } catch (error) {
            console.error("[Server] Error processing client message:", error);
        }
    });

    ws.on("close", () => {
        console.log("[Server] Client disconnected");
        liveSession?.close();
    });

    ws.on("error", (error) => {
        console.error("[Server] WebSocket error:", error);
        liveSession?.close();
    });
}

// ── Start server ───────────────────────────────────────────

app.prepare().then(() => {
    const server = createServer(async (req, res) => {
        try {
            const parsedUrl = parse(req.url!, true);
            await handle(req, res, parsedUrl);
        } catch (err) {
            console.error("Error handling request:", err);
            res.statusCode = 500;
            res.end("Internal Server Error");
        }
    });

    // Attach WebSocket server at /api/live
    const wss = new WebSocketServer({ noServer: true });

    server.on("upgrade", (req: IncomingMessage, socket, head) => {
        const { pathname } = parse(req.url!, true);

        if (pathname === "/api/live") {
            wss.handleUpgrade(req, socket, head, (ws) => {
                wss.emit("connection", ws, req);
            });
        }
        // Let Next.js handle its own HMR WebSocket upgrades
        // (don't destroy the socket for non-/api/live paths)
    });

    wss.on("connection", handleWebSocket);

    server.listen(port, () => {
        console.log(`
  ╔════════════════════════════════════════════╗
  ║         🎬 Xylic Director                 ║
  ║         Voice-First AI Filmmaking         ║
  ║                                           ║
  ║   → http://localhost:${port}                 ║
  ║   → WebSocket: ws://localhost:${port}/api/live║
  ╚════════════════════════════════════════════╝
    `);
    });
});
