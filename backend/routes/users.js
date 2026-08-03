import express from 'express';
import { supabase } from '../lib/supabase.js';

const router = express.Router();

// GET /api/users/:id — fetch a user's public profile + their videos (used by channel page)
router.get('/:id', async (req, res) => {
  try {
    const { data: channel, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();

    if (userError) throw userError;
    if (!channel) return res.status(404).json({ error: 'Channel not found' });

    const { data: videos, error: videoError } = await supabase
      .from('videos')
      .select('*')
      .eq('uploader_id', req.params.id)
      .order('created_at', { ascending: false });

    if (videoError) throw videoError;

    res.json({ channel, videos: videos || [] });
  } catch (error) {
    console.error('getChannel error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch channel' });
  }
});

export default router;
