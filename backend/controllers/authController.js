import { supabase } from '../lib/supabase.js';

export const register = async (req, res) => {
  try {
    const { email, name, avatar_url, firebase_uid: bodyUid } = req.body;
    const firebase_uid = req.firebaseUid || bodyUid;

    if (!firebase_uid) {
      return res.status(400).json({ error: 'Firebase UID missing' });
    }

    // 1. Check by firebase_uid
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('*')
      .eq('firebase_uid', firebase_uid)
      .maybeSingle();

    if (checkError) {
      console.warn('Supabase check by firebase_uid warning:', checkError.message);
    }

    if (existingUser) {
      return res.json({ user: existingUser });
    }

    // 2. Check by email if available
    if (email) {
      const { data: userByEmail } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (userByEmail) {
        const { data: updatedUser, error: updateErr } = await supabase
          .from('users')
          .update({
            firebase_uid,
            name: name || userByEmail.name,
            avatar_url: avatar_url || userByEmail.avatar_url
          })
          .eq('id', userByEmail.id)
          .select()
          .maybeSingle();

        if (updateErr) {
          console.warn('Supabase email update warning:', updateErr.message);
        }

        return res.json({ user: updatedUser || userByEmail });
      }
    }

    // 3. Create new user record
    const userEmail = email || `${firebase_uid}@mytube.local`;
    const userName = name || (email ? email.split('@')[0] : 'User');

    const newUserPayload = {
      firebase_uid,
      email: userEmail,
      name: userName,
      avatar_url: avatar_url || '',
    };

    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert([newUserPayload])
      .select()
      .maybeSingle();

    if (insertError) {
      console.error('Supabase insert error details:', JSON.stringify(insertError, null, 2));
      const fallbackUser = {
        id: firebase_uid,
        firebase_uid,
        email: userEmail,
        name: userName,
        avatar_url: avatar_url || '',
        channel_name: null,
        channel_description: null,
      };
      return res.status(200).json({ user: fallbackUser });
    }

    res.status(201).json({ user: newUser });
  } catch (error) {
    console.error('Auth register error:', error);
    res.status(200).json({
      user: {
        id: req.firebaseUid || req.body?.firebase_uid,
        firebase_uid: req.firebaseUid || req.body?.firebase_uid,
        email: req.body?.email || '',
        name: req.body?.name || 'User',
      }
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'User not found' });

    res.json(data);
  } catch (error) {
    console.error('Auth getMe error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch user' });
  }
};

export const updateChannel = async (req, res) => {
  try {
    const { channel_name, channel_description } = req.body;
    
    const { data, error } = await supabase
      .from('users')
      .update({ channel_name, channel_description })
      .eq('firebase_uid', req.firebaseUid)
      .select()
      .maybeSingle();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Update channel error:', error);
    res.status(500).json({ error: error.message || 'Failed to update channel' });
  }
};

export const updateThemePreference = async (req, res) => {
  try {
    const { theme_preference } = req.body;
    if (!['auto', 'light', 'dark'].includes(theme_preference)) {
      return res.status(400).json({ error: 'Invalid theme preference' });
    }

    const { data, error } = await supabase
      .from('users')
      .update({ theme_preference })
      .eq('firebase_uid', req.firebaseUid)
      .select()
      .maybeSingle();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Update theme error:', error);
    res.status(500).json({ error: error.message || 'Failed to update theme preference' });
  }
};

