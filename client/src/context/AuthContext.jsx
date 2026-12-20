import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  // On first load, restore the session from the saved token.
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api.get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  const finish = ({ data }) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
  };
  const login = (email, password) => api.post('/auth/login', { email, password }).then(finish);
  const register = (name, email, password) => api.post('/auth/register', { name, email, password }).then(finish);
  const loginWithGoogle = (credential) => api.post('/auth/google', { credential }).then(finish);
  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, loginWithGoogle, logout }}>{children}</AuthContext.Provider>;
}
