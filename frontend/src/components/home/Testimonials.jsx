import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchServiceReviews } from '../../api/laundryApi';
import StarRating from '../orders/StarRating';

const PER_SERVICE = 3;   // mỗi dịch vụ lấy tối đa 3 đánh giá tiêu biểu
const MAX_ITEMS = 12;    // tổng số thẻ trên băng chuyền
const AUTOPLAY_MS = 6000;

// màu nền ảnh đại diện (chữ cái đầu tên), chọn theo tên để mỗi khách luôn một màu
const AVATAR_COLORS = [
  'bg-sky-100 text-sky-800', 'bg-amber-100 text-amber-800', 'bg-emerald-100 text-emerald-800',
  'bg-rose-100 text-rose-800', 'bg-violet-100 text-violet-800', 'bg-teal-100 text-teal-800',
];

function avatarColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

/** "Nguyễn Văn An" -> "NA" (chữ đầu của họ và tên). */
function initials(name) {
  const words = (name || '?').trim().split(/\s+/);
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}

/** Đánh giá tiêu biểu: 4-5 sao, có nhận xét rõ ràng; ưu tiên 5 sao, có tiệm trả lời, nhận xét dài hơn. */
function pickHighlights(reviews) {
  return reviews
    .filter((r) => r.rating >= 4 && (r.comment ?? '').trim().length >= 10)
    .sort((a, b) => b.rating - a.rating || Number(Boolean(b.replyContent)) - Number(Boolean(a.replyContent)) || b.comment.length - a.comment.length)
    .slice(0, PER_SERVICE);
}

/** Số thẻ hiện cùng lúc theo bề ngang màn hình: 1 (điện thoại), 2 (máy tính bảng), 3 (máy tính). */
function usePerView() {
  const get = () => (window.matchMedia('(min-width: 1024px)').matches ? 3 : window.matchMedia('(min-width: 640px)').matches ? 2 : 1);
  const [perView, setPerView] = useState(get);
  useEffect(() => {
    const onResize = () => setPerView(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return perView;
}

/**
 * "Khách hàng nói gì": băng chuyền các đánh giá tiêu biểu (ảnh đại diện chữ cái, tên, gói đã dùng, số sao, nhận xét).
 * Tự chạy mỗi 6 giây, dừng khi rê chuột / bấm vào, có nút trái phải và vuốt trên điện thoại.
 * `ratings` = { [serviceId]: { average, total } } do trang chủ tải sẵn (chỉ tải đánh giá của dịch vụ đã có đánh giá).
 */
export default function Testimonials({ services, ratings }) {
  const [items, setItems] = useState(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const perView = usePerView();
  const touchX = useRef(null);
  const ratedKey = services.filter((s) => ratings[s.id]?.total > 0).map((s) => s.id).join(',');

  useEffect(() => {
    if (!ratedKey) return undefined;
    let cancelled = false;
    const ids = ratedKey.split(',').map(Number);
    Promise.allSettled(ids.map((id) => fetchServiceReviews(id, 0, 50))).then((results) => {
      if (cancelled) return;
      // mỗi dịch vụ một danh sách tiêu biểu, rồi xen kẽ các dịch vụ cho đa dạng; một đánh giá chỉ hiện một lần
      const lists = results.map((r, i) => (r.status === 'fulfilled'
        ? pickHighlights(r.value.reviews).map((rv) => ({ ...rv, serviceName: services.find((s) => s.id === ids[i])?.name }))
        : []));
      const seen = new Set();
      const merged = [];
      for (let round = 0; round < PER_SERVICE; round += 1) {
        lists.forEach((list) => {
          const rv = list[round];
          if (rv && !seen.has(rv.id)) {
            seen.add(rv.id);
            merged.push(rv);
          }
        });
      }
      setItems(merged.slice(0, MAX_ITEMS));
    });
    return () => {
      cancelled = true;
    };
  }, [ratedKey, services]);

  const count = items?.length ?? 0;
  const maxIndex = Math.max(0, count - perView);
  const current = Math.min(index, maxIndex);

  // tự chạy: tới cuối thì quay về đầu; người dùng bật "giảm chuyển động" thì không tự chạy
  useEffect(() => {
    if (paused || maxIndex === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setIndex((i) => (Math.min(i, maxIndex) >= maxIndex ? 0 : i + 1)), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [paused, maxIndex]);

  if (!ratedKey || !items || count === 0) return null;

  const go = (step) => setIndex((i) => {
    const next = Math.min(i, maxIndex) + step;
    if (next < 0) return maxIndex;
    if (next > maxIndex) return 0;
    return next;
  });

  return (
    <section className="border-t border-gray-200 bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold uppercase tracking-wide text-gray-900">Khách hàng nói gì</h2>
        <p className="mt-1 text-gray-500">Nhận xét thật của khách sau khi dùng dịch vụ của tiệm.</p>

        <div className="relative mt-8"
          onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
          onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setPaused(true); }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (touchX.current ?? 0);
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
            touchX.current = null;
          }}
          aria-roledescription="băng chuyền" aria-label="Đánh giá của khách hàng">
          <div className="-mx-4 overflow-hidden">
            <ul className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(-${(current * 100) / perView}%)` }}>
              {items.map((r, i) => (
                <li key={r.id} className="shrink-0 px-4" style={{ width: `${100 / perView}%` }}
                  aria-hidden={i < current || i >= current + perView}>
                  <div className="flex items-center gap-4">
                    <span className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-2xl font-semibold ${avatarColor(r.customerName)}`} aria-hidden="true">
                      {initials(r.customerName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xl text-gray-900">{r.customerName}</p>
                      <p className="truncate text-gray-600">Khách dùng {r.serviceName}</p>
                      <span className="mt-3 block h-0.5 w-10 bg-blue-600" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="mt-4"><StarRating value={r.rating} size="h-4 w-4" /></div>
                  <p className="mt-2 line-clamp-6 leading-relaxed text-gray-600">{r.comment}</p>
                  {r.replyContent && (
                    <p className="mt-3 line-clamp-2 text-sm text-gray-500"><span className="font-medium text-blue-700">Tiệm trả lời:</span> {r.replyContent}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {maxIndex > 0 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Đánh giá trước"
                className="absolute -left-6 top-4 hidden h-11 w-11 items-center justify-center rounded-full bg-gray-900/40 text-white shadow transition hover:bg-gray-900/70 sm:flex lg:-left-8">
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Đánh giá tiếp theo"
                className="absolute -right-6 top-4 hidden h-11 w-11 items-center justify-center rounded-full bg-gray-900 text-white shadow transition hover:bg-gray-700 sm:flex lg:-right-8">
                <ChevronRight className="h-6 w-6" />
              </button>
              <div className="mt-8 flex items-center justify-center gap-2">
                {/* trên điện thoại nút trái / phải nằm cạnh các chấm, không đè lên nội dung */}
                <button type="button" onClick={() => go(-1)} aria-label="Đánh giá trước" className="mr-2 flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 text-gray-700 sm:hidden"><ChevronLeft className="h-5 w-5" /></button>
                {Array.from({ length: maxIndex + 1 }, (_, i) => (
                  <button key={i} type="button" onClick={() => setIndex(i)} aria-label={`Tới nhóm đánh giá ${i + 1}`}
                    className={`h-2 rounded-full transition-all ${i === current ? 'w-6 bg-blue-600' : 'w-2 bg-gray-300 hover:bg-gray-400'}`} />
                ))}
                <button type="button" onClick={() => go(1)} aria-label="Đánh giá tiếp theo" className="ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-gray-900 text-white sm:hidden"><ChevronRight className="h-5 w-5" /></button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
