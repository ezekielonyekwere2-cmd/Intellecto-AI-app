import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChatMessage } from '../../types';
import { generateGroundedText } from '../../services/geminiService';
import Spinner from '../Spinner';

const GroundingSearch: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useMaps, setUseMaps] = useState(true);
  const [location, setLocation] = useState<{ latitude: number, longitude: number } | undefined>();
  const [locationError, setLocationError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const getLocation = useCallback(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
          setLocationError(null);
        },
        () => {
          setLocationError("Unable to retrieve your location. Maps grounding will be less accurate.");
        }
      );
    } else {
      setLocationError("Geolocation is not supported by your browser.");
    }
  }, []);
  
  useEffect(() => {
    setMessages([{ id: `initial-${Date.now()}`, role: 'model', text: 'Ask me anything that requires up-to-date information or location-based knowledge. I will use Google Search and Maps to provide accurate, grounded answers.' }]);
    getLocation();
  }, [getLocation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = { id: `user-${Date.now()}`, role: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setLocationError(null); // Clear previous errors

    try {
      const response = await generateGroundedText(input, useMaps, location);
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const sources = groundingChunks?.map((chunk: any) => ({
        uri: chunk.web?.uri || chunk.maps?.uri,
        title: chunk.web?.title || chunk.maps?.title
      })).filter((source: any) => source.uri);

      const modelMessage: ChatMessage = { id: `model-${Date.now()}`, role: 'model', text: response.text, sources };
      setMessages(prev => [...prev, modelMessage]);

    } catch (error) {
      console.error('Error generating grounded text:', error);
      const errorMessage: ChatMessage = { id: `error-${Date.now()}`, role: 'model', text: 'Sorry, I couldn\'t fetch a grounded response. Please try again.' };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-800 p-4">
        <div className="p-4 bg-gray-900 border-b border-gray-700 flex justify-between items-center">
            <div>
                <h2 className="text-xl font-bold">Grounded Search</h2>
                <p className="text-sm text-gray-400">Powered by Google Search & Maps for factual answers.</p>
            </div>
            <div className="flex items-center">
                <label htmlFor="use-maps" className="mr-2 text-sm text-gray-300">Use Maps:</label>
                <input
                    type="checkbox"
                    id="use-maps"
                    checked={useMaps}
                    onChange={(e) => setUseMaps(e.target.checked)}
                    className="form-checkbox h-5 w-5 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
                />
            </div>
        </div>
        {locationError && <div className="bg-yellow-800 text-yellow-100 p-2 text-center text-sm">{locationError}</div>}
      <div className="flex-1 overflow-y-auto pr-2 space-y-4 pt-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-3xl p-4 rounded-xl ${msg.role === 'user' ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-200'}`}>
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 pt-3 border-t border-gray-600">
                  <h4 className="text-xs font-semibold text-gray-400 mb-1">Sources:</h4>
                  <ul className="text-sm space-y-1">
                    {msg.sources.map((source, i) => (
                      <li key={i}>
                        <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline break-all">
                          {i + 1}. {source.title || source.uri}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
             <div className="max-w-lg p-3 rounded-xl bg-gray-700 text-gray-200 flex items-center">
                <Spinner />
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="mt-4 flex items-center border border-gray-600 rounded-lg p-2 bg-gray-700">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask a question..."
          className="flex-1 bg-transparent focus:outline-none text-white px-2"
          disabled={isLoading}
        />
        <button onClick={handleSend} disabled={isLoading || !input.trim()} className="ml-2 px-4 py-2 bg-green-600 text-white rounded-lg disabled:bg-gray-500 hover:bg-green-700 transition-colors">
          Search
        </button>
      </div>
    </div>
  );
};

export default GroundingSearch;