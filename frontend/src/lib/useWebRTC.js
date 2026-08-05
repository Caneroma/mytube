import { useEffect, useRef, useState, useCallback } from 'react';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    ...(process.env.NEXT_PUBLIC_TURN_URL
      ? [
          {
            urls: process.env.NEXT_PUBLIC_TURN_URL,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME || '',
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL || '',
          },
        ]
      : [
          {
            urls: 'turn:openrelay.metered.ca:80',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
          {
            urls: 'turn:openrelay.metered.ca:443',
            username: 'openrelayproject',
            credential: 'openrelayproject',
          },
        ]),
  ],
};

// Robust helper to locate the video RTCRtpSender across browsers
function getVideoSender(pc) {
  if (!pc) return null;
  const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
  if (transceivers[1]?.sender) return transceivers[1].sender;
  const byKind = transceivers.find(
    (t) => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video'
  );
  if (byKind?.sender) return byKind.sender;
  const senders = pc.getSenders();
  const byTrack = senders.find((s) => s.track?.kind === 'video');
  if (byTrack) return byTrack;
  return senders[1] || null;
}

export function useWebRTC(roomId, currentUser, sendSignal, registerSignalHandler, socketIdRef) {
  const [localStream, setLocalStream]       = useState(null);
  const [screenStream, setScreenStream]     = useState(null);
  const [remoteStreams, setRemoteStreams]    = useState({});
  const [isMuted, setIsMuted]               = useState(true);
  const [isVideoOff, setIsVideoOff]         = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [activeSpeakerId, setActiveSpeakerId] = useState(null);

  const peerConnections   = useRef({});
  const pendingCandidates = useRef({});
  const makingOffer       = useRef({});
  const localStreamRef    = useRef(null);
  const screenStreamRef   = useRef(null);
  const audioContextRef   = useRef(null);

  // ─── Local Media ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;

    async function initMedia() {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (mounted) setIsVideoOff(true);
      } catch (err) {
        console.warn('[WebRTC] Cannot access mic:', err.message);
        if (mounted) { setIsVideoOff(true); setIsMuted(true); }
        return;
      }

      if (!mounted) { stream.getTracks().forEach(t => t.stop()); return; }
      stream.getAudioTracks().forEach(t => { t.enabled = false; }); // default muted
      localStreamRef.current = stream;
      setLocalStream(stream);
      setupAudioAnalyzer(stream, 'local');
    }

    initMedia();

    return () => {
      mounted = false;
      localStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      Object.values(peerConnections.current).forEach(pc => pc.close());
      peerConnections.current = {};
      pendingCandidates.current = {};
      makingOffer.current = {};
      audioContextRef.current?.close();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Active Speaker Detection ─────────────────────────────────────────────────
  const audioAnalyzersRef = useRef({});

  const setupAudioAnalyzer = useCallback((stream, speakerId) => {
    if (!stream || !speakerId) return;
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    try {
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      // Disconnect previous node for same speaker if replacing stream
      if (audioAnalyzersRef.current[speakerId]) {
        try { audioAnalyzersRef.current[speakerId].src.disconnect(); } catch {}
      }

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      src.connect(analyser);

      audioAnalyzersRef.current[speakerId] = { src, analyser };

      const buf = new Uint8Array(analyser.frequencyBinCount);
      let silenceTimer = null;

      const tick = () => {
        if (!audioAnalyzersRef.current[speakerId]) return;
        analyser.getByteFrequencyData(buf);
        const sum = buf.reduce((a, b) => a + b, 0);
        const avg = sum / buf.length;

        // Only count microphone speech, ignore system audio from screen shares
        const isScreenAudio =
          audioTrack.label?.toLowerCase().includes('screen') ||
          audioTrack.label?.toLowerCase().includes('system') ||
          audioTrack.label?.toLowerCase().includes('tab') ||
          audioTrack.label?.toLowerCase().includes('display');

        if (avg > 14 && audioTrack.enabled && !audioTrack.muted && !isScreenAudio) {
          if (silenceTimer) {
            clearTimeout(silenceTimer);
            silenceTimer = null;
          }
          setActiveSpeakerId(speakerId);
        } else {
          if (!silenceTimer) {
            silenceTimer = setTimeout(() => {
              setActiveSpeakerId((prev) => (prev === speakerId ? null : prev));
              silenceTimer = null;
            }, 450);
          }
        }
        requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      console.warn('[WebRTC] Analyzer error:', e.message);
    }
  }, []);

  // ─── Toggle Controls ──────────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    const s = localStreamRef.current;
    if (!s) return;
    s.getAudioTracks().forEach(t => { t.enabled = !t.enabled; });
    setIsMuted(p => !p);
  }, []);

  const toggleVideo = useCallback(async () => {
    const s = localStreamRef.current;
    if (!s) return;

    const videoTracks = s.getVideoTracks();
    if (videoTracks.length > 0) {
      // Toggle existing video track
      const nextState = !isVideoOff;
      videoTracks.forEach((t) => { t.enabled = !nextState; });
      setIsVideoOff(nextState);
    } else {
      // Dynamic camera acquisition if initial setup was audio-only
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        const camTrack = camStream.getVideoTracks()[0];
        if (camTrack) {
          s.addTrack(camTrack);
          Object.values(peerConnections.current).forEach((pc) => {
            const videoSender = getVideoSender(pc);
            if (videoSender) videoSender.replaceTrack(camTrack);
          });
          setIsVideoOff(false);
          setLocalStream(new MediaStream(s.getTracks()));
        }
      } catch (err) {
        console.warn('[WebRTC] Dynamic camera acquisition failed:', err.message);
      }
    }
  }, [isVideoOff]);

  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      // Stop screen share
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      screenStreamRef.current = null;
      setScreenStream(null);
      setIsScreenSharing(false);

      // Restore camera & mic tracks in all PCs & renegotiate
      const cam = localStreamRef.current?.getVideoTracks()[0];
      const mic = localStreamRef.current?.getAudioTracks()[0];
      for (const [peerId, pc] of Object.entries(peerConnections.current)) {
        const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
        const audioTransceiver = transceivers[0] || transceivers.find(t => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio');
        const videoSender = getVideoSender(pc);
        if (videoSender) await videoSender.replaceTrack(cam || null);
        if (audioTransceiver?.sender && mic) await audioTransceiver.sender.replaceTrack(mic);
        if (pc.signalingState === 'stable') {
          try {
            makingOffer.current[peerId] = true;
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal(peerId, 'offer', offer);
          } catch (e) {
            makingOffer.current[peerId] = false;
          }
        }
      }
    } else {
      try {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        screenStreamRef.current = display;
        const screenTrack = display.getVideoTracks()[0];
        const screenAudioTrack = display.getAudioTracks()[0];

        // Swap video and system audio track on existing transceivers & renegotiate
        for (const [peerId, pc] of Object.entries(peerConnections.current)) {
          const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
          const audioTransceiver = transceivers[0] || transceivers.find(t => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio');
          const videoTransceiver = transceivers[1] || transceivers.find(t => t.receiver?.track?.kind === 'video' || t.sender?.track?.kind === 'video');

          if (videoTransceiver) {
            videoTransceiver.direction = 'sendrecv';
            if (videoTransceiver.sender) await videoTransceiver.sender.replaceTrack(screenTrack);
          } else {
            const videoSender = getVideoSender(pc);
            if (videoSender) await videoSender.replaceTrack(screenTrack);
          }

          if (screenAudioTrack && audioTransceiver?.sender) {
            screenAudioTrack.enabled = true;
            await audioTransceiver.sender.replaceTrack(screenAudioTrack);
          }

          if (pc.signalingState === 'stable') {
            try {
              makingOffer.current[peerId] = true;
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendSignal(peerId, 'offer', offer);
            } catch (e) {
              makingOffer.current[peerId] = false;
            }
          }
        }

        // Auto-stop when user closes browser share dialog
        screenTrack.onended = async () => {
          screenStreamRef.current = null;
          setScreenStream(null);
          setIsScreenSharing(false);
          const cam = localStreamRef.current?.getVideoTracks()[0];
          const mic = localStreamRef.current?.getAudioTracks()[0];
          for (const [peerId, pc] of Object.entries(peerConnections.current)) {
            const transceivers = pc.getTransceivers ? pc.getTransceivers() : [];
            const audioTransceiver = transceivers[0] || transceivers.find(t => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio');
            const videoSender = getVideoSender(pc);
            if (videoSender) await videoSender.replaceTrack(cam || null);
            if (audioTransceiver?.sender && mic) await audioTransceiver.sender.replaceTrack(mic);
            if (pc.signalingState === 'stable') {
              try {
                makingOffer.current[peerId] = true;
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                sendSignal(peerId, 'offer', offer);
              } catch (e) {
                makingOffer.current[peerId] = false;
              }
            }
          }
        };

        setScreenStream(display);
        setIsScreenSharing(true);
      } catch (err) {
        console.warn('[WebRTC] Screen share canceled:', err.message);
      }
    }
  }, [isScreenSharing, sendSignal]);

  // ─── Get or Create Peer Connection ───────────────────────────────────────────
  const getOrCreatePC = useCallback((peerId) => {
    if (peerConnections.current[peerId]) return peerConnections.current[peerId];

    console.log('[WebRTC] Creating PC for:', peerId);
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnections.current[peerId] = pc;

    // ── FIXED SDP M-LINE ORDERING (Audio = Section 0, Video = Section 1) ──
    const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' });
    const videoTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' });

    // Attach local tracks if ready
    const stream = localStreamRef.current;
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      const videoTrack = stream.getVideoTracks()[0];
      if (audioTrack) audioTransceiver.sender.replaceTrack(audioTrack);
      if (videoTrack) videoTransceiver.sender.replaceTrack(videoTrack);
    }

    // ICE candidates
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) sendSignal(peerId, 'ice-candidate', candidate);
    };

    pc.oniceconnectionstatechange = async () => {
      console.log(`[WebRTC] ICE [${peerId}]:`, pc.iceConnectionState);
      if (pc.iceConnectionState === 'failed') {
        console.log(`[WebRTC] ICE failed for ${peerId}, restarting ICE & renegotiating offer...`);
        try {
          pc.restartIce();
          makingOffer.current[peerId] = true;
          const offer = await pc.createOffer({ iceRestart: true });
          await pc.setLocalDescription(offer);
          sendSignal(peerId, 'offer', offer);
        } catch (err) {
          makingOffer.current[peerId] = false;
          console.warn(`[WebRTC] ICE restart offer error for ${peerId}:`, err.message);
        }
      }
    };

    pc.onsignalingstatechange = () =>
      console.log(`[WebRTC] Signaling [${peerId}]:`, pc.signalingState);

    pc.onconnectionstatechange = () =>
      console.log(`[WebRTC] Connection [${peerId}]:`, pc.connectionState);

    // Incoming remote tracks — ALWAYS create a NEW MediaStream reference to trigger React re-renders!
    pc.ontrack = ({ track, streams }) => {
      console.log('[WebRTC] ontrack', track.kind, 'from:', peerId, '| track ID:', track.id);

      setRemoteStreams(prev => {
        const existing = prev[peerId];
        let nextStream;
        if (existing) {
          const remainingTracks = existing.getTracks().filter(t => t.kind !== track.kind && t.readyState === 'live');
          nextStream = new MediaStream([...remainingTracks, track]);
        } else {
          nextStream = streams?.[0] ? new MediaStream(streams[0].getTracks()) : new MediaStream([track]);
        }
        
        if (nextStream.getAudioTracks().length > 0) {
          setupAudioAnalyzer(nextStream, peerId);
        }

        return { ...prev, [peerId]: nextStream };
      });

      track.onended = () => {
        console.log('[WebRTC] Remote track ended:', track.kind, 'from:', peerId);
        setRemoteStreams(prev => {
          const existing = prev[peerId];
          if (!existing) return prev;
          const remainingTracks = existing.getTracks().filter(t => t.id !== track.id && t.readyState === 'live');
          if (remainingTracks.length === 0) {
            const copy = { ...prev };
            delete copy[peerId];
            return copy;
          }
          return { ...prev, [peerId]: new MediaStream(remainingTracks) };
        });
      };
    };

    return pc;
  }, [sendSignal]);

  // ─── Perfect Negotiation Signal Handler ──────────────────────────────────────
  const handleIncomingSignal = useCallback(async ({ senderId, senderSocketId, signalType, data }) => {
    const peerId = senderSocketId || senderId;
    if (!peerId) return;
    const myId = socketIdRef?.current;
    if (myId && peerId === myId) return;

    const polite = !myId || myId > peerId;
    console.log(`[WebRTC] Signal "${signalType}" from ${peerId} | polite=${polite}`);

    try {
      const pc = getOrCreatePC(peerId);

      if (signalType === 'offer') {
        const collision = makingOffer.current[peerId] || pc.signalingState !== 'stable';

        if (collision) {
          if (!polite) {
            console.log('[WebRTC] Glare: impolite ignoring offer from', peerId);
            return;
          }
          console.log('[WebRTC] Glare: polite rolling back for', peerId);
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {}
          makingOffer.current[peerId] = false;
        }

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data));
        } catch (sdpErr) {
          if (
            sdpErr.message?.includes('m-lines') ||
            sdpErr.message?.includes('order') ||
            sdpErr.message?.includes('state')
          ) {
            console.warn('[WebRTC] SDP m-line mismatch detected. Recreating PeerConnection for:', peerId);
            try { pc.close(); } catch {}
            delete peerConnections.current[peerId];
            const freshPC = getOrCreatePC(peerId);
            await freshPC.setRemoteDescription(new RTCSessionDescription(data));
            const answer = await freshPC.createAnswer();
            await freshPC.setLocalDescription(answer);
            sendSignal(peerId, 'answer', answer);
            return;
          }
          throw sdpErr;
        }

        for (const c of pendingCandidates.current[peerId] || []) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(e =>
            console.warn('[WebRTC] Queued ICE flush error:', e.message)
          );
        }
        pendingCandidates.current[peerId] = [];

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal(peerId, 'answer', answer);

      } else if (signalType === 'answer') {
        if (pc.signalingState !== 'have-local-offer') {
          console.log(`[WebRTC] Ignoring redundant answer for ${peerId} in state: ${pc.signalingState}`);
          makingOffer.current[peerId] = false;
          return;
        }
        await pc.setRemoteDescription(new RTCSessionDescription(data));
        makingOffer.current[peerId] = false;

        for (const c of pendingCandidates.current[peerId] || []) {
          await pc.addIceCandidate(new RTCIceCandidate(c)).catch(e =>
            console.warn('[WebRTC] Queued ICE flush error:', e.message)
          );
        }
        pendingCandidates.current[peerId] = [];

      } else if (signalType === 'ice-candidate') {
        if (pc.remoteDescription?.type) {
          await pc.addIceCandidate(new RTCIceCandidate(data)).catch(e =>
            console.warn('[WebRTC] ICE candidate error:', e.message)
          );
        } else {
          if (!pendingCandidates.current[peerId]) pendingCandidates.current[peerId] = [];
          pendingCandidates.current[peerId].push(data);
        }
      }
    } catch (e) {
      console.error('[WebRTC] handleIncomingSignal error:', e.message, '| signal:', signalType, '| from:', peerId);
    }
  }, [getOrCreatePC, sendSignal, socketIdRef]);

  useEffect(() => {
    registerSignalHandler(handleIncomingSignal);
  }, [registerSignalHandler, handleIncomingSignal]);

  // ─── Initiate Call with Peer ──────────────────────────────────────────────────
  const initCallWithPeer = useCallback(async (peerId) => {
    if (!peerId) return;
    const myId = socketIdRef?.current;
    if (myId && peerId === myId) return;

    if (makingOffer.current[peerId]) return;

    const pc = getOrCreatePC(peerId);
    if (pc.signalingState !== 'stable') {
      console.log('[WebRTC] Skipping offer for', peerId, 'in state:', pc.signalingState);
      return;
    }

    try {
      console.log('[WebRTC] Creating initial offer for:', peerId);
      makingOffer.current[peerId] = true;
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });

      // Guard against signaling state changes during async createOffer execution
      if (pc.signalingState !== 'stable') {
        console.log(`[WebRTC] State changed to "${pc.signalingState}" during offer creation for ${peerId} — skipping setLocalDescription.`);
        makingOffer.current[peerId] = false;
        return;
      }

      await pc.setLocalDescription(offer);
      sendSignal(peerId, 'offer', offer);
    } catch (e) {
      makingOffer.current[peerId] = false;
      console.warn('[WebRTC] initCallWithPeer offer skipped:', e.message);
    }
  }, [getOrCreatePC, sendSignal, socketIdRef]);

  // ─── Retroactively attach local tracks if localStream arrives after PC creation ─
  useEffect(() => {
    if (!localStream) return;
    const audioTrack = localStream.getAudioTracks()[0];
    const videoTrack = localStream.getVideoTracks()[0];

    Object.entries(peerConnections.current).forEach(([peerId, pc]) => {
      if (pc.signalingState === 'closed') return;
      const videoSender = getVideoSender(pc);
      const senders = pc.getSenders();
      const audioSender = senders.find(s => s.track?.kind === 'audio') || senders[0];

      if (audioSender && audioTrack) audioSender.replaceTrack(audioTrack);
      if (videoSender && videoTrack && !screenStreamRef.current) videoSender.replaceTrack(videoTrack);
    });
  }, [localStream]);

  return {
    localStream,
    screenStream,
    remoteStreams,
    isMuted,
    isVideoOff,
    isScreenSharing,
    activeSpeakerId,
    toggleMute,
    toggleVideo,
    toggleScreenShare,
    initCallWithPeer,
  };
}
