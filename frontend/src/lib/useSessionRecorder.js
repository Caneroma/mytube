import { useState, useRef, useCallback } from 'react';

export function useSessionRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedTime, setRecordedTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);

  const startRecording = useCallback((streamToRecord) => {
    if (!streamToRecord) {
      alert('No video/audio stream available to record.');
      return;
    }

    try {
      recordedChunksRef.current = [];
      const options = { mimeType: 'video/webm;codecs=vp9,opus' };
      let mediaRecorder;

      if (MediaRecorder.isTypeSupported(options.mimeType)) {
        mediaRecorder = new MediaRecorder(streamToRecord, options);
      } else {
        mediaRecorder = new MediaRecorder(streamToRecord);
      }

      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `watch-party-recording-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
        }, 100);
      };

      mediaRecorder.start(1000); // collect 1s chunks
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
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isRecording]);

  const toggleRecording = useCallback((streamToRecord) => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording(streamToRecord);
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
