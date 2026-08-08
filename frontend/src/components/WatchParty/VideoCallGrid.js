import React from 'react';
import ParticipantTile from './ParticipantTile';

export default function VideoCallGrid({
  participants = [],
  currentUser,
  socketId,
  localStream,
  screenStream,
  remoteStreams = {},
  isMuted,
  isVideoOff,
  isScreenSharing,
  activeSpeakerId,
  reactions = [],
  focusedStreamPeerId = null,
  onFocusStream,
}) {
  const localUserId = currentUser?.uid || currentUser?.id;
  const seen = new Map();

  participants.forEach((p) => {
    const key = p.socketId || p.id;
    if (key && !seen.has(key)) seen.set(key, p);
  });

  const tiles = Array.from(seen.values()).map((p) => {
    const isMe = (socketId && p.socketId === socketId) || (localUserId && p.id === localUserId);

    const participant = {
      ...p,
      isMuted: isMe ? isMuted : p.isMuted,
      isVideoOff: isMe ? isVideoOff : p.isVideoOff,
      isScreenSharing: isMe ? isScreenSharing : p.isScreenSharing,
    };

    const stream = isMe
      ? isScreenSharing
        ? screenStream || localStream
        : localStream
      : remoteStreams[p.socketId] || remoteStreams[p.id] || null;

    return { key: p.socketId || p.id, participant, stream, isLocal: isMe };
  });

  if (tiles.length === 0) {
    tiles.push({
      key: localUserId || 'local',
      participant: { id: localUserId, name: currentUser?.name || 'You', isMuted, isVideoOff, isScreenSharing },
      stream: isScreenSharing ? screenStream || localStream : localStream,
      isLocal: true,
    });
  }

  return (
    <div
      className="w-full h-full flex flex-col bg-[var(--card-bg)] text-[var(--text-primary)] overflow-hidden border border-[var(--border-color)]"
      style={{ borderRadius: 8 }}
    >
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] shrink-0">
        <span className="text-[10px] font-bold text-[var(--text-secondary)] tracking-widest uppercase">
          Participants ({tiles.length})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {tiles.map((tile) => {
          const isSpeaking = activeSpeakerId === 'local'
            ? tile.isLocal
            : activeSpeakerId === tile.key ||
              activeSpeakerId === tile.participant?.socketId ||
              activeSpeakerId === tile.participant?.id;

          return (
            <ParticipantTile
              key={tile.key}
              participant={tile.participant}
              stream={tile.stream}
              isLocal={tile.isLocal}
              isActiveSpeaker={Boolean(isSpeaking)}
              reactions={reactions}
              isFocused={focusedStreamPeerId === tile.key}
              onFocusStream={onFocusStream}
            />
          );
        })}
      </div>
    </div>
  );
}
