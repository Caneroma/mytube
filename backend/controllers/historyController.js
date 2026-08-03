import { supabase } from '../lib/supabase.js';

const getUser = async (firebaseUid) => {
  const { data } = await supabase.from('users').select('id').eq('firebase_uid', firebaseUid).maybeSingle();
  return data;
};

export const addToHistory = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const video_id = req.params.videoId;
    const user_id = user.id;

    const { data: video } = await supabase.from('videos').select('views').eq('id', video_id).maybeSingle();
    if (video) {
      await supabase.from('videos').update({ views: (video.views || 0) + 1 }).eq('id', video_id);
    }

    const { error } = await supabase
      .from('history')
      .insert([{ user_id, video_id }]);
      
    if (error) throw error;
    res.json({ success: true });
  } catch (error) {
    console.error('addToHistory error:', error);
    res.status(500).json({ error: error.message || 'Failed to add to history' });
  }
};

export const getHistory = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user || user.id !== req.params.userId) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const { data, error } = await supabase
      .from('history')
      .select('*, videos(*, users(*))')
      .eq('user_id', req.params.userId)
      .order('watched_at', { ascending: false });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('history')
        .select('*, videos(*)')
        .eq('user_id', req.params.userId)
        .order('watched_at', { ascending: false });
      if (plainErr) throw plainErr;
      return res.json((plainData || []).map(h => h.videos).filter(Boolean));
    }

    res.json((data || []).map(h => h.videos).filter(Boolean));
  } catch (error) {
    console.error('getHistory error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch history' });
  }
};

export const clearHistory = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { error } = await supabase
      .from('history')
      .delete()
      .eq('user_id', user.id);

    if (error) throw error;
    res.json({ message: 'History cleared' });
  } catch (error) {
    console.error('clearHistory error:', error);
    res.status(500).json({ error: error.message || 'Failed to clear history' });
  }
};
