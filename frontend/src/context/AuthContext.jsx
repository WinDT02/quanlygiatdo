import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axiosClient, {
  EXPIRES_KEY,
  SESSION_EXPIRED_EVENT,
  TOKEN_KEY,
  USER_KEY,
  clearStoredSession,
} from '../api/axiosClient';
import { useToast } from '../components/common/Toast';

const AuthContext = createContext(null);

const MAX_TIMEOUT_MS = 2 ** 31 - 1; // setTimeout bị tràn khi vượt ~24,8 ngày

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

/** True khi có token lưu sẵn và thời điểm hết hạn phía client chưa qua. */
function hasUsableToken() {
  if (!localStorage.getItem(TOKEN_KEY)) return false;
  const expiresAt = Number(localStorage.getItem(EXPIRES_KEY));
  return !expiresAt || Date.now() < expiresAt;
}

/**
 * Phải render BÊN TRONG <BrowserRouter> và <ToastProvider> (nó chuyển trang và hiện thông báo).
 *
 * Cung cấp: user, accessToken, role, isAuthenticated, loading, loginSuccess(authResponse), logout(), refreshUser().
 */
export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  // Bắt đầu từ những gì có trong localStorage (không bị nháy "chưa đăng nhập"), rồi xác nhận lại với server ở bên dưới.
  const [user, setUser] = useState(() => (hasUsableToken() ? readStoredUser() : null));
  const [accessToken, setAccessToken] = useState(() => (hasUsableToken() ? localStorage.getItem(TOKEN_KEY) : null));
  const [loading, setLoading] = useState(() => hasUsableToken()); // true trong lúc GET /auth/me lúc khởi động đang chạy

  // Các event handler bên dưới phải thấy trang *hiện tại* mà không bị đăng ký lại mỗi lần chuyển trang.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const resetSession = useCallback(() => {
    clearStoredSession();
    setUser(null);
    setAccessToken(null);
  }, []);

  /** Gọi với body của POST /auth/login, /auth/verify-register hoặc /auth/google: { accessToken, expiresIn, user }. */
  const loginSuccess = useCallback((authResponse) => {
    const { accessToken: token, expiresIn, user: profile } = authResponse;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    localStorage.setItem(EXPIRES_KEY, String(Date.now() + expiresIn * 1000));
    setAccessToken(token);
    setUser(profile);
    return profile;
  }, []);

  const logout = useCallback(() => {
    resetSession();
    navigate('/login', { replace: true });
  }, [resetSession, navigate]);

  /** Đọc lại hồ sơ từ server (ví dụ sau khi người dùng sửa số điện thoại). */
  const refreshUser = useCallback(async () => {
    const profile = await axiosClient.get('/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return profile;
  }, []);

  /** Phiên đã kết thúc (401, hết hạn token, hoặc đăng xuất ở tab khác): dọn dẹp và về trang đăng nhập. */
  /** Thay hồ sơ đang lưu bằng hồ sơ server vừa trả về (ví dụ sau khi sửa ở trang hồ sơ). */
  const updateUser = useCallback((profile) => {
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    setUser(profile);
  }, []);

  const handleSessionExpired = useCallback(
    (silent = false) => {
      resetSession();
      if (silent) return;
      toast.warning('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
      navigate('/login', { replace: true, state: { from: locationRef.current } });
    },
    [resetSession, navigate, toast],
  );

  // 1) Tải (lại) trang: hỏi server ta là ai. Token có thể đã hết hạn, hoặc tài khoản có thể đã bị khóa.
  useEffect(() => {
    if (!hasUsableToken()) {
      clearStoredSession();
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    // silent401: token cũ ở trang công khai không được đẩy khách tới /login;
    // PrivateRoute tự chuyển hướng nếu trang đó thật sự là trang riêng tư.
    axiosClient
      .get('/auth/me', { silent401: true })
      .then((profile) => {
        if (cancelled) return;
        localStorage.setItem(USER_KEY, JSON.stringify(profile));
        setUser(profile);
      })
      .catch(() => {
        // 401 -> interceptor đã xóa storage và event handler bên dưới sẽ reset state.
        // Lỗi mạng -> giữ phiên đã lưu và để request kế tiếp quyết định.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) Bất kỳ request nào sau đó nhận 401 (sự kiện từ interceptor).
  useEffect(() => {
    const onExpired = (event) => handleSessionExpired(Boolean(event.detail?.silent));
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [handleSessionExpired]);

  // 3) Token tới thời điểm hết hạn trong khi tab vẫn mở.
  useEffect(() => {
    if (!accessToken) return undefined;
    const expiresAt = Number(localStorage.getItem(EXPIRES_KEY));
    if (!expiresAt) return undefined;
    const delay = Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMEOUT_MS);
    const timer = setTimeout(() => handleSessionExpired(false), delay);
    return () => clearTimeout(timer);
  }, [accessToken, handleSessionExpired]);

  // 4) Đăng xuất (hoặc đăng nhập) ở một tab trình duyệt khác.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== TOKEN_KEY) return;
      if (!event.newValue) {
        resetSession();
      } else {
        setAccessToken(event.newValue);
        setUser(readStoredUser());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [resetSession]);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user && accessToken),
      loading,
      loginSuccess,
      logout,
      refreshUser,
      updateUser,
    }),
    [user, accessToken, loading, loginSuccess, logout, refreshUser, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
