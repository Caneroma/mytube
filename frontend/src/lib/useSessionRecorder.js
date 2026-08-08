import { useState, useRef, useCallback } from 'react';

export function useSessionRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedTime, setRecordedTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);

  const startRecording = useCallback(async (videoStreamOrEl, micStreams = []) => {
    try {
      recordedChunksRef.current = [];

      // 1. Resolve Video Track
      let videoTrack = null;
      const targetEl = videoStreamOrEl?.videoElement || videoStreamOrEl?.current || videoStreamOrEl;

      if (targetEl && typeof targetEl.captureStream === 'function') {
        try {
          const captured = targetEl.captureStream();
          videoTrack = captured.getVideoTracks()[0];
        } catch (e) {
          console.warn('[Recorder] Video capture error:', e.message);
        }
      } else if (targetEl instanceof MediaStream) {
        videoTrack = targetEl.getVideoTracks()[0];
      }

      // Fallback: If CORS or element capture unavailable, prompt simple tab/screen capture
      if (!videoTrack && typeof navigator !== 'undefined' && navigator.mediaDevices?.getDisplayMedia) {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        videoTrack = displayStream.getVideoTracks()[0];
      }

      if (!videoTrack) {
        alert('No video stream available to record.');
        return;
      }

      // 2. Gather All Live Audio Tracks (Watch Party Movie Audio + Microphones)
      const audioTracks = [];
      const streamsToGather = [targetEl, ...micStreams].filter(Boolean);

      streamsToGather.forEach((s) => {
        if (s instanceof MediaStream) {
          s.getAudioTracks().forEach((t) => {
            if (t.readyState === 'live' && !audioTracks.includes(t)) {
              audioTracks.push(t);
            }
          });
        }
      });

      // 3. Create Simple Combined Stream
      const combinedTracks = [videoTrack, ...audioTracks];
      const finalStream = new MediaStream(combinedTracks);

      // 4. Select Best Native Supported MIME Type (Prioritizing Universal AAC Audio over Opus)
      const candidateTypes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=h264,aac',
        'video/mp4',
        'video/webm;codecs=vp8,vorbis',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];

      let mimeType = '';
      for (const type of candidateTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          mimeType = type;
          break;
        }
      }

      const mediaRecorder = new MediaRecorder(finalStream, mimeType ? { mimeType } : {});
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const isMp4 = mimeType.includes('mp4');
        const ext = isMp4 ? 'mp4' : 'webm';
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `watch-party-recording-${Date.now()}.${ext}`;
        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 100);
      };

      // Continuous start (no timeslicing fragmentation, ensures smooth duration & seeking)
      mediaRecorder.start();
      setIsRecording(true);
      setRecordedTime(0);

      timerRef.current = setInterval(() => {
        setRecordedTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Failed to start session recording:', err);
      alert('Could not start recording session: ' + err.message);
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, []);

  const toggleRecording = useCallback((videoStreamOrEl, micStreams = []) => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording(videoStreamOrEl, micStreams);
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    recordedTime,
    startRecording,
    stopRecording,
    toggleRecording,
  };
}
