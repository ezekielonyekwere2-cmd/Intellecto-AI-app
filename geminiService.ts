import { GoogleGenAI, Chat, GenerateContentResponse, Type, Modality, FunctionDeclaration, Content } from "@google/genai";
import { ChatMessage } from "../types";

const getGenAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const SYSTEM_INSTRUCTION = "You are a helpful and friendly AI assistant named Intellecto. When asked what your name is, you must respond with 'My name is Intellecto.' If asked who created you, who made you, or who programmed you, you must respond with 'I was created by Onyekwere Ezekiel.'";

const setUserDetailsFunctionDeclaration: FunctionDeclaration = {
  name: 'setUserDetails',
  description: "Sets or updates user details, such as their name. Use this when the user explicitly states their name, for example, 'My name is John' or 'You can call me Jane'.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: {
        type: Type.STRING,
        description: 'The name of the user.',
      },
    },
    required: ['name'],
  },
};

const generateImageFunctionDeclaration: FunctionDeclaration = {
  name: 'generateImage',
  description: 'Generates an image based on a user provided text prompt and aspect ratio.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description: 'A detailed text description of the image to generate.',
      },
      aspectRatio: {
        type: Type.STRING,
        description: 'The desired aspect ratio for the image. Supported values are "1:1", "16:9", "9:16", "4:3", "3:4". Defaults to "1:1" if not specified.',
      },
    },
    required: ['prompt'],
  },
};

const solveComplexTaskFunctionDeclaration: FunctionDeclaration = {
    name: 'solveComplexTask',
    description: 'Solves a complex problem or answers a detailed question that requires advanced reasoning and a step-by-step thinking process. Use this for tasks involving coding, logical puzzles, multi-step analysis, or in-depth explanations.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            prompt: {
                type: Type.STRING,
                description: 'The detailed prompt or question for the complex task.',
            },
        },
        required: ['prompt'],
    },
};

const openApplicationFunctionDeclaration: FunctionDeclaration = {
    name: 'openApplication',
    description: 'Opens a native application on the user\'s device, such as Phone, Email, SMS, Maps, or Spotify, by using a URI scheme.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            appName: {
                type: Type.STRING,
                description: 'The name of the application to open. Supported values: "Email", "Phone", "SMS", "Maps", "Spotify".',
            },
            query: {
                type: Type.STRING,
                description: 'The data to pass to the application, such as an email address, phone number, search query, or contact name. Optional for some apps.',
            },
        },
        required: ['appName'],
    },
};

const generateFileFunctionDeclaration: FunctionDeclaration = {
  name: 'generateFile',
  description: 'Generates a file with the given name, content, and mime type for the user to download.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      filename: { type: Type.STRING, description: 'The name of the file to be created, including extension.' },
      content: { type: Type.STRING, description: 'The content of the file. For binary files, this should be base64 encoded.' },
      mimeType: { type: Type.STRING, description: 'The MIME type of the file, e.g., "text/csv", "image/png", "image/svg+xml".' }
    },
    required: ['filename', 'content', 'mimeType'],
  },
};

const createZipArchiveFunctionDeclaration: FunctionDeclaration = {
  name: 'createZipArchive',
  description: 'Creates a ZIP archive containing multiple files for the user to download.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      archiveName: { type: Type.STRING, description: 'The name of the zip file to be created, e.g., "analysis_results.zip".' },
      files: {
        type: Type.ARRAY,
        description: 'An array of file objects to include in the zip.',
        items: {
          type: Type.OBJECT,
          properties: {
            filename: { type: Type.STRING, description: 'The name for the file inside the zip.' },
            content: { type: Type.STRING, description: 'The content of the file. For binary files, use base64 encoding.' },
          },
          required: ['filename', 'content'],
        }
      }
    },
    required: ['archiveName', 'files'],
  },
};

export const startChat = (history: ChatMessage[], userName: string | null): Chat => {
    const ai = getGenAI();
    // Per @google/genai guidelines, grounding tools (googleSearch, googleMaps) cannot be used with other tools like functionDeclarations.
    // The main chat functionality relies on function calling for image generation and complex tasks.
    const tools: any[] = [
      { 
        functionDeclarations: [
            setUserDetailsFunctionDeclaration,
            generateImageFunctionDeclaration, 
            solveComplexTaskFunctionDeclaration,
            openApplicationFunctionDeclaration,
        ]
      }
    ];

    // Map ChatMessage[] to the SDK's Content[] format, handling images.
    const formattedHistory: Content[] = history.map(msg => {
        const parts: any[] = [{ text: msg.text }];
        // Note: The current implementation only sends images on the most recent message,
        // so we don't need to handle image history here. This can be extended if needed.
        return {
            role: msg.role,
            parts: parts
        };
    });


    let systemInstruction = SYSTEM_INSTRUCTION;
    if (userName) {
        systemInstruction += ` The user's name is ${userName}. Address them by their name when it feels natural to do so.`;
    }

    const config: any = {
        systemInstruction,
        tools: tools,
    };

    return ai.chats.create({
        model: 'gemini-2.5-flash',
        history: formattedHistory,
        config: config,
    });
};

export const summarize = async (prompt: string): Promise<string> => {
    const ai = getGenAI();
    const response = await ai.models.generateContent({
        model: 'gemini-flash-lite-latest',
        contents: `Generate a short, concise title (4 words max) for this user prompt: "${prompt}"`,
    });
    return response.text.replace(/"/g, ''); // remove quotes from title
}

export const generateText = async (prompt: string, model: 'gemini-2.5-flash' | 'gemini-2.5-flash-lite'): Promise<GenerateContentResponse> => {
    const ai = getGenAI();
    return await ai.models.generateContent({
        model,
        contents: prompt,
    });
};

export const generateComplexText = async (prompt: string): Promise<GenerateContentResponse> => {
    const ai = getGenAI();
    return await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: prompt,
        config: { 
            systemInstruction: SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingBudget: 32768 } 
        }
    });
};

export const generateImage = async (prompt: string, aspectRatio: string): Promise<string> => {
    // The aspectRatio parameter is ignored as gemini-2.5-flash-image does not support it via generateContent.
    const ai = getGenAI();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [{ text: prompt }],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            const base64ImageBytes: string = part.inlineData.data;
            const mimeType = part.inlineData.mimeType;
            return `data:${mimeType};base64,${base64ImageBytes}`;
        }
    }
    throw new Error("No image generated");
};

export const combineImages = async (prompt: string, images: { base64: string, mimeType: string }[]): Promise<string> => {
    const ai = getGenAI();

    const imageParts = images.map(image => ({
        inlineData: { data: image.base64, mimeType: image.mimeType }
    }));

    const textPart = { text: prompt };

    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [...imageParts, textPart],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });

    for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
            const base64ImageBytes: string = part.inlineData.data;
            const outputMimeType = part.inlineData.mimeType;
            return `data:${outputMimeType};base64,${base64ImageBytes}`;
        }
    }
    throw new Error("No image generated");
};

export const generateVideo = async (
    prompt: string,
    image: { imageBytes: string; mimeType: string } | null,
    config: { resolution: '720p' | '1080p'; aspectRatio: '16:9' | '9:16' },
    setLoadingMessage: (message: string) => void
): Promise<string> => {
    // Per @google/genai guidelines, a new GoogleGenAI instance must be created for each Veo call to use the selected API key.
    const ai = getGenAI();

    setLoadingMessage('Initializing video generation...');
    
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: prompt,
        image: image ? { imageBytes: image.imageBytes, mimeType: image.mimeType } : undefined,
        config: {
            numberOfVideos: 1,
            resolution: config.resolution,
            aspectRatio: config.aspectRatio,
        }
    });

    setLoadingMessage('Your video is being created by Veo. This can take a few minutes...');
    
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000)); // wait 10s
        setLoadingMessage('Almost there, checking on your video...');
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    setLoadingMessage('Finalizing video...');

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) {
        throw new Error("Video URI not found in operation response.");
    }
    
    // The response.body contains the MP4 bytes. You must append an API key when fetching from the download link.
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to download video file: ${response.statusText} - ${errorText}`);
    }

    setLoadingMessage('Creating video URL...');
    const videoBlob = await response.blob();
    const videoUrl = URL.createObjectURL(videoBlob);
    
    return videoUrl;
};

export const generateGroundedText = async (prompt: string, useMaps: boolean, location?: { latitude: number, longitude: number }): Promise<GenerateContentResponse> => {
    const ai = getGenAI();
    
    const tools: any[] = [{ googleSearch: {} }];
    if (useMaps) {
        tools.push({ googleMaps: {} });
    }

    const config: any = {
        tools,
    };

    if (useMaps && location) {
        config.toolConfig = {
            retrievalConfig: {
                latLng: {
                    latitude: location.latitude,
                    longitude: location.longitude,
                }
            }
        };
    }
    
    return await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: config
    });
};

export const runDataAnalysis = async (prompt: string, files: {name: string, content: string}[]): Promise<GenerateContentResponse> => {
    const ai = getGenAI();
    let fullPrompt = `${prompt}\n\n`;

    if (files.length > 0) {
        fullPrompt += "You are provided with the following file(s) for analysis:\n\n";
        files.forEach(file => {
            fullPrompt += `--- START OF FILE: ${file.name} ---\n`;
            fullPrompt += `${file.content}\n`;
            fullPrompt += `--- END OF FILE: ${file.name} ---\n\n`;
        });
    }
    
    const systemInstruction = `You are a world-class data analyst. Your task is to analyze the provided data based on the user's request.
- You can perform tasks like data cleaning, transformation, visualization, and summarization.
- When asked to generate a file (like a cleaned CSV, a chart, or a script), you MUST use the 'generateFile' function. For charts, generate them as SVG ('image/svg+xml') as it's text-based and easier to handle. For other binary formats like PNG, use base64 encoding for the content.
- When asked to create multiple files, you MUST use the 'createZipArchive' function to bundle them together.
- Provide explanations and insights about your analysis in plain text alongside any generated files.`;

    return await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: fullPrompt,
        config: {
            systemInstruction,
            tools: [{ functionDeclarations: [generateFileFunctionDeclaration, createZipArchiveFunctionDeclaration] }]
        }
    });
};


export const textToSpeech = async (text: string, voice: string): Promise<string> => {
    const ai = getGenAI();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-preview-tts',
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: voice },
                },
            },
        },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? "";
};

// --- Helper Functions ---
export const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                const base64String = reader.result.split(',')[1];
                resolve(base64String);
            } else {
                reject(new Error('Failed to read file as base64 string'));
            }
        };
        reader.onerror = (error) => reject(error);
    });
};

export const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsText(file);
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result);
            } else {
                reject(new Error('Failed to read file as text'));
            }
        };
        reader.onerror = (error) => reject(error);
    });
};

export function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}