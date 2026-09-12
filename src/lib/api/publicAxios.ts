import axios, { type AxiosInstance } from 'axios';
import { API_BASE_URL, API_TIMEOUT } from '@/constants';
import { localization } from '@/localization/localization-manager';

const publicApi: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

publicApi.interceptors.request.use(
  (config) => {
    config.headers['Accept-Language'] =
      typeof window !== 'undefined' ? localization.languageTag : 'pt-BR';
    return config;
  },
  (error) => Promise.reject(error),
);

export default publicApi;
