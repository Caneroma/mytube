import { supabase } from '../lib/supabase.js';

const getUser = async (firebaseUid) => {
  const { data } = await supabase.from('users').select('id').eq('firebase_uid', firebaseUid).maybeSingle();
  return data;
};

export const postComment = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { body, parent_id } = req.body;
    if (!body || !body.trim()) {
      return res.status(400).json({ error: 'Comment body is required' });
    }

    const insertPayload = {
      video_id: req.params.videoId,
      user_id: user.id,
      body: body.trim(),
      parent_id: parent_id || null,
    };

    const { data, error } = await supabase
      .from('comments')
      .insert([insertPayload])
      .select('*, users(*)')
      .maybeSingle();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error) {
    console.error('postComment error:', error);
    res.status(500).json({ error: error.message || 'Failed to post comment' });
  }
};

export const getComments = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('comments')
      .select('*, users(*)')
      .eq('video_id', req.params.videoId)
      .order('created_at', { ascending: true });

    if (error) {
      const { data: plainData, error: plainErr } = await supabase
        .from('comments')
        .select('*')
        .eq('video_id', req.params.videoId)
        .order('created_at', { ascending: true });
      if (plainErr) throw plainErr;
      return res.json(plainData || []);
    }

    const allComments = data || [];
    // Nest replies under parent comments
    const topLevel = allComments.filter(c => !c.parent_id);
    const replies = allComments.filter(c => c.parent_id);

    const nested = topLevel.map(parent => ({
      ...parent,
      replies: replies.filter(r => r.parent_id === parent.id)
    }));

    res.json(nested);
  } catch (error) {
    console.error('getComments error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch comments' });
  }
};

export const toggleOwnerHeart = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const commentId = req.params.commentId;

    // Get comment and associated video
    const { data: comment } = await supabase
      .from('comments')
      .select('*, videos(*)')
      .eq('id', commentId)
      .maybeSingle();

    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    // Verify current user is the uploader of the video
    if (comment.videos?.uploader_id !== user.id) {
      return res.status(403).json({ error: 'Only the video uploader can heart comments' });
    }

    const newHeartState = !comment.hearted_by_owner;

    const { data: updated, error } = await supabase
      .from('comments')
      .update({ hearted_by_owner: newHeartState })
      .eq('id', commentId)
      .select('*, users(*)')
      .maybeSingle();

    if (error) throw error;
    res.json({ hearted_by_owner: newHeartState, comment: updated });
  } catch (error) {
    console.error('toggleOwnerHeart error:', error);
    res.status(500).json({ error: error.message || 'Failed to heart comment' });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { data: comment } = await supabase
      .from('comments')
      .select('*')
      .eq('id', req.params.commentId)
      .maybeSingle();

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.user_id !== user.id) return res.status(403).json({ error: 'Unauthorized' });

    const { error } = await supabase
      .from('comments')
      .delete()
      .eq('id', req.params.commentId);

    if (error) throw error;
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    console.error('deleteComment error:', error);
    res.status(500).json({ error: error.message || 'Failed to delete comment' });
  }
};

export const editComment = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { data: comment } = await supabase
      .from('comments')
      .select('*')
      .eq('id', req.params.commentId)
      .maybeSingle();

    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.user_id !== user.id) return res.status(403).json({ error: 'Unauthorized' });

    const { body } = req.body;
    const { data, error } = await supabase
      .from('comments')
      .update({ body })
      .eq('id', req.params.commentId)
      .select('*, users(*)')
      .maybeSingle();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('editComment error:', error);
    res.status(500).json({ error: error.message || 'Failed to edit comment' });
  }
};
