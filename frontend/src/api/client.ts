import axios, { AxiosInstance } from "axios";

const DEFAULT_PUBLIC_BACKEND =
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://ai-attendance-backend-rk1l.onrender.com";

export const getBaseURL = (): string => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("backend_api_url");
    const isRemote =
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    return isRemote
      ? DEFAULT_PUBLIC_BACKEND
      : (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000");
  }
  return DEFAULT_PUBLIC_BACKEND;
};

export const clearAuthStorage = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_role");
  localStorage.removeItem("user");
};

export const isTokenExpired = (token: string | null): boolean => {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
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
      const status = error.response?.status;
      const reqUrl = error.config?.url || "";
      const isAuthLoginCall =
        reqUrl.includes("/auth/login") ||
        reqUrl.includes("/auth/teacher-login") ||
        reqUrl.includes("/auth/student-login");

      if (status === 401 && !isAuthLoginCall) {
        clearAuthStorage();
        if (!window.location.pathname.startsWith("/login")) {
          window.location.href = "/login?expired=1";
        }
      }

      console.error(
        "API Error:",
        status,
        error.response?.data || error.message
      );
    }
    return Promise.reject(error);
  }
);

export default API;
