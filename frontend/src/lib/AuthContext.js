import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import axiosInstance from './axiosInstance';
import AuthModal from '../components/AuthModal';

const AuthContext = createContext({});

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const openAuthModal = () => setAuthModalOpen(true);
  const closeAuthModal = () => setAuthModalOpen(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setAuthModalOpen(false);
        try {
          // Register or sync user with backend
          const res = await axiosInstance.post('/api/auth/register', {
            firebase_uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
            avatar_url: firebaseUser.photoURL || '',
          });
          const userData = res.data?.user || res.data || {
            id: firebaseUser.uid,
            firebase_uid: firebaseUser.uid,
            email: firebaseUser.email,
            name: firebaseUser.displayName || (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'User'),
          };

          try {
            const planRes = await axiosInstance.get('/api/plans/my-plan');
            if (planRes.data?.subscription_plan) {
              userData.subscription_plan = planRes.data.subscription_plan;
            }
          } catch (planErr) {
            console.warn('Plan fetch warning:', planErr.message);
          }

          setUser(userData);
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

  const updateSubscriptionPlan = (newPlan) => {
    setUser((prev) => (prev ? { ...prev, subscription_plan: newPlan } : null));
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
        updateSubscriptionPlan,
        authModalOpen,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
      {authModalOpen && <AuthModal onClose={closeAuthModal} />}
    </AuthContext.Provider>
  );
};

export const useUser = () => useContext(AuthContext);
