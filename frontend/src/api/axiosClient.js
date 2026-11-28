import axios from 'axios';

export const TOKEN_KEY = 'accessToken';
export const USER_KEY = 'user';
export const EXPIRES_KEY = 'tokenExpiresAt';

/**
 * Phát trên `window` khi server từ chối token của ta (hết hạn / user bị khóa / bị xóa).
 * AuthProvider lắng nghe: dọn state và đưa người dùng về /login.
 * event.detail = { silent: boolean } - silent nghĩa là "đừng chuyển trang hay hiện thông báo" (dùng cho lần kiểm tra lúc khởi động).
 */
export const SESSION_EXPIRED_EVENT = 'auth:session-expired';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// ---- request: gắn "Authorization: Bearer <token>" -------------------------------------------
axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ---- response -----------------------------------------------------------------------------------
// Các endpoint này trả 401 cho "sai email / mật khẩu / mã": đó là lỗi của form, không phải phiên hết hạn.
const AUTH_FORM_ENDPOINTS = [
  '/auth/login',
  '/auth/register',
  '/auth/verify-register',
  '/auth/resend-register-otp',
  '/auth/google',
  '/auth/forgot-password',
  '/auth/reset-password',
];

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(EXPIRES_KEY);
}

axiosClient.interceptors.response.use(
  // Thành công: trả thẳng JSON body, để nơi gọi viết `const orders = await axiosClient.get('/orders')`
  (response) => response.data,
  (error) => {
    const config = error.config || {};
    const url = config.url || '';
    const hadToken = Boolean(config.headers?.Authorization);
    const isAuthForm = AUTH_FORM_ENDPOINTS.some((path) => url.startsWith(path));

    // Backend không có refresh token, nên 401 ở request có mang token nghĩa là phiên đã hết:
    // xóa token đã lưu và để AuthProvider chuyển về trang đăng nhập.
    if (error.response?.status === 401 && hadToken && !isAuthForm) {
      clearStoredSession();
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT, { detail: { silent: Boolean(config.silent401) } }));
    }
    return Promise.reject(error);
  },
);

/** Thông báo dễ đọc từ lỗi Axios (ApiError.message của backend, hoặc lỗi mạng). */
export function getErrorMessage(error, fallback = 'Đã có lỗi xảy ra, vui lòng thử lại') {
  if (error?.response) {
    const data = error.response.data;
    // validation errors: the first field message is more specific than the generic "Dữ liệu không hợp lệ"
    const firstFieldError = data?.errors && Object.values(data.errors)[0];
    return firstFieldError || data?.message || fallback;
  }
  if (error?.code === 'ECONNABORTED') return 'Máy chủ phản hồi quá lâu, vui lòng thử lại';
  if (error?.request) return 'Không kết nối được máy chủ. Hãy kiểm tra backend (cổng 8080) đã chạy chưa.';
  return fallback;
}

export default axiosClient;
