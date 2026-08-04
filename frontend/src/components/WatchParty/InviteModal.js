import React, { useState } from 'react';
import { Copy, Check, X, Share2 } from 'lucide-react';

export default function InviteModal({ inviteCode, roomId, onClose }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const watchPartyUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/watch-party/${roomId}`
    : `/watch-party/${roomId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(watchPartyUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(inviteCode || '');
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95 duration-150 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X size={20} />
        </button>

        <div className="flex items-center space-x-3 mb-4">
          <div className="p-3 rounded-2xl bg-blue-50 text-blue-600">
            <Share2 size={24} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Invite Friends</h3>
            <p className="text-xs text-gray-500">Share this link or room code to watch together!</p>
          </div>
        </div>

        {/* Invite Code Box */}
        {inviteCode && (
          <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase text-gray-400 block">Room Code</span>
              <span className="text-xl font-black text-gray-800 tracking-wider">{inviteCode}</span>
            </div>
            <button
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center space-x-1 shadow-sm transition-colors"
            >
              {copiedCode ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
        )}

        {/* Shareable Link Box */}
        <div className="mb-6">
          <label className="text-xs font-semibold text-gray-600 block mb-1.5">Party Link</label>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              readOnly
              value={watchPartyUrl}
              className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs text-gray-700 focus:outline-none select-all"
            />
            <button
              onClick={handleCopyLink}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center space-x-1 shadow-md transition-colors"
            >
              {copiedLink ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedLink ? 'Copied Link' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  );
}
