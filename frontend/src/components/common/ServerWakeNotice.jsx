import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SLOW_REQUEST_EVENT } from '../../api/axiosClient';

/**
 * Dòng thông báo nhỏ ở cuối màn hình khi có request chạy quá lâu.
 * Lý do thường gặp: backend ở gói miễn phí của Render ngủ sau 15 phút không dùng, lần đầu thức dậy mất khoảng 1 phút.
 * Nhờ dòng này người dùng biết là đang chờ, không tưởng web bị treo.
 */
export default function ServerWakeNotice() {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const onSlow = (event) => setPending(event.detail?.pending ?? 0);
    window.addEventListener(SLOW_REQUEST_EVENT, onSlow);
    return () => window.removeEventListener(SLOW_REQUEST_EVENT, onSlow);
  }, []);

  if (pending <= 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-gray-900 px-4 py-2 text-sm text-white shadow-lg"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      Máy chủ đang khởi động, vui lòng chờ khoảng 1 phút...
    </div>
  );
}
