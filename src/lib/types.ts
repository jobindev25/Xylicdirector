// ── Asset Types ────────────────────────────────────────────

export type AssetType = "image" | "video";

export interface Asset {
    id: string;
    type: AssetType;
    label: string;
    prompt: string;
    url: string; // base64 data URI or blob URL
    thumbnailUrl?: string;
    createdAt: number;
    characterName?: string;
}

// ── Character Bible ────────────────────────────────────────

export interface Character {
    id: string;
    name: string;
    description: string;
    referenceImageUrl: string;
    createdAt: number;
}

// ── Generation Jobs ────────────────────────────────────────

export type JobStatus = "pending" | "processing" | "succeeded" | "failed";

export interface GenerationJob {
    id: string;
    type: AssetType;
    prompt: string;
    status: JobStatus;
    operationId?: string; // for Veo long-running ops
    result?: string; // URL or base64
    error?: string;
    createdAt: number;
}

// ── Live API Messages ──────────────────────────────────────

export type LiveMessageType =
    | "audio"
    | "transcript"
    | "asset_generated"
    | "function_call"
    | "status"
    | "error";

export interface LiveMessage {
    type: LiveMessageType;
    data: unknown;
    timestamp: number;
}

export interface TranscriptMessage {
    role: "user" | "director";
    text: string;
    timestamp: number;
}

// ── WebSocket Client Messages ──────────────────────────────

export interface WsAudioMessage {
    type: "audio";
    data: string; // base64 encoded PCM
}

export interface WsFrameMessage {
    type: "frame";
    data: string; // base64 encoded JPEG
}

export interface WsControlMessage {
    type: "connect" | "disconnect";
}

export type WsClientMessage = WsAudioMessage | WsFrameMessage | WsControlMessage;

// ── WebSocket Server Messages ──────────────────────────────

export interface WsTranscriptResponse {
    type: "transcript";
    role: "director";
    text: string;
}

export interface WsAudioResponse {
    type: "audio";
    data: string; // base64 encoded PCM
}

export interface WsAssetResponse {
    type: "asset";
    asset: Asset;
}

export interface WsStatusResponse {
    type: "status";
    status: "connected" | "disconnected" | "generating";
    message?: string;
}

export interface WsErrorResponse {
    type: "error";
    message: string;
}

export type WsServerMessage =
    | WsTranscriptResponse
    | WsAudioResponse
    | WsAssetResponse
    | WsStatusResponse
    | WsErrorResponse;
