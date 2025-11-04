import React, { useState, useRef, useEffect } from 'react';
import { CopyIcon, CheckIcon } from './icons/Icons';

// Add hljs to window type for syntax highlighting
declare global {
  interface Window {
    hljs?: {
      highlightElement: (element: HTMLElement) => void;
    };
  }
}

interface CodeBlockProps {
  code: string;
  language: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ code, language }) => {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (codeRef.current && window.hljs) {
      window.hljs.highlightElement(codeRef.current);
    }
  }, [code, language]);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Ensure language is not empty for display
  const displayLanguage = language || 'code';

  return (
    <div className="bg-gray-900 rounded-md my-2 text-sm text-left">
      <div className="flex items-center justify-between px-4 py-1.5 bg-gray-800 rounded-t-md">
        <span className="text-xs text-gray-400 capitalize">{displayLanguage}</span>
        <button onClick={handleCopy} className="flex items-center text-xs text-gray-400 hover:text-white transition-colors">
          {copied ? <CheckIcon /> : <CopyIcon />}
          <span className="ml-1.5">{copied ? 'Copied!' : 'Copy code'}</span>
        </button>
      </div>
      <pre>
        <code ref={codeRef} className={`language-${language} font-mono block whitespace-pre-wrap break-words`}>
          {code}
        </code>
      </pre>
    </div>
  );
};

export default CodeBlock;
