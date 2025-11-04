import React, { useState, useEffect, useCallback } from 'react';
import { generateVideo, fileToBase64 } from '../services/geminiService';
import Spinner from './Spinner';
import { CloseIcon } from './icons/Icons';

const VideoGenerator: React.FC = () => {
  const [isKeySelected, setIsKeySelected] = useState(false);
  const [isCheckingKey, setIsCheckingKey] = useState(true);
  
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        setIsKeySelected(hasKey);
      }
      setIsCheckingKey(false);
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setIsKeySelected(true);
    }
  };

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        setImagePreview(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async () => {
    if (!prompt.trim() && !imageFile) {
        setError("Please provide a text prompt or an image.");
        return;
    };

    setIsLoading(true);
    setError(null);
    setGeneratedVideoUrl(null);
    setLoadingMessage('Preparing...');

    try {
      let imagePayload: { imageBytes: string; mimeType: string } | null = null;
      if (imageFile) {
        const base64 = await fileToBase64(imageFile);
        imagePayload = { imageBytes: base64, mimeType: imageFile.type };
      }
      
      const url = await generateVideo(prompt, imagePayload, { resolution, aspectRatio }, setLoadingMessage);
      setGeneratedVideoUrl(url);

    } catch (err: any) {
      console.error(err);
      let errorMessage = 'An unexpected error occurred. Please try again.';
      if (err.message?.includes('Requested entity was not found')) {
        errorMessage = 'Your API Key is invalid or missing permissions for the Veo API. Please select a valid, enabled key.';
        setIsKeySelected(false);
      } else if (err.message) {
        errorMessage = `Failed to generate video: ${err.message}`;
      }
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };
  
  if (isCheckingKey) {
    return <div className="flex items-center justify-center h-full"><Spinner /></div>;
  }

  if (!isKeySelected) {
    return (
        <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-gray-800">
            <h2 className="text-2xl font-bold mb-4">API Key Required</h2>
            <p className="max-w-md mb-6 text-gray-400">
                The Veo video generation model requires you to select an API key associated with a project that has billing enabled.
            </p>
            <button
                onClick={handleSelectKey}
                className="px-6 py-3 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-colors"
            >
                Select API Key
            </button>
            <a 
                href="https://ai.google.dev/gemini-api/docs/billing" 
                target="_blank" 
                rel="noopener noreferrer"
                className="mt-4 text-sm text-blue-400 hover:underline"
            >
                Learn more about billing
            </a>
        </div>
    );
  }


  return (
    <div className="flex flex-col h-full bg-gray-800 p-6 overflow-y-auto">
      <div className="p-4 bg-gray-900 border-b border-gray-700 mb-6 rounded-t-lg">
        <h2 className="text-xl font-bold">Video Generator</h2>
        <p className="text-sm text-gray-400">Create videos from text prompts or images using Veo.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1">
        {/* Left Side: Controls */}
        <div className="flex flex-col space-y-4">
          <div>
            <label htmlFor="video-prompt" className="block text-gray-300 text-sm font-bold mb-2">Prompt</label>
            <textarea
              id="video-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., A neon hologram of a cat driving at top speed"
              className="w-full h-28 p-2 border border-gray-600 rounded-lg bg-gray-700 text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="block text-gray-300 text-sm font-bold mb-2">Starting Image (Optional)</label>
            {imagePreview ? (
              <div className="relative w-48">
                <img src={imagePreview} alt="Preview" className="w-full h-auto rounded-md" />
                <button
                  onClick={removeImage}
                  className="absolute top-0 right-0 -mt-2 -mr-2 bg-gray-900 rounded-full p-1 text-white hover:bg-gray-700"
                  aria-label="Remove image"
                  disabled={isLoading}
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-gray-700 file:text-gray-200 hover:file:bg-gray-600 cursor-pointer"
                disabled={isLoading}
              />
            )}
          </div>
          
          <div className="grid grid-cols-2 gap-4">
             <div>
                <label className="block text-gray-300 text-sm font-bold mb-2">Aspect Ratio</label>
                <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value as any)} className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500" disabled={isLoading}>
                    <option value="16:9">16:9 (Landscape)</option>
                    <option value="9:16">9:16 (Portrait)</option>
                </select>
             </div>
             <div>
                <label className="block text-gray-300 text-sm font-bold mb-2">Resolution</label>
                <select value={resolution} onChange={e => setResolution(e.target.value as any)} className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white focus:outline-none focus:ring-1 focus:ring-blue-500" disabled={isLoading}>
                    <option value="720p">720p</option>
                    <option value="1080p">1080p</option>
                </select>
             </div>
          </div>
          
          <button
              onClick={handleSubmit}
              disabled={isLoading || (!prompt.trim() && !imageFile)}
              className="w-full mt-4 px-4 py-3 bg-blue-600 text-white font-bold rounded-lg disabled:bg-gray-600 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
            >
              {isLoading ? 'Generating...' : 'Generate Video'}
            </button>
        </div>

        {/* Right Side: Output */}
        <div className="bg-gray-900 rounded-lg p-4 flex flex-col items-center justify-center min-h-[300px] border border-gray-700">
            {isLoading ? (
                <div className="text-center">
                    <Spinner />
                    <p className="mt-4 text-lg font-semibold">{loadingMessage}</p>
                    <p className="text-sm text-gray-400">Video generation can take several minutes.</p>
                </div>
            ) : error ? (
                <p className="text-red-400 text-center max-w-sm">{error}</p>
            ) : generatedVideoUrl ? (
                <div className="w-full">
                    <video src={generatedVideoUrl} controls autoPlay loop className="max-w-full max-h-96 rounded-md mb-4 mx-auto" />
                    <a 
                        href={generatedVideoUrl} 
                        download={`intellecto-video-${Date.now()}.mp4`}
                        className="block w-full text-center px-4 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        Download Video
                    </a>
                </div>
            ) : (
                <p className="text-gray-500 text-center">Your generated video will appear here.</p>
            )}
        </div>
      </div>
    </div>
  );
};

export default VideoGenerator;