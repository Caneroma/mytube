import { supabase } from '../lib/supabase.js';

const getUser = async (firebaseUid) => {
  const { data } = await supabase.from('users').select('id').eq('firebase_uid', firebaseUid).maybeSingle();
  return data;
};

export const toggleWatchLater = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const video_id = req.params.videoId;
    const user_id = user.id;

    const { data: existingEntry } = await supabase
      .from('watch_later')
      .select('*')
      .eq('user_id', user_id)
      .eq('video_id', video_id)
      .maybeSingle();

    if (existingEntry) {
      await supabase.from('watch_later').delete().eq('id', existingEntry.id);
      return res.json({ inList: false });
    } else {
      await supabase.from('watch_later').insert([{ user_id, video_id }]);
      return res.json({ inList: true });
    }
  } catch (error) {
    console.error('toggleWatchLater error:', error);
    res.status(500).json({ error: error.message || 'Failed to toggle watch later' });
  }
};

export const getWatchLaterVideos = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('watch_later')
      .select('*, videos(*, users(*))')
      .eq('user_id', req.params.userId)
      .order('created_at', { ascending: false });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('watch_later')
        .select('*, videos(*)')
        .eq('user_id', req.params.userId)
        .order('created_at', { ascending: false });
      if (plainErr) throw plainErr;
      return res.json((plainData || []).map(wl => wl.videos).filter(Boolean));
    }

    res.json((data || []).map(wl => wl.videos).filter(Boolean));
  } catch (error) {
    console.error('getWatchLaterVideos error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch watch later' });
  }
};

export const checkWatchLater = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { data } = await supabase
      .from('watch_later')
      .select('*')
      .eq('user_id', user.id)
      .eq('video_id', req.params.videoId)
      .maybeSingle();

    res.json({ inList: !!data });
  } catch (error) {
    console.error('checkWatchLater error:', error);
    res.status(500).json({ error: error.message || 'Failed to check watch later' });
  }
};
