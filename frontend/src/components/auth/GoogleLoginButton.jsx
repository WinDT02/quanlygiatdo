import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import axiosClient, { getErrorMessage } from '../../api/axiosClient';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let scriptPromise;
/** Nạp Google Identity Services một lần cho cả ứng dụng. */
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = undefined; // cho phép thử lại
        reject(new Error('Không tải được Google'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Nút "Đăng nhập bằng Google" chính thức (Google Identity Services, không cần thêm gói npm).
 * Google trả cho ta một ID token ("credential"); ta gửi nó tới POST /auth/google, nơi xác minh và trả về
 * JWT + user của hệ thống (một AuthResponse), rồi chuyển cho `onSuccess`.
 *
 * Cần VITE_GOOGLE_CLIENT_ID trong .env (cùng Web client id với GOOGLE_CLIENT_ID của backend) và
 * http://localhost:5173 trong "Authorized JavaScript origins" của client đó trên Google Cloud Console.
 */
export default function GoogleLoginButton({ onSuccess, onError, text = 'signin_with' }) {
  const containerRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  // callback của Google chỉ đăng ký một lần; giữ các handler mới nhất trong ref để nó không bao giờ gọi handler cũ
  const handlers = useRef({ onSuccess, onError });
  useEffect(() => {
    handlers.current = { onSuccess, onError };
  });

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: async ({ credential }) => {
            setBusy(true);
            try {
              const authResponse = await axiosClient.post('/auth/google', { idToken: credential });
              handlers.current.onSuccess(authResponse);
            } catch (e) {
              handlers.current.onError?.(getErrorMessage(e));
            } finally {
              setBusy(false);
            }
          },
        });
        containerRef.current.innerHTML = ''; // React StrictMode mount hai lần khi chạy dev
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text,
          locale: 'vi',
          width: Math.min(Math.max(containerRef.current.offsetWidth, 200), 400),
        });
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });

    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!CLIENT_ID) {
    return (
      <p className="rounded-lg border border-dashed border-gray-300 p-3 text-center text-xs text-gray-400">
        Đăng nhập Google chưa bật: thêm VITE_GOOGLE_CLIENT_ID vào file .env rồi chạy lại npm run dev.
      </p>
    );
  }
  if (unavailable) {
    return <p className="text-center text-xs text-red-500">Không tải được Google. Hãy kiểm tra kết nối mạng hoặc trình chặn quảng cáo.</p>;
  }

  return (
    <div className="relative">
      <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />
      {busy && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded bg-white/80 text-sm text-gray-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang đăng nhập...
        </div>
      )}
    </div>
  );
}
