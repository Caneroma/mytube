import axios from 'axios';

const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
});

// Add Firebase ID token to every request automatically
axiosInstance.interceptors.request.use(async (config) => {
  try {
    const { auth } = await import('./firebase');
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (e) {
    // no-op if firebase not ready
  }
  return config;
});

export default axiosInstance;
