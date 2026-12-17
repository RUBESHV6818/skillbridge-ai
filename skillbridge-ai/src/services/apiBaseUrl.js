const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const localApiUrl = 'http://localhost:5001';
const sameOriginApiUrl = import.meta.env.PROD ? window.location.origin : localApiUrl;
export const API_ORIGIN = (configuredApiUrl || sameOriginApiUrl).replace(/\/api$/i, '');
export const API_BASE_URL = `${API_ORIGIN}/api`;
