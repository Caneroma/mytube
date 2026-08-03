import React, { useState } from 'react';
import axiosInstance from '../lib/axiosInstance';
import { X, Upload } from 'lucide-react';

export default function UploadDialog({ isOpen, onClose }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [thumbnailFile, setThumbnailFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!videoFile) {
      setError('Please select a video file.');
      return;
    }

    setLoading(true);
    setError('');
    setProgress(0);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('video', videoFile);
    if (thumbnailFile) {
      formData.append('thumbnail', thumbnailFile);
    }

    try {
      await axiosInstance.post('/api/videos', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setProgress(percentCompleted);
        },
      });
      onClose();
      window.location.reload();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to upload video');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4 transition-opacity">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">Upload Video</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && <div className="mb-4 text-red-600 text-xs bg-red-50 border border-red-100 p-3 rounded-xl">{error}</div>}
          
          {!videoFile ? (
            <div className="flex flex-col items-center justify-center py-16 border-2 border-dashed border-gray-300 rounded-2xl bg-gray-50/50">
              <div className="bg-blue-50 p-5 rounded-full mb-4">
                <Upload className="w-10 h-10 text-blue-600" />
              </div>
              <p className="text-lg font-bold text-gray-900 mb-1">Select video to upload</p>
              <p className="text-xs text-gray-500 mb-6">Your video will be published to your channel.</p>
              <label className="bg-blue-600 text-white px-6 py-2.5 rounded-full font-semibold text-sm cursor-pointer hover:bg-blue-700 transition-colors shadow-sm">
                Select File
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files[0]) {
                      setVideoFile(e.target.files[0]);
                      setTitle(e.target.files[0].name.replace(/\.[^/.]+$/, ""));
                    }
                  }}
                />
              </label>
            </div>
          ) : (
            <form id="upload-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Title (required)</label>
                <input
                  type="text"
                  required
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all bg-gray-50/50"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description</label>
                <textarea
                  rows={4}
                  className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all bg-gray-50/50 resize-none"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell viewers about your video..."
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Thumbnail (Optional)</label>
                <p className="text-xs text-gray-500 mb-2">Select a picture. If left empty, the 1st frame of your video will be used.</p>
                <input
                  type="file"
                  accept="image/*"
                  className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                  onChange={(e) => setThumbnailFile(e.target.files[0])}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Selected Video</label>
                <div className="text-xs bg-gray-100 p-3 rounded-xl border border-gray-200 truncate flex justify-between items-center">
                  <span className="font-medium text-gray-800 truncate">{videoFile.name}</span>
                  <button type="button" onClick={() => setVideoFile(null)} className="text-red-600 font-semibold hover:underline shrink-0 ml-2">Change</button>
                </div>
              </div>
            </form>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex justify-between items-center bg-gray-50/50">
          <div className="w-1/2">
            {loading && (
              <div className="flex items-center gap-3 text-xs font-semibold text-gray-700">
                <div className="flex-1 bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div className="bg-blue-600 h-2 rounded-full transition-all duration-200" style={{ width: `${progress}%` }}></div>
                </div>
                <span>{progress}%</span>
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 text-gray-700 hover:bg-gray-200/70 rounded-full font-semibold text-sm transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="upload-form"
              disabled={loading || !videoFile || !title.trim()}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-full font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {loading ? 'Uploading...' : 'Upload'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
