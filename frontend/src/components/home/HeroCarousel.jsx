import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BANNERS, BANNER_INTERVAL_MS } from '../../config/banners';

/**
 * Banner đầu trang chủ: ảnh giới thiệu dịch vụ tự chuyển mỗi 5 giây.
 * Dừng khi rê chuột / đang focus vào banner hoặc khi người dùng bật "giảm chuyển động"; có nút trái / phải, chấm chọn ảnh
 * và vuốt trên điện thoại. Ảnh lỗi thì vẫn hiện chữ trên nền xanh đậm.
 */
export default function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [broken, setBroken] = useState({}); // ảnh tải lỗi
  const touchX = useRef(null);
  const count = BANNERS.length;

  const go = useCallback((next) => setIndex((next + count) % count), [count]);
  const goNext = useCallback(() => setIndex((i) => (i + 1) % count), [count]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce || count < 2) return undefined;
    const timer = setInterval(goNext, BANNER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, goNext, count]);

  const onTouchEnd = (event) => {
    if (touchX.current === null) return;
    const dx = event.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    touchX.current = null;
  };

  return (
    <section
      className="relative h-[24rem] overflow-hidden bg-slate-800 sm:h-[30rem]"
      aria-roledescription="carousel"
      aria-label="Giới thiệu dịch vụ"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={onTouchEnd}
    >
      {BANNERS.map((b, i) => (
        <div
          key={b.title}
          className={`absolute inset-0 transition-opacity duration-700 ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          aria-hidden={i !== index}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} / ${count}`}
        >
          {!broken[i] && (
            <img
              src={b.image}
              alt=""
              className="h-full w-full object-cover"
              loading={i === 0 ? 'eager' : 'lazy'}
              onError={() => setBroken((x) => ({ ...x, [i]: true }))}
            />
          )}
          {/* lớp tối bên trái để chữ luôn đọc được trên mọi ảnh */}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-900/85 via-slate-900/55 to-slate-900/10" />
          <div className="absolute inset-0">
            <div className="mx-auto flex h-full max-w-7xl flex-col justify-center px-4 sm:px-6 lg:px-8">
              <div className="max-w-xl text-white">
                <p className="text-sm font-semibold uppercase tracking-wider text-amber-300">{b.label}</p>
                <h1 className="mt-2 text-3xl font-bold leading-tight sm:text-5xl">{b.title}</h1>
                <p className="mt-4 text-base text-slate-200 sm:text-lg">{b.text}</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link to={b.cta.to} tabIndex={i === index ? 0 : -1} className="rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-300">
                    {b.cta.label}
                  </Link>
                  <a href="#bang-gia" tabIndex={i === index ? 0 : -1} className="rounded-lg border border-white/60 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                    Bảng giá
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(index - 1)} className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50 sm:block" aria-label="Ảnh trước">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button type="button" onClick={() => go(index + 1)} className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50 sm:block" aria-label="Ảnh sau">
            <ChevronRight className="h-6 w-6" />
          </button>
          <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
            {BANNERS.map((b, i) => (
              <button
                key={b.title}
                type="button"
                onClick={() => go(i)}
                className={`h-2.5 rounded-full transition-all ${i === index ? 'w-8 bg-white' : 'w-2.5 bg-white/50 hover:bg-white/80'}`}
                aria-label={`Xem ảnh ${i + 1}: ${b.title}`}
                aria-current={i === index}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
