import { useCallback, useEffect, useState } from 'react';
import { Loader2, MessageSquareText, RefreshCw } from 'lucide-react';
import { fetchReviewsForStaff, fetchUnrepliedReviewCount, replyReview } from '../api/adminApi';
import { getErrorMessage } from '../api/axiosClient';
import { Alert, useToast } from '../components/common/Toast';
import StarRating from '../components/orders/StarRating';
import { formatDateTime } from '../utils/format';

const PAGE_SIZE = 10;
const MAX_REPLY = 1000;

const FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'unreplied', label: 'Chưa trả lời' },
  { key: '5', label: '5 sao' },
  { key: '4', label: '4 sao' },
  { key: 'low', label: '1-3 sao' },
];

/** Bộ lọc -> tham số API. "1-3 sao" lọc theo từng mức 3, 2 hoặc 1 sao (chọn ở ô bên cạnh). */
function paramsOf(filter, lowRating) {
  if (filter === 'unreplied') return { unreplied: true };
  if (filter === '5' || filter === '4') return { rating: Number(filter) };
  if (filter === 'low') return { rating: lowRating };
  return {};
}

/**
 * Quản lý đánh giá (ADMIN + nhân viên giặt): xem đánh giá của khách theo từng đơn / gói và trả lời từng đánh giá.
 * Câu trả lời hiện công khai dưới đánh giá ở trang chủ và trang chi tiết gói; lần trả lời đầu tiên có gửi email báo khách.
 */
export default function ReviewManagement() {
  const toast = useToast();
  const [filter, setFilter] = useState('unreplied');
  const [lowRating, setLowRating] = useState(3);
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 0, totalElements: 0 });
  const [unreplied, setUnreplied] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    Promise.all([fetchReviewsForStaff({ ...paramsOf(filter, lowRating), page, size: PAGE_SIZE }), fetchUnrepliedReviewCount()])
      .then(([d, c]) => {
        setData(d);
        setUnreplied(c.count);
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [filter, lowRating, page]);

  useEffect(() => {
    load();
  }, [load]);

  const changeFilter = (key) => {
    setFilter(key);
    setPage(0);
  };

  /** Cập nhật một đánh giá sau khi lưu; ở bộ lọc "Chưa trả lời" thì đánh giá vừa trả lời rời khỏi danh sách. */
  const onSaved = (updated, wasUnreplied) => {
    setData((d) => ({
      ...d,
      content: filter === 'unreplied' && updated.replyContent
        ? d.content.filter((r) => r.id !== updated.id)
        : d.content.map((r) => (r.id === updated.id ? updated : r)),
    }));
    if (wasUnreplied && updated.replyContent) setUnreplied((n) => Math.max(0, n - 1));
    if (!wasUnreplied && !updated.replyContent) setUnreplied((n) => n + 1);
    toast.success(updated.replyContent ? 'Đã lưu câu trả lời' : 'Đã gỡ câu trả lời');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><MessageSquareText className="h-6 w-6 text-blue-600" /> Đánh giá của khách</h1>
          <p className="mt-1 text-sm text-gray-500">Trả lời từng đánh giá. Câu trả lời hiện công khai dưới đánh giá; lần trả lời đầu tiên có gửi email báo cho khách.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <RefreshCw className="h-4 w-4" /> Tải lại
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc đánh giá">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} onClick={() => changeFilter(f.key)}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition ${filter === f.key ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}>
            {f.label}
            {f.key === 'unreplied' && unreplied > 0 && (
              <span className={`ml-1.5 rounded-full px-1.5 text-xs font-semibold ${filter === f.key ? 'bg-white text-blue-700' : 'bg-red-500 text-white'}`}>{unreplied}</span>
            )}
          </button>
        ))}
        {filter === 'low' && (
          <select value={lowRating} onChange={(e) => { setLowRating(Number(e.target.value)); setPage(0); }} aria-label="Số sao"
            className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
            <option value={3}>3 sao</option>
            <option value={2}>2 sao</option>
            <option value={1}>1 sao</option>
          </select>
        )}
      </div>

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-blue-600" /></div>
      ) : data.content.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-gray-300 py-12 text-center text-sm text-gray-500">
          {filter === 'unreplied' ? 'Đã trả lời hết đánh giá.' : 'Không có đánh giá nào.'}
        </p>
      ) : (
        <ul className="mt-5 space-y-3">
          {data.content.map((r) => <ReviewItem key={r.id} review={r} onSaved={onSaved} />)}
        </ul>
      )}

      {data.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3 text-sm">
          <button type="button" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Trước</button>
          <span className="text-gray-600">Trang {page + 1}/{data.totalPages}</span>
          <button type="button" disabled={page >= data.totalPages - 1 || loading} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Sau</button>
        </div>
      )}
    </div>
  );
}

/** Một đánh giá: thông tin khách / đơn / gói, nội dung, và ô trả lời (sửa / gỡ được). */
function ReviewItem({ review, onSaved }) {
  const [editing, setEditing] = useState(!review.replyContent);
  const [text, setText] = useState(review.replyContent ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (content) => {
    setSaving(true);
    setError('');
    try {
      const updated = await replyReview(review.id, content);
      setText(updated.replyContent ?? '');
      setEditing(!updated.replyContent);
      onSaved(updated, !review.replyContent);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className={`rounded-xl border bg-white p-4 ${review.replyContent ? 'border-gray-200' : 'border-amber-300'}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <StarRating value={review.rating} size="h-4 w-4" />
        <span className="font-semibold text-gray-900">{review.customerName}</span>
        <span className="text-gray-500">Đơn #{review.orderId}</span>
        <span className="text-xs text-gray-400">{formatDateTime(review.createdAt)}</span>
        {!review.replyContent && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800">Chưa trả lời</span>}
        {review.hidden && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">Đang ẩn</span>}
      </div>
      {review.serviceNames?.length > 0 && <p className="mt-1 text-xs text-gray-500">Dịch vụ: {review.serviceNames.join(', ')}</p>}
      <p className={`mt-2 ${review.comment ? 'text-gray-800' : 'italic text-gray-400'}`}>{review.comment || 'Khách không viết nhận xét.'}</p>

      <div className="mt-3 border-l-2 border-blue-200 pl-3">
        {!editing ? (
          <>
            <p className="text-sm text-gray-700"><span className="font-semibold text-blue-800">Tiệm trả lời:</span> {review.replyContent}</p>
            <p className="mt-0.5 text-xs text-gray-400">{formatDateTime(review.repliedAt)}</p>
            <div className="mt-2 flex gap-3 text-sm">
              <button type="button" onClick={() => setEditing(true)} className="font-medium text-blue-700 hover:underline">Sửa</button>
              <button type="button" disabled={saving} onClick={() => save('')} className="font-medium text-gray-500 hover:text-red-600 disabled:opacity-50">Gỡ câu trả lời</button>
            </div>
          </>
        ) : (
          <>
            <label htmlFor={`reply-${review.id}`} className="sr-only">Trả lời đánh giá của {review.customerName}</label>
            <textarea id={`reply-${review.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={MAX_REPLY}
              placeholder="Cảm ơn bạn đã tin dùng dịch vụ..." className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500" />
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <button type="button" disabled={saving || !text.trim()} onClick={() => save(text.trim())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu trả lời
              </button>
              {review.replyContent && (
                <button type="button" onClick={() => { setText(review.replyContent); setEditing(false); }} className="text-sm text-gray-500 hover:underline">Hủy</button>
              )}
              <span className="ml-auto text-xs text-gray-400">{text.length}/{MAX_REPLY}</span>
            </div>
          </>
        )}
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
    </li>
  );
}
