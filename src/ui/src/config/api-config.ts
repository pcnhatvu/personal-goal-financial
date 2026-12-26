// Dev: relative path through the Vite proxy (no CORS). Override with VITE_API_BASE_URL.
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL || '/pgf/api';
