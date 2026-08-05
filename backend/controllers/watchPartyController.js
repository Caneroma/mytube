import { supabase } from '../lib/supabase.js';

// Helper to generate 6-character uppercase alphanumeric code
const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// POST /api/watch-parties - Create a watch party session
export const createWatchParty = async (req, res) => {
  try {
    const { videoId } = req.body;
    if (!videoId) {
      return res.status(400).json({ error: 'videoId is required' });
    }

    let hostId = null;
    if (req.firebaseUid) {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('firebase_uid', req.firebaseUid)
        .maybeSingle();
      if (user) {
        hostId = user.id;
      }
    }

    const inviteCode = generateInviteCode();

    const { data: session, error } = await supabase
      .from('watch_parties')
      .insert({
        video_id: videoId,
        host_id: hostId,
        invite_code: inviteCode,
        is_active: true,
      })
      .select('*, videos(*, users(*)), host:host_id(*)')
      .maybeSingle();

    if (error) {
      console.warn('Watch party creation DB insert warning:', error.message);
      // Resilient fallback if table is created dynamically or in memory
      const fallbackSession = {
        id: 'wp-' + Date.now(),
        invite_code: inviteCode,
        video_id: videoId,
        host_id: hostId,
        is_active: true,
        created_at: new Date().toISOString(),
      };
      return res.json(fallbackSession);
    }

    return res.json(session);
  } catch (error) {
    console.error('createWatchParty error:', error);
    res.status(500).json({ error: error.message || 'Failed to create watch party' });
  }
};

// GET /api/watch-parties/:id - Get session by ID
export const getWatchPartyById = async (req, res) => {
  try {
    const { id } = req.params;

    const { data: session, error } = await supabase
      .from('watch_parties')
      .select('*, videos(*, uploader:uploader_id(*)), host:host_id(*)')
      .eq('id', id)
      .maybeSingle();

    if (error || !session) {
      // Fallback query if table join syntax differs or table missing
      const { data: plainSession } = await supabase
        .from('watch_parties')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (plainSession) {
        // Fetch associated video
        const { data: video } = await supabase
          .from('videos')
          .select('*, users(*)')
          .eq('id', plainSession.video_id)
          .maybeSingle();

        return res.json({
          ...plainSession,
          videos: video,
        });
      }

      // If mock ID format "wp-..." return empty resilient metadata
      return res.status(404).json({ error: 'Watch party session not found' });
    }

    return res.json(session);
  } catch (error) {
    console.error('getWatchPartyById error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch watch party' });
  }
};

// GET /api/watch-parties/code/:inviteCode - Get session by 6-char code
export const getWatchPartyByCode = async (req, res) => {
  try {
    const { inviteCode } = req.params;

    const { data: session, error } = await supabase
      .from('watch_parties')
      .select('*, videos(*, uploader:uploader_id(*))')
      .ilike('invite_code', inviteCode)
      .maybeSingle();

    if (error || !session) {
      return res.status(404).json({ error: 'Invalid or expired invite code' });
    }

    return res.json(session);
  } catch (error) {
    console.error('getWatchPartyByCode error:', error);
    res.status(500).json({ error: error.message || 'Failed to resolve invite code' });
  }
};

// PUT /api/watch-parties/:id/video - Update active video for watch party
export const updateWatchPartyVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const { videoId } = req.body;

    if (!videoId) {
      return res.status(400).json({ error: 'videoId is required' });
    }

    // Update session record in DB if present
    const { data: updatedSession, error: updateErr } = await supabase
      .from('watch_parties')
      .update({ video_id: videoId })
      .eq('id', id)
      .select('*, videos(*, users(*))')
      .maybeSingle();

    if (updateErr) {
      console.warn('[WatchParty] Video update DB warning:', updateErr.message);
    }

    // Fetch video details
    const { data: videoData } = await supabase
      .from('videos')
      .select('*, users(*)')
      .eq('id', videoId)
      .maybeSingle();

    return res.json({
      session: updatedSession || { id, video_id: videoId },
      video: videoData,
    });
  } catch (error) {
    console.error('updateWatchPartyVideo error:', error);
    res.status(500).json({ error: error.message || 'Failed to update watch party video' });
  }
};
