import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MessageSquareText } from 'lucide-react';
import { fetchServiceReviews } from '../../api/laundryApi';
import { formatDateTime } from '../../utils/format';
import StarRating from '../orders/StarRating';

const PAGE_SIZE = 10;

/**
 * Đánh giá theo từng dịch vụ: bên trái là danh sách dịch vụ (điểm trung bình, số đánh giá), bên phải là các đánh giá
 * của dịch vụ đang chọn trong một khung có thanh cuộn; cuộn xuống cuối thì nút "Xem thêm" tải tiếp.
 * `ratings` = { [serviceId]: { average, total } } do trang chủ tải sẵn.
 */
export default function ReviewsByService({ services, ratings }) {
  const rated = services.filter((s) => ratings[s.id]?.total > 0).sort((a, b) => ratings[b.id].total - ratings[a.id].total);
  const [selectedId, setSelectedId] = useState(null);
  const [state, setState] = useState({ reviews: [], page: 0, totalPages: 0, loading: false });

  const current = selectedId ?? rated[0]?.id ?? null;

  useEffect(() => {
    if (!current) return undefined;
    let cancelled = false;
    setState({ reviews: [], page: 0, totalPages: 0, loading: true });
    fetchServiceReviews(current, 0, PAGE_SIZE)
      .then((r) => !cancelled && setState({ reviews: r.reviews, page: r.page, totalPages: r.totalPages, loading: false }))
      .catch(() => !cancelled && setState({ reviews: [], page: 0, totalPages: 0, loading: false }));
    return () => {
      cancelled = true;
    };
  }, [current]);

  const loadMore = async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const r = await fetchServiceReviews(current, state.page + 1, PAGE_SIZE);
      setState((s) => ({ reviews: [...s.reviews, ...r.reviews], page: r.page, totalPages: r.totalPages, loading: false }));
    } catch {
      setState((s) => ({ ...s, loading: false }));
    }
  };

  if (rated.length === 0) return null;
  const service = services.find((s) => s.id === current);
  const rating = ratings[current];

  return (
    <section className="border-t border-gray-200 bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">Khách hàng đánh giá</h2>
        <p className="mt-1 text-gray-500">Chọn từng dịch vụ để xem khách đã dùng nói gì.</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[18rem_1fr]">
          {/* danh sách dịch vụ: dọc trên máy tính, cuộn ngang trên điện thoại */}
          <ul className="scroll-thin flex gap-2 overflow-x-auto pb-2 lg:max-h-[30rem] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pb-0 lg:pr-1" role="tablist" aria-label="Chọn dịch vụ">
            {rated.map((s) => {
              const r = ratings[s.id];
              const active = s.id === current;
              return (
                <li key={s.id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm transition ${active ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'}`}
                  >
                    <span className={`block truncate font-medium ${active ? 'text-blue-800' : 'text-gray-800'}`}>{s.name}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
                      <StarRating value={r.average} size="h-3.5 w-3.5" /> {r.average.toFixed(1)} · {r.total} đánh giá
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="rounded-xl border border-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-5 py-3">
              <div>
                <p className="font-semibold text-gray-900">{service?.name}</p>
                {rating && <p className="flex items-center gap-1.5 text-sm text-gray-500"><StarRating value={rating.average} size="h-4 w-4" /> {rating.average.toFixed(1)}/5 từ {rating.total} đánh giá</p>}
              </div>
              <Link to={`/services/${current}`} className="text-sm font-medium text-blue-700 hover:underline">Chi tiết dịch vụ</Link>
            </div>
            {/* khung có thanh cuộn */}
            <div className="scroll-thin max-h-[26rem] overflow-y-auto px-5">
              {state.reviews.length === 0 && state.loading ? (
                <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {state.reviews.map((r) => (
                    <li key={r.id} className="py-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-gray-900">{r.customerName}</span>
                        <span className="text-xs text-gray-400">{formatDateTime(r.createdAt)}</span>
                      </div>
                      <StarRating value={r.rating} size="h-4 w-4" />
                      <p className="mt-1 text-sm text-gray-700">{r.comment}</p>
                      {r.replyContent && <p className="mt-2 border-l-2 border-blue-200 pl-3 text-xs text-gray-600"><span className="font-semibold">Tiệm trả lời:</span> {r.replyContent}</p>}
                    </li>
                  ))}
                </ul>
              )}
              {state.page + 1 < state.totalPages && (
                <button type="button" onClick={loadMore} disabled={state.loading} className="my-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                  {state.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />} Xem thêm đánh giá
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
