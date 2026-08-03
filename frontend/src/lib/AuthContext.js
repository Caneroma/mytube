import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import axiosInstance from './axiosInstance';

const AuthContext = createContext({});

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Register or sync user with backend
          const res = await axiosInstance.post('/api/auth/register', {
            firebase_uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
            avatar_url: firebaseUser.photoURL || '',
          });
          setUser(res.data?.user || res.data || {
            id: firebaseUser.uid,
            firebase_uid: firebaseUser.uid,
            email: firebaseUser.email,
            name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
          });
        } catch (error) {
          console.warn('Backend sync warning (using client auth fallback):', error?.response?.data || error.message);
          setUser({
            id: firebaseUser.uid,
            firebase_uid: firebaseUser.uid,
            email: firebaseUser.email,
            name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
            avatar_url: firebaseUser.photoURL || '',
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    return signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (email, password, name) => {
    const userCred = await createUserWithEmailAndPassword(auth, email, password);
    if (userCred.user && name) {
      await updateProfile(userCred.user, { displayName: name });
    }
    return userCred;
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  const updateChannel = async (channelName, channelDescription) => {
    try {
      const res = await axiosInstance.put('/api/auth/me/channel', {
        channel_name: channelName,
        channel_description: channelDescription,
      });
      setUser((prev) => ({ ...prev, ...res.data }));
      return res.data;
    } catch (error) {
      console.error('Failed to update channel', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        updateChannel,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useUser = () => useContext(AuthContext);
