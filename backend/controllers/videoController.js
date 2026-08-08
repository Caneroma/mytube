import fs from 'fs';
import path from 'path';
import { supabase } from '../lib/supabase.js';
import { ENV } from '../lib/env.js';

export const getAllVideos = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('videos')
      .select('*, users(*)')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('Join query warning, attempting fallback plain select:', error.message);
      const { data: plainData, error: plainErr } = await supabase
        .from('videos')
        .select('*')
        .order('created_at', { ascending: false });

      if (plainErr) throw plainErr;
      return res.json(plainData || []);
    }

    res.json(data || []);
  } catch (error) {
    console.error('getAllVideos error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch videos' });
  }
};

export const getVideoById = async (req, res) => {
  try {
    let { data: video, error } = await supabase
      .from('videos')
      .select('*, users(*)')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) {
      console.warn('getVideoById join warning, fallback:', error.message);
      const { data: plainVideo, error: plainErr } = await supabase
        .from('videos')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();

      if (plainErr) throw plainErr;
      video = plainVideo;
    }

    if (!video) return res.status(404).json({ error: 'Video not found' });

    // Get likes count safely
    let likesCount = 0;
    try {
      const { count } = await supabase
        .from('likes')
        .select('*', { count: 'exact', head: true })
        .eq('video_id', req.params.id);
      likesCount = count || 0;
    } catch (e) {
      console.warn('Likes count fetch warning:', e.message);
    }

    // Get related videos safely
    let related = [];
    try {
      const { data: relData } = await supabase
        .from('videos')
        .select('*, users(*)')
        .neq('id', req.params.id)
        .order('created_at', { ascending: false })
        .limit(15);
      related = relData || [];
    } catch (e) {
      const { data: plainRel } = await supabase
        .from('videos')
        .select('*')
        .neq('id', req.params.id)
        .order('created_at', { ascending: false })
        .limit(15);
      related = plainRel || [];
    }

    res.json({ video: { ...video, likes_count: likesCount }, related });
  } catch (error) {
    console.error('getVideoById error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch video' });
  }
};

export const uploadVideo = async (req, res) => {
  try {
    const { title, description } = req.body;
    const videoFile = req.files && req.files['video'] ? req.files['video'][0] : null;
    const thumbnailFile = req.files && req.files['thumbnail'] ? req.files['thumbnail'][0] : null;

    if (!videoFile) {
      return res.status(400).json({ error: 'Video file is required' });
    }

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (userError || !user) {
      return res.status(404).json({ error: 'User not found in database. Please sign in again.' });
    }

    const BUCKET_NAME = ENV.SUPABASE_STORAGE_BUCKET;

    // --- Upload video file to Supabase Storage (videos_mtube bucket) ---
    // No local fallback: if cloud upload fails, the whole request fails with a clear error.
    let filepath;
    const cloudVideoName = `video-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(videoFile.originalname)}`;

    try {
      const videoBuffer = fs.readFileSync(videoFile.path);

      const { data: vStorage, error: vErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(cloudVideoName, videoBuffer, {
          contentType: videoFile.mimetype || 'video/mp4',
          upsert: true,
        });

      if (vErr) {
        throw new Error(`Supabase Storage video upload failed: ${vErr.message}`);
      }

      const { data: pUrl } = supabase.storage.from(BUCKET_NAME).getPublicUrl(cloudVideoName);
      if (!pUrl?.publicUrl) {
        throw new Error('Supabase Storage returned no public URL for video.');
      }
      filepath = pUrl.publicUrl;
    } finally {
      // Always remove local temp file regardless of success or failure
      if (fs.existsSync(videoFile.path)) {
        fs.unlink(videoFile.path, () => {});
      }
    }

    // --- Upload thumbnail to Supabase Storage (same bucket) ---
    let thumbnail_path = null;
    if (thumbnailFile) {
      const cloudThumbName = `thumb-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(thumbnailFile.originalname)}`;
      try {
        const thumbBuffer = fs.readFileSync(thumbnailFile.path);

        const { data: tStorage, error: tErr } = await supabase.storage
          .from(BUCKET_NAME)
          .upload(cloudThumbName, thumbBuffer, {
            contentType: thumbnailFile.mimetype || 'image/jpeg',
            upsert: true,
          });

        if (tErr) {
          // Non-fatal: warn and continue without thumbnail
          console.warn('[Supabase Storage Thumbnail Upload Warning]:', tErr.message);
        } else if (tStorage) {
          const { data: tpUrl } = supabase.storage.from(BUCKET_NAME).getPublicUrl(cloudThumbName);
          if (tpUrl?.publicUrl) {
            thumbnail_path = tpUrl.publicUrl;
          }
        }
      } finally {
        // Always remove local temp thumbnail
        if (fs.existsSync(thumbnailFile.path)) {
          fs.unlink(thumbnailFile.path, () => {});
        }
      }
    }

    // --- Insert video record — only reaches here if cloud upload succeeded ---
    const { data, error } = await supabase
      .from('videos')
      .insert([{
        title: title || 'Untitled Video',
        description: description || '',
        filename: videoFile.originalname,
        filepath,          // always a full Supabase public URL
        thumbnail_path,    // full Supabase public URL or null
        file_size: videoFile.size,
        uploader_id: user.id
      }])
      .select()
      .maybeSingle();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    console.error('uploadVideo error:', error);
    res.status(500).json({ error: error.message || 'Failed to upload video' });
  }
};

export const getChannelVideos = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('videos')
      .select('*, users(*)')
      .eq('uploader_id', req.params.userId)
      .order('created_at', { ascending: false });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('videos')
        .select('*')
        .eq('uploader_id', req.params.userId)
        .order('created_at', { ascending: false });

      if (plainErr) throw plainErr;
      return res.json(plainData || []);
    }

    res.json(data || []);
  } catch (error) {
    console.error('getChannelVideos error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch channel videos' });
  }
};

export const searchVideos = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);

    const { data, error } = await supabase
      .from('videos')
      .select('*, users(*)')
      .ilike('title', `%${q}%`)
      .order('created_at', { ascending: false });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('videos')
        .select('*')
        .ilike('title', `%${q}%`)
        .order('created_at', { ascending: false });

      if (plainErr) throw plainErr;
      return res.json(plainData || []);
    }

    res.json(data || []);
  } catch (error) {
    console.error('searchVideos error:', error);
    res.status(500).json({ error: error.message || 'Failed to search videos' });
  }
};

export const deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('videos')
      .delete()
      .eq('id', id)
      .select();

    if (error) throw error;
    res.json({ message: 'Video deleted successfully', data });
  } catch (error) {
    console.error('deleteVideo error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete video' });
  }
};
