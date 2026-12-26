import React, { useRef } from 'react';

interface StreamingMessageProps {
  content: string;
  isStreaming?: boolean;
}

export const StreamingMessage: React.FC<StreamingMessageProps> = ({ content, isStreaming }) => {
  const prevLenRef = useRef(0);

  const settled = content.slice(0, prevLenRef.current);
  const arriving = content.slice(prevLenRef.current);

  // After paint, advance the settled window
  if (arriving.length > 0) {
    requestAnimationFrame(() => {
      prevLenRef.current = content.length;
    });
  }

  return (
    <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {settled}
      {arriving && (
        <span style={{ animation: 'stream-in 0.18s ease both' }}>
          {arriving}
        </span>
      )}
      {isStreaming && <span className="streaming-cursor" />}
      <style>{`
        @keyframes stream-in {
          from { opacity: 0; filter: blur(4px); transform: translateY(2px); }
          to   { opacity: 1; filter: blur(0);   transform: translateY(0); }
        }
      `}</style>
    </span>
  );
};
