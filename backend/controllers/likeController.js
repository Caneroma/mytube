import { supabase } from '../lib/supabase.js';

const getUser = async (firebaseUid) => {
  const { data } = await supabase.from('users').select('id').eq('firebase_uid', firebaseUid).maybeSingle();
  return data;
};

export const toggleLike = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const video_id = req.params.videoId;
    const user_id = user.id;

    const { data: existingLike } = await supabase
      .from('likes')
      .select('*')
      .eq('user_id', user_id)
      .eq('video_id', video_id)
      .maybeSingle();

    if (existingLike) {
      await supabase.from('likes').delete().eq('id', existingLike.id);
      return res.json({ liked: false });
    } else {
      await supabase.from('likes').insert([{ user_id, video_id }]);
      return res.json({ liked: true });
    }
  } catch (error) {
    console.error('toggleLike error:', error);
    res.status(500).json({ error: error.message || 'Failed to toggle like' });
  }
};

export const getLikedVideos = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('likes')
      .select('*, videos(*, users(*))')
      .eq('user_id', req.params.userId)
      .order('created_at', { ascending: false });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('likes')
        .select('*, videos(*)')
        .eq('user_id', req.params.userId)
        .order('created_at', { ascending: false });
      if (plainErr) throw plainErr;
      return res.json((plainData || []).map(l => l.videos).filter(Boolean));
    }

    res.json((data || []).map(l => l.videos).filter(Boolean));
  } catch (error) {
    console.error('getLikedVideos error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch liked videos' });
  }
};

export const checkLike = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { data } = await supabase
      .from('likes')
      .select('*')
      .eq('user_id', user.id)
      .eq('video_id', req.params.videoId)
      .maybeSingle();

    res.json({ liked: !!data });
  } catch (error) {
    console.error('checkLike error:', error);
    res.status(500).json({ error: error.message || 'Failed to check like' });
  }
};
