import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageSquareText, Scale, Tag } from 'lucide-react';
import { fetchPromotions, fetchService, fetchServiceReviews } from '../api/laundryApi';
import { getErrorMessage } from '../api/axiosClient';
import { Alert } from '../components/common/Toast';
import ServiceIcon from '../components/common/ServiceIcon';
import StarRating from '../components/orders/StarRating';
import { OVERWEIGHT_FEE_PER_KG } from '../config/orders';
import { formatDateTime, formatVND } from '../utils/format';

const PAGE_SIZE = 10;

/** Trang chi tiết một gói: mô tả, cách tính theo kg, mã giảm giá dùng được cho gói, và toàn bộ đánh giá của khách. */
export default function ServiceDetailPage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [meta, setMeta] = useState({ average: 0, total: 0, page: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([fetchService(id), fetchServiceReviews(id, 0, PAGE_SIZE)])
      .then(([s, r]) => {
        if (cancelled) return;
        setService(s);
        setReviews(r.reviews);
        setMeta({ average: r.averageRating, total: r.totalReviews, page: r.page, totalPages: r.totalPages });
      })
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    fetchPromotions()
      .then((list) => !cancelled && setPromotions(list.filter((p) => !p.serviceIds?.length || p.serviceIds.includes(Number(id)))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const r = await fetchServiceReviews(id, meta.page + 1, PAGE_SIZE);
      setReviews((list) => [...list, ...r.reviews]);
      setMeta((m) => ({ ...m, page: r.page, totalPages: r.totalPages }));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }
  if (!service) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Alert variant="error">{error || 'Không tìm thấy gói dịch vụ'}</Alert>
        <Link to="/#bang-gia" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-700"><ArrowLeft className="h-4 w-4" /> Về bảng giá</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to="/#bang-gia" className="inline-flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4" /> Bảng giá</Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        {/* ảnh + giá */}
        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gray-100">
          <ServiceIcon service={service} size="banner" />
          <div className="p-6">
            <h1 className="text-2xl font-bold text-gray-900">{service.name}</h1>
            <p className="mt-2 text-3xl font-extrabold text-blue-700">{formatVND(service.price)}<span className="text-base font-normal text-gray-500"> / {service.unit}</span></p>
            <p className="mt-2 flex items-center gap-2 text-sm text-gray-600">
              <StarRating value={meta.average} size="h-4 w-4" />
              {meta.total > 0 ? `${meta.average.toFixed(1)} / 5 · ${meta.total} đánh giá` : 'Chưa có đánh giá'}
            </p>
            {service.description && <p className="mt-4 whitespace-pre-line text-gray-600">{service.description}</p>}
            <Link to={`/booking?service=${service.id}`} className="mt-6 block rounded-xl bg-blue-600 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700">Đặt gói này</Link>
          </div>
        </div>

        <div className="space-y-6">
          {/* cách tính theo kg */}
          {service.maxKg && (
            <section className="rounded-xl bg-sky-50 p-5 ring-1 ring-sky-100">
              <h2 className="flex items-center gap-2 font-semibold text-sky-900"><Scale className="h-5 w-5" /> Tính theo kg thế nào?</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-sky-900">
                <li>• Giá gói đã gồm <b>{service.maxKg} kg</b> đồ.</li>
                <li>• Lúc đặt, mỗi loại gói chỉ chọn một mốc (3, 6 hoặc 10 kg). Ít hơn {service.maxKg} kg vẫn tính giá gói.</li>
                <li>• Tiệm cân lại khi nhận đồ. Nếu nặng hơn {service.maxKg} kg, mỗi kg vượt tính phụ thu <b>{formatVND(OVERWEIGHT_FEE_PER_KG)}</b>.</li>
                <li>• Đồ nhiều thì chọn mốc lớn hơn sẽ rẻ hơn trả phụ thu.</li>
              </ul>
            </section>
          )}

          {/* mã dùng được cho gói */}
          <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Tag className="h-5 w-5 text-amber-500" /> Mã giảm giá dùng cho gói này</h2>
            {promotions.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">Hiện chưa có mã nào cho gói này.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {promotions.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-sm">
                    <span>
                      <span className="font-mono font-bold text-amber-900">{p.code}</span>
                      <span className="ml-2 text-amber-900">giảm {Number(p.discountPercent)}%</span>
                      <span className="block text-xs text-amber-700">{p.serviceIds?.length ? 'Chỉ cho một số gói' : 'Dùng cho mọi gói'} · đến {formatDateTime(p.endDate)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* đánh giá */}
          <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><MessageSquareText className="h-5 w-5 text-blue-600" /> Đánh giá của khách ({meta.total})</h2>
            {error && <Alert variant="error" className="mt-3">{error}</Alert>}
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">Chưa có ai đánh giá gói này. Đặt thử và để lại cảm nhận nhé!</p>
            ) : (
              <div className="scroll-thin mt-3 max-h-[28rem] overflow-y-auto pr-2">
              <ul className="divide-y divide-gray-100">
                {reviews.map((r) => (
                  <li key={r.id} className="py-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-900">{r.customerName}</span>
                      <span className="text-xs text-gray-400">{formatDateTime(r.createdAt)}</span>
                    </div>
                    <StarRating value={r.rating} size="h-4 w-4" />
                    <p className="mt-1 text-sm text-gray-700">{r.comment}</p>
                    {r.replyContent && <p className="mt-2 rounded-lg bg-gray-50 p-3 text-xs text-gray-600"><span className="font-semibold">Tiệm phản hồi:</span> {r.replyContent}</p>}
                  </li>
                ))}
              </ul>
              {meta.page + 1 < meta.totalPages && (
                <button type="button" onClick={loadMore} disabled={loadingMore} className="my-2 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />} Xem thêm đánh giá
                </button>
              )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
