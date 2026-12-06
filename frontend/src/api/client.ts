import axios, { AxiosInstance } from "axios";

const DEFAULT_PUBLIC_BACKEND =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://ai-attendance-backend-54xl.onrender.com";

const isObsoleteStoredUrl = (url: string, isRemote: boolean): boolean => {
  if (
    url.includes("vercel.app") ||
    url.includes("serveousercontent.com") ||
    url.includes("trycloudflare.com")
  ) {
    return true;
  }
  return isRemote && (url.includes("localhost") || url.includes("127.0.0.1"));
};

export const getBaseURL = (): string => {
  if (typeof window !== "undefined") {
    const isRemote =
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    const customUrl = localStorage.getItem("backend_api_url");

    if (customUrl && customUrl.trim()) {
      const trimmed = customUrl.trim().replace(/\/+$/, "");
      if (isObsoleteStoredUrl(trimmed, isRemote)) {
        localStorage.removeItem("backend_api_url");
      } else {
        return trimmed;
      }
    }
    return isRemote ? DEFAULT_PUBLIC_BACKEND : (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000");
  }
  return DEFAULT_PUBLIC_BACKEND;
};

const API: AxiosInstance = axios.create({
  baseURL: getBaseURL(),
  timeout: 65000,
});

API.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      config.baseURL = getBaseURL();

      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("access_token");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== "undefined") {
      console.error(
        "API Error:",
        error.response?.status,
        error.response?.data || error.message
      );
    }
    return Promise.reject(error);
  }
);

export default API;
