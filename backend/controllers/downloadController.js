import { supabase } from '../lib/supabase.js';

const QUOTA = { free: 1, bronze: 5, silver: 15, gold: Infinity };

export const getQuotaStatus = async (req, res) => {
  try {
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, subscription_plan')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (userError || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const plan = user.subscription_plan || 'free';
    const limit = QUOTA[plan] ?? 1;

    if (plan === 'gold') {
      return res.json({ used: 0, limit: null, plan: 'gold' });
    }

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: rows, error: countError } = await supabase
      .from('video_downloads')
      .select('video_id')
      .eq('user_id', user.id)
      .gte('downloaded_at', twentyFourHoursAgo);

    if (countError) {
      console.warn('Download quota count warning:', countError.message);
    }

    const uniqueVideoIds = new Set(rows?.map((r) => r.video_id) || []);

    res.json({
      used: uniqueVideoIds.size,
      limit,
      plan,
    });
  } catch (error) {
    console.error('Get quota status error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch quota status' });
  }
};

export const getMyDownloads = async (req, res) => {
  try {
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (userError || !user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { data: downloads, error: downloadsError } = await supabase
      .from('video_downloads')
      .select(`
        id,
        downloaded_at,
        video:video_id (
          id,
          title,
          description,
          filename,
          filepath,
          thumbnail_path,
          views,
          created_at,
          uploader_id,
          users (
            id,
            name,
            channel_name,
            avatar_url
          )
        )
      `)
      .eq('user_id', user.id)
      .order('downloaded_at', { ascending: false });

    if (downloadsError) {
      console.warn('Get downloads error:', downloadsError.message);
      return res.json([]);
    }

    res.json(downloads || []);
  } catch (error) {
    console.error('Get my downloads error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch download history' });
  }
};

export const requestDownload = async (req, res) => {
  try {
    const { videoId } = req.params;

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, subscription_plan')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (userError || !user) {
      return res.status(404).json({ error: 'User record not found' });
    }

    const plan = user.subscription_plan || 'free';
    const limit = QUOTA[plan] ?? 1;

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Get all downloads for user in the 24-hour window
    const { data: recentDownloads, error: recentErr } = await supabase
      .from('video_downloads')
      .select('video_id')
      .eq('user_id', user.id)
      .gte('downloaded_at', twentyFourHoursAgo);

    if (recentErr) {
      console.warn('Recent downloads query warning:', recentErr.message);
    }

    const uniqueVideoIds = new Set(recentDownloads?.map((r) => r.video_id) || []);
    const isReDownload = uniqueVideoIds.has(videoId);

    // Only enforce unique quota if downloading a NEW unique video
    if (plan !== 'gold' && !isReDownload) {
      if (uniqueVideoIds.size >= limit) {
        return res.status(403).json({
          error: `Daily limit of ${limit} unique video download(s) reached for ${plan.toUpperCase()} plan`,
          code: 'QUOTA_EXCEEDED',
          limit,
          plan,
          used: uniqueVideoIds.size,
        });
      }
    }

    // Fetch Video Details
    const { data: video, error: videoError } = await supabase
      .from('videos')
      .select('*')
      .eq('id', videoId)
      .maybeSingle();

    if (videoError || !video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'videos_mytube';
    const API = process.env.CLIENT_URL || 'http://localhost:5000';
    const safeTitle = (video.title || 'video').replace(/[^a-z0-9_\-\.]/gi, '_');
    const downloadFilename = video.filename || `${safeTitle}.mp4`;

    let downloadUrl = '';

    if (video.filepath.startsWith('http')) {
      if (video.filepath.includes(`/object/public/${bucketName}/`)) {
        const objectPath = video.filepath.split(`/object/public/${bucketName}/`)[1];
        const { data: signedData } = await supabase.storage
          .from(bucketName)
          .createSignedUrl(objectPath, 3600, {
            download: downloadFilename,
          });
        downloadUrl = signedData?.signedUrl || video.filepath;
      } else {
        downloadUrl = video.filepath;
      }
    } else {
      const { data: signedData } = await supabase.storage
        .from(bucketName)
        .createSignedUrl(video.filepath, 3600, {
          download: downloadFilename,
        });
      downloadUrl = signedData?.signedUrl || `${API}/${video.filepath}`;
    }

    // Record the download event log in Supabase
    const { error: insertError } = await supabase
      .from('video_downloads')
      .insert([
        {
          user_id: user.id,
          video_id: videoId,
          downloaded_at: new Date().toISOString(),
        },
      ]);

    if (insertError) {
      console.warn('Record download log warning:', insertError.message);
    }

    res.json({
      downloadUrl,
      filename: downloadFilename,
      title: video.title,
      isReDownload,
    });
  } catch (error) {
    console.error('Request download error:', error);
    res.status(500).json({ error: error.message || 'Failed to process download request' });
  }
};
