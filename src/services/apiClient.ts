import axios, {AxiosInstance, InternalAxiosRequestConfig, AxiosError} from 'axios';
import {useAuthStore} from '../store/useAuthStore';
import {ENV} from '../config/env';

const BASE_URL = ENV.API_BASE_URL;

const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: ENV.API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().accessToken;
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

// Gom mọi yêu cầu refresh đồng thời vào 1 promise dùng chung — nhiều request
// 401 cùng lúc sẽ chỉ gọi /auth/token/refresh một lần (tránh refresh song song).
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) {
    throw new Error('NO_REFRESH_TOKEN');
  }

  const {data} = await axios.post(`${BASE_URL}/auth/token/refresh`, {
    refresh_token: refreshToken,
  });

  if (!data?.success) {
    throw new Error('REFRESH_FAILED');
  }

  // Nếu backend xoay vòng refresh token thì lưu token mới; nếu không, giữ token cũ.
  const newAccess: string = data.data.access_token;
  const newRefresh: string = data.data.refresh_token ?? refreshToken;
  useAuthStore.getState().setTokens(newAccess, newRefresh);
  return newAccess;
}

apiClient.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {_retry?: boolean};

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        // Chia sẻ chung 1 promise refresh cho các request 401 đồng thời.
        if (!refreshPromise) {
          refreshPromise = refreshAccessToken().finally(() => {
            refreshPromise = null;
          });
        }
        const accessToken = await refreshPromise;

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }
        return apiClient(originalRequest);
      } catch {
        useAuthStore.getState().logout();
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
