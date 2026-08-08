import axios from 'axios';
import { auth } from './firebase';

const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000',
});

// Add Firebase ID token to every request automatically
axiosInstance.interceptors.request.use(async (config) => {
  try {
    const user = auth?.currentUser;
    if (user) {
      const token = await user.getIdToken();
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (e) {
    // no-op if firebase not ready
  }
  return config;
});

// Add response interceptor for network error logging
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ERR_NETWORK' || !error.response) {
      console.warn('MyTube API Network Error: The backend server is offline or unreachable on', axiosInstance.defaults.baseURL);
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
