import React from 'react';
import { cn } from '../utils/cn';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';

const CodeBlock = ({ code, language = '', showCopy = true, className }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className={cn('relative overflow-x-auto rounded-lg border border-white/10 bg-black/45', className)}>
      {showCopy && (
        <button
          onClick={handleCopy}
          className="absolute top-2 right-2 p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
          aria-label="Copy to clipboard"
        >
          {copied ? <Check size={14} className="text-accent" /> : <Copy size={14} />}
        </button>
      )}
      <pre className="p-4 text-xs leading-6 text-gray-200">
        <code className={language ? `language-${language}` : ''}>{code}</code>
      </pre>
      {copied && (
        <div className="absolute top-2 right-30 px-2 py-1 text-[10px] font-bold text-accent bg-black/80 rounded">
          Copied!
        </div>
      )}
    </div>
  );
}

CodeBlock.displayName = 'CodeBlock';

export { CodeBlock };