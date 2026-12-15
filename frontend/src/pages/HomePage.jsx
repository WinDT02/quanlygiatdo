import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, Camera, Clock, Flame, Loader2, MessageSquareText, Phone, Scale, Tag, Truck } from 'lucide-react';
import { fetchBestSellers, fetchPromotions, fetchServiceReviews, fetchServices } from '../api/laundryApi';
import { getErrorMessage } from '../api/axiosClient';
import { formatDateTime, formatVND } from '../utils/format';
import { Alert } from '../components/common/Toast';
import StarRating from '../components/orders/StarRating';
import ServiceIcon from '../components/common/ServiceIcon';
import HeroCarousel from '../components/home/HeroCarousel';
import Testimonials from '../components/home/Testimonials';
import { serviceKind } from '../utils/serviceKind';

const FACTS = [
  { icon: Truck, title: 'Lấy & giao tận nơi', text: 'Phí ship 15.000đ, hoặc mang tới tiệm' },
  { icon: Scale, title: 'Tính theo kg', text: 'Chọn mốc 3, 6 hoặc 10 kg, biết giá ngay' },
  { icon: Clock, title: 'Giặt nhanh trong ngày', text: 'Gói nhanh xong trong 6 giờ' },
  { icon: Camera, title: 'Ảnh bàn giao', text: 'Shipper chụp ảnh khi giao đồ' },
];

const STEPS = [
  { title: 'Đặt đơn trên web', text: 'Chọn gói và mốc kg, hệ thống tự áp mã giảm giá có lợi nhất.' },
  { title: 'Shipper tới lấy đồ', text: 'Shipper gọi trước rồi tới lấy, hoặc bạn tự mang đồ tới tiệm.' },
  { title: 'Tiệm giặt, sấy, gấp', text: 'Phân loại theo chất liệu, cân lại và báo nếu có phụ thu.' },
  { title: 'Giao trả tận tay', text: 'Shipper giao đồ, chụp ảnh bàn giao, thu tiền nếu chưa trả online.' },
];

const ALL_GROUP = 'Tất cả';

/** Trang chủ cho khách (nhân viên / shipper / admin được App đưa thẳng tới trang làm việc). */
export default function HomePage() {
  const [services, setServices] = useState([]);
  const [ratings, setRatings] = useState({}); // { [serviceId]: { average, total } }
  const [bestSellers, setBestSellers] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [group, setGroup] = useState(ALL_GROUP);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchServices()
      .then(async (list) => {
        if (cancelled) return;
        setServices(list);
        setLoading(false);
        // điểm đánh giá của từng dịch vụ (chỉ cần số tổng): lỗi thì bảng giá vẫn hiện
        const results = await Promise.allSettled(list.map((s) => fetchServiceReviews(s.id, 0, 1)));
        if (cancelled) return;
        const next = {};
        results.forEach((r, i) => {
          if (r.status === 'fulfilled') next[list[i].id] = { average: r.value.averageRating, total: r.value.totalReviews };
        });
        setRatings(next);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(getErrorMessage(e));
          setLoading(false);
        }
      });
    fetchBestSellers(90, 4).then((b) => !cancelled && setBestSellers(b)).catch(() => {});
    fetchPromotions().then((p) => !cancelled && setPromotions(p)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const groups = [ALL_GROUP, ...new Set(services.map((s) => serviceKind(s).label))];
  const shownServices = group === ALL_GROUP ? services : services.filter((s) => serviceKind(s).label === group);
  // hạng bán chạy theo id dịch vụ: { [id]: 1 | 2 | 3 ... }
  const rankById = useMemo(() => Object.fromEntries(bestSellers.map((b, i) => [b.serviceId, i + 1])), [bestSellers]);
  const topServices = bestSellers.map((b) => ({ ...b, service: services.find((s) => s.id === b.serviceId) })).filter((b) => b.service);

  return (
    <div className="bg-gray-50">
      <HeroCarousel />

      {/* vài điều cần biết, nền trắng đơn giản */}
      <section className="border-b border-gray-200 bg-white">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-y-4 px-4 py-6 sm:px-6 lg:grid-cols-4 lg:px-8">
          {FACTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 pr-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
              <span>
                <span className="block text-sm font-semibold text-gray-900">{title}</span>
                <span className="block text-xs text-gray-500">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* khuyến mãi */}
      {promotions.length > 0 && (
        <section className="bg-amber-50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-6 lg:px-8">
            <span className="flex items-center gap-1.5 font-semibold text-amber-900"><Tag className="h-4 w-4" /> Khuyến mãi</span>
            {promotions.map((p) => (
              <span key={p.id} className="text-amber-900">
                <b className="font-mono">{p.code}</b> giảm {Number(p.discountPercent)}%
                {p.serviceNames?.length ? ` cho ${p.serviceNames.length} gói` : ' mọi gói'} · đến {formatDateTime(p.endDate)}
              </span>
            ))}
            <Link to="/my-promotions" className="ml-auto font-medium text-amber-900 underline">Xem mã của tôi</Link>
          </div>
        </section>
      )}

      {/* bán chạy */}
      {topServices.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Flame className="h-6 w-6 text-orange-500" /> Được đặt nhiều nhất</h2>
              <p className="mt-1 text-gray-500">Các gói khách chọn nhiều nhất trong 3 tháng gần đây.</p>
            </div>
          </div>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {topServices.map(({ service: s, orderCount }, i) => (
              <li key={s.id} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-700'}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <Link to={`/services/${s.id}`} className="block truncate font-semibold text-gray-900 hover:text-blue-700">{s.name}</Link>
                  <p className="text-sm text-gray-500">{formatVND(s.price)} · {orderCount} lượt đặt</p>
                </div>
                <Link to={`/booking?service=${s.id}`} className="shrink-0 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800">Đặt</Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* bảng giá */}
      <section id="bang-gia" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">Bảng giá dịch vụ</h2>
        <p className="mt-1 text-gray-500">Giá niêm yết. Gói theo kg chọn một mốc 3, 6 hoặc 10 kg.</p>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
        ) : error ? (
          <Alert variant="error" className="mt-6 max-w-xl">
            {error} <button type="button" onClick={() => setReload((n) => n + 1)} className="font-semibold underline">Thử lại</button>
          </Alert>
        ) : services.length === 0 ? (
          <p className="py-12 text-gray-500">Bảng giá đang được cập nhật.</p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Lọc theo nhóm dịch vụ">
              {groups.map((g) => (
                <button key={g} type="button" role="tab" aria-selected={group === g} onClick={() => setGroup(g)}
                  className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition ${group === g ? 'bg-blue-700 text-white' : 'bg-white text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50'}`}>
                  {g}
                </button>
              ))}
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {shownServices.map((s) => {
                const rating = ratings[s.id];
                const rank = rankById[s.id];
                return (
                  <article key={s.id} className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white">
                    <Link to={`/services/${s.id}`} className="relative block" aria-label={`Xem chi tiết ${s.name}`}>
                      <ServiceIcon service={s} size="banner" />
                      {rank && rank <= 3 && (
                        <span className="absolute left-3 top-3 flex items-center gap-1 rounded bg-orange-500 px-2 py-0.5 text-xs font-bold text-white">
                          <Flame className="h-3.5 w-3.5" /> Bán chạy{rank === 1 ? ' nhất' : ''}
                        </span>
                      )}
                    </Link>
                    <div className="flex flex-1 flex-col p-4">
                      <Link to={`/services/${s.id}`} className="font-semibold text-gray-900 hover:text-blue-700">{s.name}</Link>
                      <p className="mt-1 text-xl font-bold text-blue-800">{formatVND(s.price)}<span className="text-sm font-normal text-gray-500"> / {s.unit}</span></p>
                      {s.maxKg && <p className="text-xs text-gray-500">Mốc {s.maxKg} kg, cân dư tính phụ thu</p>}
                      {s.description && <p className="mt-2 line-clamp-2 flex-1 text-sm text-gray-600">{s.description}</p>}
                      <Link to={`/services/${s.id}`} className="mt-3 flex items-center gap-1 text-sm text-gray-600 hover:text-blue-700">
                        {rating?.total > 0 ? (
                          <><StarRating value={rating.average} size="h-4 w-4" /> {rating.average.toFixed(1)} ({rating.total} đánh giá)</>
                        ) : (
                          <><MessageSquareText className="h-4 w-4" /> Chưa có đánh giá</>
                        )}
                      </Link>
                      <Link to={`/booking?service=${s.id}`} className="mt-3 rounded-md bg-blue-700 py-2 text-center text-sm font-semibold text-white hover:bg-blue-800">Đặt gói này</Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* đánh giá theo từng dịch vụ, khung có thanh cuộn */}
      <Testimonials services={services} ratings={ratings} />

      {/* quy trình */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-gray-900">Cách đặt giặt</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="border-l-4 border-blue-700 bg-white py-3 pl-4 pr-3">
              <p className="text-sm font-semibold text-blue-700">Bước {i + 1}</p>
              <p className="mt-0.5 font-semibold text-gray-900">{title}</p>
              <p className="mt-1 text-sm text-gray-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* liên hệ nhanh */}
      <section className="bg-blue-800 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-lg font-semibold">Cần giặt gấp hay đồ đặc biệt?</p>
            <p className="text-blue-100">Gọi tiệm hoặc đặt trên web, shipper sẽ liên hệ lại ngay.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href="tel:0900000000" className="flex items-center gap-2 rounded-md border border-white/60 px-4 py-2 text-sm font-semibold hover:bg-white/10"><Phone className="h-4 w-4" /> 0900 000 000</a>
            <Link to="/booking" className="flex items-center gap-2 rounded-md bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-300"><Bike className="h-4 w-4" /> Đặt giặt</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
