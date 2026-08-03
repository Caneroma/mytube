import { supabase } from '../lib/supabase.js';

const getUser = async (firebaseUid) => {
  const { data } = await supabase.from('users').select('id').eq('firebase_uid', firebaseUid).maybeSingle();
  return data;
};

export const toggleSubscribe = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const channel_id = req.params.channelId;
    const subscriber_id = user.id;

    if (channel_id === subscriber_id) {
      return res.status(400).json({ error: 'Cannot subscribe to your own channel' });
    }

    const { data: existing } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('subscriber_id', subscriber_id)
      .eq('channel_id', channel_id)
      .maybeSingle();

    if (existing) {
      await supabase.from('subscriptions').delete().eq('id', existing.id);
      return res.json({ subscribed: false });
    } else {
      await supabase.from('subscriptions').insert([{ subscriber_id, channel_id }]);
      return res.json({ subscribed: true });
    }
  } catch (error) {
    console.error('toggleSubscribe error:', error);
    res.status(500).json({ error: error.message || 'Failed to toggle subscription' });
  }
};

export const getSubscriberCount = async (req, res) => {
  try {
    const { count, error } = await supabase
      .from('subscriptions')
      .select('*', { count: 'exact', head: true })
      .eq('channel_id', req.params.channelId);

    if (error) {
      return res.json({ count: 0 });
    }

    res.json({ count: count || 0 });
  } catch (error) {
    res.json({ count: 0 });
  }
};

export const checkSubscribed = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.json({ subscribed: false });

    const { data } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('subscriber_id', user.id)
      .eq('channel_id', req.params.channelId)
      .maybeSingle();

    res.json({ subscribed: !!data });
  } catch (error) {
    res.json({ subscribed: false });
  }
};

export const getMySubscribedChannels = async (req, res) => {
  try {
    const user = await getUser(req.firebaseUid);
    if (!user) return res.json([]);

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*, channel:channel_id(*)')
      .eq('subscriber_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('getMySubscribedChannels warning:', error.message);
      return res.json([]);
    }

    res.json((data || []).map(s => s.channel).filter(Boolean));
  } catch (error) {
    console.error('getMySubscribedChannels error:', error);
    res.json([]);
  }
};
