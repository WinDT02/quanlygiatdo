import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Số giây còn lại tới một mốc, cập nhật mỗi 200 ms (dựa theo đồng hồ, nên vẫn đúng
 * khi tab chạy nền). `start(60)` bắt đầu đếm ngược 60 giây.
 */
export default function useCountdown(initialSeconds = 0) {
  const deadline = useRef(Date.now() + initialSeconds * 1000);
  const [seconds, setSeconds] = useState(initialSeconds);

  const start = useCallback((s) => {
    deadline.current = Date.now() + s * 1000;
    setSeconds(s);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    }, 200);
    return () => clearInterval(timer);
  }, []);

  return { seconds, start };
}
