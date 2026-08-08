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
    <div className="w-full h-full bg-[var(--card-bg)] flex flex-col text-[var(--text-primary)] select-none">

      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center space-y-1">
            <p className="text-xs text-[var(--text-primary)] font-semibold tracking-wide">No messages yet</p>
            <p className="text-[11px] text-[var(--text-secondary)]">Be the first to say hi to the room!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isLiked = liked[msg.id];
            return (
              <div key={msg.id} className="group flex items-start space-x-2.5">
                {/* Avatar */}
                {msg.avatarUrl ? (
                  <img
                    src={msg.avatarUrl}
                    alt={msg.senderName}
                    className="w-7 h-7 object-cover rounded-xl border border-[var(--border-color)] shrink-0 mt-0.5"
                  />
                ) : (
                  <div
                    className="w-7 h-7 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold text-[11px] flex items-center justify-center rounded-xl border border-[var(--border-color)] shrink-0 mt-0.5"
                  >
                    {(msg.senderName || 'G').charAt(0).toUpperCase()}
                  </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0 bg-[var(--bg-secondary)] border border-[var(--border-color)] p-2.5 rounded-2xl">
                  <div className="flex items-baseline justify-between space-x-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] truncate">{msg.senderName}</span>
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono shrink-0">{msg.timestamp}</span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] opacity-90 mt-1 leading-relaxed break-words font-medium">{msg.text}</p>
                </div>

                {/* Like */}
                <button
                  onClick={() => setLiked((p) => ({ ...p, [msg.id]: !p[msg.id] }))}
                  className={`shrink-0 mt-2 transition-all ${
                    isLiked ? 'text-red-600 scale-110' : 'text-[var(--text-secondary)] opacity-0 group-hover:opacity-100 hover:text-red-500'
                  }`}
                >
                  <Heart size={14} className={isLiked ? 'fill-red-600' : ''} />
                </button>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Quick reactions */}
      <div className="flex items-center space-x-1.5 px-4 py-2 border-t border-[var(--border-color)] bg-[var(--bg-secondary)] overflow-x-auto scrollbar-none">
        {quickPills.map((pill) => (
          <button
            key={pill}
            onClick={() => onSendMessage(pill)}
            className="shrink-0 px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] bg-[var(--card-bg)] hover:bg-[var(--border-color)] border border-[var(--border-color)] rounded-xl transition-all whitespace-nowrap active:scale-95"
          >
            {pill}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center space-x-2 px-3 py-3 border-t border-[var(--border-color)] bg-[var(--bg-secondary)]"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say something to the party..."
          className="flex-1 bg-[var(--bg-primary)] border border-[var(--border-color)] px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600 rounded-xl transition-all"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="w-8 h-8 flex items-center justify-center bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white rounded-xl shadow-md transition-all shrink-0 active:scale-95"
        >
          <Send size={13} />
        </button>
      </form>
    </div>
  );
}
