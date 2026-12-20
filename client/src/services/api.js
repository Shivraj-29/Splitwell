import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turns any axios error into a message a person can act on.
export const errMsg = (e) => {
  const d = e.response?.data;
  if (d?.details?.length) return d.details.map((x) => x.message).join('. ');
  if (d?.message) return d.message;
  return e.request && !e.response ? 'Cannot reach the server. Is the API running?' : e.message;
};
export default api;
