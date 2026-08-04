import React, { useState, useEffect, useRef } from 'react';
import { Send, Heart } from 'lucide-react';

export default function ChatPanel({ messages = [], onSendMessage }) {
  const [text, setText] = useState('');
  const [liked, setLiked] = useState({});
  const endRef = useRef(null);

  const quickPills = ['👍 Nice', '🔥 Fire', '❤️ Love it', '👏 Bravo'];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendMessage(text);
    setText('');
  };

  return (
    <div className="w-full h-full bg-white flex flex-col">

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="text-[11px] text-gray-400 font-medium tracking-wide">No messages yet</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isLiked = liked[msg.id];
            return (
              <div key={msg.id} className="group flex items-start space-x-2.5">
                {/* Avatar */}
                {msg.avatarUrl ? (
                  <img src={msg.avatarUrl} alt={msg.senderName}
                    className="w-7 h-7 object-cover border border-gray-200 shrink-0 mt-0.5"
                    style={{ borderRadius: 3 }} />
                ) : (
                  <div className="w-7 h-7 bg-gray-100 text-gray-700 text-[10px] font-bold flex items-center justify-center border border-gray-200 shrink-0 mt-0.5"
                    style={{ borderRadius: 3 }}>
                    {(msg.senderName || 'G').charAt(0).toUpperCase()}
                  </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline space-x-2">
                    <span className="text-[11px] font-bold text-gray-900">{msg.senderName}</span>
                    <span className="text-[10px] text-gray-400 font-mono">{msg.timestamp}</span>
                  </div>
                  <p className="text-[12px] text-gray-700 mt-0.5 leading-relaxed break-words">{msg.text}</p>
                </div>

                {/* Like */}
                <button
                  onClick={() => setLiked(p => ({ ...p, [msg.id]: !p[msg.id] }))}
                  className={`shrink-0 mt-0.5 transition-colors ${
                    isLiked ? 'text-red-600' : 'text-gray-200 opacity-0 group-hover:opacity-100 hover:text-gray-400'
                  }`}
                >
                  <Heart size={13} className={isLiked ? 'fill-red-600' : ''} />
                </button>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Quick reactions */}
      <div className="flex items-center space-x-1.5 px-4 py-2 border-t border-gray-100 overflow-x-auto">
        {quickPills.map(pill => (
          <button
            key={pill}
            onClick={() => onSendMessage(pill)}
            className="shrink-0 px-2.5 py-1 text-[11px] font-medium text-gray-600 bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors whitespace-nowrap"
            style={{ borderRadius: 4 }}
          >
            {pill}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center space-x-2 px-3 py-3 border-t border-gray-200"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say something..."
          className="flex-1 bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-gray-400 focus:bg-white transition-all"
          style={{ borderRadius: 4 }}
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="w-8 h-8 flex items-center justify-center bg-red-600 hover:bg-red-700 disabled:bg-gray-200 text-white transition-colors shrink-0"
          style={{ borderRadius: 4 }}
        >
          <Send size={13} />
        </button>
      </form>
    </div>
  );
}
