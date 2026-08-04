import React from 'react';
import { Users, Mic, MicOff, Video, VideoOff, Hand, Crown, X } from 'lucide-react';

export default function ParticipantList({ participants = [], hostId, currentUser, onClose }) {
  return (
    <div className="w-80 h-full bg-white border-l border-gray-200 flex flex-col shadow-lg z-20">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between bg-gray-50">
        <div className="flex items-center space-x-2 text-gray-800 font-semibold text-sm">
          <Users size={16} className="text-blue-600" />
          <span>Participants ({participants.length})</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-200 rounded-full text-gray-500 transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white">
        {participants.map((p, idx) => {
          const isHost = p.id === hostId || idx === 0;
          const isYou = p.id === (currentUser?.uid || currentUser?.id);

          return (
            <div
              key={p.id || idx}
              className="flex items-center justify-between p-2.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                {p.avatarUrl ? (
                  <img
                    src={p.avatarUrl}
                    alt={p.name}
                    className="w-8 h-8 rounded-full object-cover border border-gray-200"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200">
                    {(p.name || 'G').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center space-x-1.5 truncate">
                    <span className="text-xs font-semibold text-gray-800 truncate">
                      {p.name || 'Guest Participant'}
                    </span>
                    {isYou && (
                      <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-1 py-0.2 rounded-full">
                        You
                      </span>
                    )}
                  </div>
                  {isHost && (
                    <span className="text-[10px] text-amber-600 font-bold flex items-center space-x-0.5">
                      <Crown size={10} className="text-amber-500" />
                      <span>Party Host</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-1.5 text-gray-500">
                {p.handRaised && (
                  <Hand size={14} className="text-amber-500 animate-bounce" />
                )}
                {p.isMuted ? (
                  <MicOff size={14} className="text-red-500" />
                ) : (
                  <Mic size={14} className="text-emerald-600" />
                )}
                {p.isVideoOff ? (
                  <VideoOff size={14} className="text-red-500" />
                ) : (
                  <Video size={14} className="text-gray-600" />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
