import React, { useState, useEffect } from 'react';
import { useUser } from '../lib/AuthContext';
import { X } from 'lucide-react';

export default function ChannelDialog({ isOpen, onClose, mode = 'create' }) {
  const { user, updateChannel } = useUser();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'edit' && user) {
      setName(user.channel_name || '');
      setDescription(user.channel_description || '');
    }
  }, [mode, user]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await updateChannel(name, description);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update channel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-[100] flex items-center justify-center p-4 transition-opacity">
      <div className="bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-4 border-b border-[var(--border-color)] flex justify-between items-center">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{mode === 'create' ? 'Create Channel' : 'Edit Channel'}</h2>
          <button onClick={onClose} className="p-1.5 hover:bg-[var(--bg-secondary)] rounded-full transition-colors text-[var(--text-secondary)]">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {error && <div className="text-red-600 text-xs bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-2.5 rounded-xl">{error}</div>}
          
          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">Channel Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Code with John"
              className="w-full border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all placeholder:text-[var(--text-secondary)]"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-1.5">Description (Optional)</label>
            <textarea
              rows={4}
              placeholder="Tell viewers about your channel..."
              className="w-full border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all resize-none placeholder:text-[var(--text-secondary)]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 mt-4 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-full font-semibold text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="px-6 py-2.5 bg-blue-600 text-white rounded-full font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
            >
              {loading ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
