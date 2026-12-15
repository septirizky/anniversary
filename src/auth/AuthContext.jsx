import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient } from '../services/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [staff, setStaff] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/auth/me');
      setStaff(data.data.staff);
      return data.data.staff;
    } catch (error) {
      if (error.response?.status === 401) {
        setStaff(null);
        return null;
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiClient.get('/auth/me')
      .then(({ data }) => { if (active) setStaff(data.data.staff); })
      .catch((error) => { if (active && error.response?.status === 401) setStaff(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!staff) return undefined;
    const interceptor = apiClient.interceptors.response.use(
      (response) => response,
      (error) => {
        const url = error.config?.url || '';
        const staffEndpoint = /^\/(?:auth\/me|admin(?:\/|$)|checkins(?:\/|$)|stage(?:\/|$)|games\/seafood-hunter\/operator(?:\/|$)|quiz\/operator(?:\/|$)|leaderboard\/(?:stage|rankings|stats|participants)(?:\/|$)|lucky-draw(?:\/|$))/.test(url);
        if (error.response?.status === 401 && staffEndpoint) setStaff(null);
        return Promise.reject(error);
      },
    );
    return () => apiClient.interceptors.response.eject(interceptor);
  }, [staff]);

  const login = useCallback(async (credentials) => {
    const { data } = await apiClient.post('/auth/login', credentials);
    setStaff(data.data.staff);
    return data.data.staff;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setStaff(null);
    }
  }, []);

  const value = useMemo(() => ({ staff, loading, login, logout, refreshSession }), [staff, loading, login, logout, refreshSession]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
