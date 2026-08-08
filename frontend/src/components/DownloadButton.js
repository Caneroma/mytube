import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import axiosInstance from '../lib/axiosInstance';
import { useUser } from '../lib/AuthContext';
import QuotaExceededModal from './QuotaExceededModal';

export default function DownloadButton({ videoId, videoTitle }) {
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState(null);

  const handleDownload = async () => {
    if (!user) {
      alert('Please sign in to download videos.');
      return;
    }

    try {
      setLoading(true);
      const res = await axiosInstance.post(`/api/downloads/${videoId}`);
      const { downloadUrl, filename } = res.data;

      if (downloadUrl) {
        const targetFilename = filename || `${videoTitle ? videoTitle.replace(/[^a-z0-9_\-\.]/gi, '_') : 'video'}.mp4`;

        // Attempt Native OS "Save As..." File Location Picker if supported (Chrome/Edge/Opera)
        if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
          try {
            const handle = await window.showSaveFilePicker({
              suggestedName: targetFilename,
              types: [
                {
                  description: 'MP4 Video File',
                  accept: { 'video/mp4': ['.mp4'] },
                },
              ],
            });
            const response = await fetch(downloadUrl);
            const blob = await response.blob();
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            return;
          } catch (pickerErr) {
            if (pickerErr.name === 'AbortError') return; // User cancelled Save As dialog
            console.warn('Save File Picker fallback:', pickerErr);
          }
        }

        // Fallback for browsers without showSaveFilePicker or on picker error
        try {
          const response = await fetch(downloadUrl);
          const blob = await response.blob();
          const blobUrl = URL.createObjectURL(blob);

          const link = document.createElement('a');
          link.href = blobUrl;
          link.download = targetFilename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
        } catch (fetchErr) {
          console.warn('Blob download fallback:', fetchErr);
          window.location.href = downloadUrl;
        }
      }
    } catch (err) {
      console.error('Download request error:', err);
      if (err.response?.data?.code === 'QUOTA_EXCEEDED') {
        setQuotaInfo({
          plan: err.response.data.plan,
          limit: err.response.data.limit,
        });
      } else {
        alert(err.response?.data?.error || 'Failed to initiate download.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={handleDownload}
        disabled={loading}
        className="flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-primary)] font-medium text-sm transition-colors shrink-0 disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        <span>Download</span>
      </button>

      {quotaInfo && (
        <QuotaExceededModal
          quotaInfo={quotaInfo}
          onClose={() => setQuotaInfo(null)}
        />
      )}
    </>
  );
}
