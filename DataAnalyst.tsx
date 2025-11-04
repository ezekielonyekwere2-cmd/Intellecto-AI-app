import React, { useState, useRef, useEffect, useCallback } from 'react';
import JSZip from 'jszip';
import { ChatMessage as Message } from '../types';
import { runDataAnalysis, readFileAsText, decode } from '../services/geminiService';
import ChatMessage from './ChatMessage';
import { SendIcon, FileIcon, CloseIcon, TrashIcon, PaperclipIcon } from './icons/Icons';

const TypingIndicator = () => (
    <ChatMessage
        message={{
            id: 'typing-indicator-da',
            role: 'model',
            text: '',
        }}
    >
        <div className="flex items-center space-x-1.5">
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
        </div>
    </ChatMessage>
);

const DataAnalyst: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages([{ id: `da-initial-${Date.now()}`, role: 'model', text: 'Welcome to the Data Analyst workspace. Please upload one or more data files (e.g., CSV, JSON) and tell me what you\'d like to analyze or generate.' }]);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setUploadedFiles(prev => [...prev, ...Array.from(e.target.files)]);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveFile = (indexToRemove: number) => {
    setUploadedFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };
  
  const processFunctionCalls = async (functionCalls: any[]): Promise<Message[]> => {
    const generatedMessages: Message[] = [];

    for (const fc of functionCalls) {
        let fileMessage: Message | null = null;
        if (fc.name === 'generateFile') {
            const { filename, content, mimeType } = fc.args;
            const isBinary = mimeType.startsWith('image/') && mimeType !== 'image/svg+xml';
            const blob = new Blob([isBinary ? decode(content) : content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            fileMessage = {
                id: `file-${Date.now()}`, role: 'model', text: `I have generated the file: ${filename}`,
                files: [{ name: filename, url, mimeType }]
            };
        } else if (fc.name === 'createZipArchive') {
            const { archiveName, files } = fc.args;
            const zip = new JSZip();
            files.forEach((file: {filename: string, content: string}) => {
                // Assuming content is not base64 for zip, per model instructions. This can be extended.
                zip.file(file.filename, file.content);
            });
            const blob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(blob);
            fileMessage = {
                id: `zip-${Date.now()}`, role: 'model', text: `I have created the archive: ${archiveName}`,
                files: [{ name: archiveName, url, mimeType: 'application/zip' }]
            };
        }
        if (fileMessage) {
            generatedMessages.push(fileMessage);
        }
    }
    return generatedMessages;
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { id: `da-user-${Date.now()}`, role: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
        const fileContents = await Promise.all(
            uploadedFiles.map(async file => ({
                name: file.name,
                content: await readFileAsText(file),
            }))
        );

        const response = await runDataAnalysis(input, fileContents);

        let newMessages: Message[] = [];
        if (response.text) {
            newMessages.push({ id: `da-model-${Date.now()}`, role: 'model', text: response.text });
        }
        if (response.functionCalls) {
            const fileMessages = await processFunctionCalls(response.functionCalls);
            newMessages = [...newMessages, ...fileMessages];
        }
        setMessages(prev => [...prev, ...newMessages]);

    } catch (error: any) {
      console.error('Error in data analysis:', error);
      let errorMessageText = 'An error occurred during analysis. Please try again.';
      if (error.message && error.message.includes('RESOURCE_EXHAUSTED')) {
          errorMessageText = `You exceeded your current quota. \n\n*   [Monitor your usage](https://ai.dev/usage?tab=rate-limit)\n*   [Learn more about rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)`;
      }
      const errorMessage: Message = { id: `da-error-${Date.now()}`, role: 'model', text: errorMessageText, isError: true };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-800 text-gray-200">
      <div className="p-4 bg-gray-900 border-b border-gray-700">
        <h2 className="text-xl font-bold">Data Analyst</h2>
        <p className="text-sm text-gray-400">Upload files, ask questions, and get back generated results.</p>
      </div>
      
      <div className="flex-1 p-4 overflow-y-auto space-y-4">
        {messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)}
        {isLoading && <TypingIndicator />}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="p-4 w-full sticky bottom-0 bg-gray-800/80 backdrop-blur-sm">
        <div className="w-full max-w-4xl mx-auto space-y-3">
          {uploadedFiles.length > 0 && (
            <div className="bg-gray-700 border border-gray-600 rounded-lg p-3">
                <div className="flex justify-between items-center mb-2">
                    <h4 className="text-sm font-semibold">Attached Files</h4>
                    <button onClick={() => setUploadedFiles([])} className="flex items-center text-xs text-gray-400 hover:text-white">
                        <TrashIcon /> <span className="ml-1">Clear all</span>
                    </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {uploadedFiles.map((file, index) => (
                        <div key={index} className="bg-gray-800 p-2 rounded-md flex items-center justify-between text-sm">
                            <FileIcon />
                            <span className="flex-1 truncate ml-2">{file.name}</span>
                            <button onClick={() => handleRemoveFile(index)} className="ml-2 text-gray-500 hover:text-white">
                                <CloseIcon className="w-4 h-4"/>
                            </button>
                        </div>
                    ))}
                </div>
            </div>
          )}
          <div className="relative w-full flex items-center bg-gray-700 border border-gray-600 rounded-xl p-2">
            <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 rounded-full text-gray-400 hover:bg-gray-600"
                aria-label="Upload files"
                disabled={isLoading}
            >
                <PaperclipIcon />
            </button>
            <input
                type="file"
                multiple
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
                accept=".csv, .json, .txt, text/plain, application/json"
            />
            <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => {if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); handleSend()}}}
                placeholder={uploadedFiles.length > 0 ? "Ask about the uploaded files..." : "Upload files to begin..."}
                className="flex-1 bg-transparent focus:outline-none resize-none px-2"
                disabled={isLoading || uploadedFiles.length === 0}
                rows={1}
                style={{maxHeight: '150px'}}
            />
            <button 
                onClick={handleSend} 
                disabled={isLoading || !input.trim() || uploadedFiles.length === 0}
                className="p-2 bg-blue-600 text-white rounded-full transition-colors hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed"
                aria-label="Send message"
            >
                <SendIcon />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataAnalyst;