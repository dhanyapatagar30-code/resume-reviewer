import axios from 'axios';

const api = axios.create({ baseURL: '/api', timeout: 90000 });

// On these endpoints a 401 means "wrong password", not "session expired".
const WRONG_CREDENTIALS_URLS = ['/auth/login', '/auth/register', '/auth/change-password', '/auth/account'];

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rr_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    if (status === 401 && localStorage.getItem('rr_token') && !WRONG_CREDENTIALS_URLS.includes(url)) {
      window.dispatchEvent(new Event('rr:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export function errorMessage(err, fallback) {
  if (err.code === 'ECONNABORTED') return 'The request took too long. Try again.';
  if (!err.response) return 'Cannot reach the server. Check your connection.';
  return err.response.data?.error || fallback;
}

export default api;
