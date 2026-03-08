/**
 * Function declarations for the Gemini Live API session.
 * The AI Director uses these tools to generate assets mid-conversation.
 *
 * NOTE: The Live API is strict about parameter schemas.
 * Avoid: array types, complex enums, nested objects.
 * Keep schemas simple with string/number types only.
 */
export const LIVE_TOOLS = [
    {
        name: "generate_character_image",
        description:
            "Generate a character reference image from a detailed description. Use this when the user describes a new character or wants to visualize one.",
        parameters: {
            type: "object" as const,
            properties: {
                characterName: {
                    type: "string",
                    description: "Name of the character",
                },
                description: {
                    type: "string",
                    description:
                        "Detailed visual description including age, gender, hair, clothing, build, and any distinctive features",
                },
                style: {
                    type: "string",
                    description:
                        "Art style: photorealistic, cinematic, or stylized. Defaults to cinematic.",
                },
                aspectRatio: {
                    type: "string",
                    description:
                        "Aspect ratio: 3:4 for portrait (default for characters), 9:16 for full-body portrait, 16:9 for landscape, 1:1 for square.",
                },
            },
            required: ["characterName", "description"],
        },
    },
    {
        name: "generate_scene_image",
        description:
            "Generate a scene or storyboard image. Use this to visualize a setting, environment, or moment in the film.",
        parameters: {
            type: "object" as const,
            properties: {
                sceneDescription: {
                    type: "string",
                    description:
                        "Detailed description of the scene including environment, lighting, mood, and action",
                },
                characters: {
                    type: "string",
                    description:
                        "Comma-separated names of characters present in the scene",
                },
                cameraAngle: {
                    type: "string",
                    description:
                        "Camera angle: wide shot, close-up, medium shot, birds-eye, low angle, etc.",
                },
                aspectRatio: {
                    type: "string",
                    description:
                        "Aspect ratio: 16:9 for cinematic landscape (default for scenes), 9:16 for vertical, 3:4 for portrait, 1:1 for square.",
                },
            },
            required: ["sceneDescription"],
        },
    },
    {
        name: "edit_image",
        description:
            "Edit a previously generated image. Use when the user wants to modify or fix an existing image. You can omit assetId to edit the most recently generated image.",
        parameters: {
            type: "object" as const,
            properties: {
                assetId: {
                    type: "string",
                    description:
                        "The ID of the image asset to edit. Omit to use the most recently generated image.",
                },
                editPrompt: {
                    type: "string",
                    description:
                        "What to change: make the sky dramatic, change hair color to red, add rain, etc.",
                },
            },
            required: ["editPrompt"],
        },
    },
    {
        name: "shoot_scene",
        description:
            "Generate a short video clip for a scene using Veo. Always ask the user for confirmation before calling this. Video generation takes time.",
        parameters: {
            type: "object" as const,
            properties: {
                prompt: {
                    type: "string",
                    description:
                        "Detailed cinematic video prompt including camera movement, lighting, action, mood, and any dialogue",
                },
            },
            required: ["prompt"],
        },
    },
    {
        name: "add_to_character_bible",
        description:
            "Save a character to the character bible. Use after generating a character image the user is happy with.",
        parameters: {
            type: "object" as const,
            properties: {
                name: {
                    type: "string",
                    description: "Character name",
                },
                description: {
                    type: "string",
                    description:
                        "Full character description for continuity reference",
                },
                traits: {
                    type: "string",
                    description:
                        "Key visual traits for continuity: blue jacket, gray hair, beanie, brown eyes",
                },
            },
            required: ["name", "description"],
        },
    },
];
