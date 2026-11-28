import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Loader2, Percent, Quote, ShieldCheck, Sparkles, Truck, ArrowRight, CalendarCheck, PackageCheck, WashingMachine } from 'lucide-react';
import { fetchPromotions, fetchServiceReviews, fetchServices } from '../api/laundryApi';
import { getErrorMessage } from '../api/axiosClient';
import { formatDateTime, formatVND } from '../utils/format';
import { Alert } from '../components/common/Toast';
import StarRating from '../components/orders/StarRating';
import ServiceIcon from '../components/common/ServiceIcon';
import HeroPanel from '../components/home/HeroPanel';
import { useAuth } from '../context/AuthContext';
import { HOME_BY_ROLE } from '../config/navigation';
import { serviceKind } from '../utils/serviceKind';

const STEPS = [
  { icon: CalendarCheck, title: 'Đặt lịch', text: 'Chọn dịch vụ và giờ hẹn ngay trên website.' },
  { icon: Truck, title: 'Lấy đồ tận nơi', text: 'Nhân viên đến lấy đồ, hoặc bạn tự mang đến tiệm.' },
  { icon: WashingMachine, title: 'Giặt sấy chuyên nghiệp', text: 'Phân loại, giặt sấy, ủi theo đúng chất liệu vải.' },
  { icon: PackageCheck, title: 'Nhận đồ sạch', text: 'Theo dõi tiến độ và nhận đồ đã gấp gọn.' },
];

const PROMISES = [
  { icon: Sparkles, title: 'Sạch & thơm', text: 'Dùng hóa chất an toàn cho da, kiểm tra từng món trước khi trả.' },
  { icon: Clock, title: 'Đúng hẹn', text: 'Có gói giặt nhanh trong ngày cho khách cần gấp.' },
  { icon: ShieldCheck, title: 'Minh bạch', text: 'Giá niêm yết rõ ràng, thanh toán tiền mặt hoặc VNPay.' },
  { icon: Percent, title: 'Ưu đãi thường xuyên', text: 'Nhiều mã khuyến mãi cho khách mới và khách thân thiết.' },
];

const ALL_GROUP = 'Tất cả';

const REVIEW_SERVICE_LIMIT = 8; // đánh giá được lấy theo từng dịch vụ trong API, nên trang chủ lấy mẫu từ vài dịch vụ đầu

export default function HomePage() {
  // admin / nhân viên không đặt đơn: các nút "Đặt giặt" đổi thành lối vào trang quản lý
  const { role, isAuthenticated } = useAuth();
  const isStaff = isAuthenticated && (role === 'ADMIN' || role === 'EMPLOYEE');
  const [services, setServices] = useState([]);
  const [ratings, setRatings] = useState({}); // { [serviceId]: { average, total } }
  const [reviews, setReviews] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [group, setGroup] = useState(ALL_GROUP);

  // nhóm dịch vụ (Giặt sấy theo gói, Giặt giày...) để lọc bảng giá; chỉ hiện nhóm đang có dịch vụ
  const groups = [ALL_GROUP, ...new Set(services.map((s) => serviceKind(s).label))];
  const shownServices = group === ALL_GROUP ? services : services.filter((s) => serviceKind(s).label === group);
  // dịch vụ minh họa ở banner: gói giặt sấy rẻ nhất đang bán
  const heroService = services.filter((s) => serviceKind(s).label === 'Giặt sấy theo gói').sort((a, b) => a.price - b.price)[0];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    fetchServices()
      .then(async (list) => {
        if (cancelled) return;
        setServices(list);
        setLoading(false);

        // đánh giá chỉ là phần thêm: nếu lỗi thì bảng giá vẫn hiện
        const results = await Promise.allSettled(list.slice(0, REVIEW_SERVICE_LIMIT).map((s) => fetchServiceReviews(s.id, 0, 6)));
        if (cancelled) return;
        const nextRatings = {};
        const seen = new Map(); // một đánh giá có thể thuộc nhiều dịch vụ: chỉ giữ một lần
        results.forEach((result, index) => {
          if (result.status !== 'fulfilled') return;
          const data = result.value;
          nextRatings[list[index].id] = { average: data.averageRating, total: data.totalReviews };
          data.reviews.forEach((r) => seen.set(r.id, r));
        });
        setRatings(nextRatings);
        setReviews(
          [...seen.values()]
            .filter((r) => r.rating >= 4 && r.comment)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 6),
        );
      })
      .catch((e) => {
        if (!cancelled) {
          setError(getErrorMessage(e));
          setLoading(false);
        }
      });

    fetchPromotions().then((p) => !cancelled && setPromotions(p)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reload]);

  return (
    <div>
      {/* banner đầu trang: lời chào + minh họa một đơn đang được theo dõi */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/40 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-sky-400/25 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-sky-100 ring-1 ring-white/15">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" /> Giặt theo gói · không cần tự cân đồ
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Đồ sạch thơm,<br />
              <span className="bg-gradient-to-r from-sky-300 to-amber-200 bg-clip-text text-transparent">giao tận cửa nhà.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">
              Chọn gói, hẹn giờ lấy đồ và theo dõi từng bước từ lúc nhận đến lúc giao. Thanh toán VNPay hoặc tiền mặt.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={isStaff ? HOME_BY_ROLE[role] : '/booking'} className="flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300">
                {isStaff ? 'Vào trang quản lý' : 'Đặt giặt ngay'} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#bang-gia" className="rounded-xl px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10">Xem bảng giá</a>
            </div>
            <ul className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/10 pt-6 text-sm">
              <li><Truck className="h-5 w-5 text-sky-300" /><p className="mt-2 font-semibold">Lấy &amp; giao tận nơi</p><p className="text-slate-400">hoặc mang tới tiệm</p></li>
              <li><Clock className="h-5 w-5 text-sky-300" /><p className="mt-2 font-semibold">Gói lấy trong ngày</p><p className="text-slate-400">cho đồ cần gấp</p></li>
              <li><ShieldCheck className="h-5 w-5 text-sky-300" /><p className="mt-2 font-semibold">Giá niêm yết</p><p className="text-slate-400">biết trước khi đặt</p></li>
            </ul>
          </div>

          {/* bên phải: giá rẻ nhất + thẻ đổi theo người xem (ví dụ / đơn thật / lối tắt quản lý) */}
          <div className="relative mx-auto hidden w-full max-w-md lg:block">
            <div className="mb-4 ml-auto w-fit rotate-2 rounded-2xl bg-white/10 p-4 shadow-xl ring-1 ring-white/15 backdrop-blur">
              <p className="text-xs text-slate-300">Giặt sấy chỉ từ</p>
              <p className="mt-1 font-semibold">{heroService ? heroService.name : 'Gói giặt sấy 6 kg'}</p>
              {heroService && <p className="text-lg font-bold text-amber-300">{formatVND(heroService.price)}</p>}
            </div>
            <HeroPanel />
          </div>
        </div>
      </section>

      {/* khuyến mãi */}
      {promotions.length > 0 && (
        <section className="border-b border-amber-200 bg-amber-50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-6 lg:px-8">
            <span className="flex items-center gap-2 font-semibold text-amber-800"><Percent className="h-4 w-4" /> Ưu đãi đang diễn ra</span>
            {promotions.map((p) => (
              <span key={p.id} className="text-amber-900">
                <span className="rounded border border-dashed border-amber-500 bg-white px-2 py-0.5 font-mono text-xs font-bold">{p.code}</span>{' '}
                giảm {Number(p.discountPercent)}%{p.subtitle ? ` ${p.subtitle}` : ''} · đến {formatDateTime(p.endDate)}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* bảng giá */}
      <section id="bang-gia" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-center text-3xl font-bold text-gray-900">Bảng giá dịch vụ</h2>
        <p className="mt-2 text-center text-gray-500">Giá niêm yết rõ ràng, không phát sinh chi phí ẩn.</p>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
        ) : error ? (
          <Alert variant="error" className="mx-auto mt-8 max-w-xl">
            {error} <button type="button" onClick={() => setReload((n) => n + 1)} className="font-semibold underline">Thử lại</button>
          </Alert>
        ) : services.length === 0 ? (
          <p className="py-12 text-center text-gray-500">Bảng giá đang được cập nhật.</p>
        ) : (
          <>
          <div className="mt-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Lọc theo nhóm dịch vụ">
            {groups.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={group === g}
                onClick={() => setGroup(g)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${group === g ? 'bg-slate-900 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'}`}
              >
                {g}
              </button>
            ))}
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {shownServices.map((s) => {
              const rating = ratings[s.id];
              return (
                <article key={s.id} className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition hover:shadow-md">
                  <ServiceIcon service={s} size="banner" />
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-semibold text-gray-900">{s.name}</h3>
                    <p className="mt-1 text-2xl font-bold text-blue-700">{formatVND(s.price)}<span className="text-sm font-normal text-gray-500"> / {s.unit}</span></p>
                    {s.description && <p className="mt-2 flex-1 text-sm text-gray-500">{s.description}</p>}
                    {rating?.total > 0 && (
                      <p className="mt-3 flex items-center gap-1 text-sm text-gray-600">
                        <StarRating value={rating.average} size="h-4 w-4" /> {rating.average.toFixed(1)} ({rating.total})
                      </p>
                    )}
                    {!isStaff && (
                      <Link to={`/booking?service=${s.id}`} className="mt-4 rounded-lg bg-blue-600 py-2 text-center text-sm font-semibold text-white hover:bg-blue-700">Đặt dịch vụ này</Link>
                    )}
                    {isStaff && role === 'ADMIN' && (
                      <Link to="/admin/services" className="mt-4 rounded-lg border border-gray-300 py-2 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50">Sửa trong Quản lý dịch vụ</Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          </>
        )}
      </section>

      {/* quy trình */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold text-gray-900">Quy trình đơn giản</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="text-center">
                <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Icon className="h-8 w-8" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">{index + 1}</span>
                </span>
                <h3 className="mt-4 font-semibold text-gray-900">{title}</h3>
                <p className="mt-1 text-sm text-gray-500">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* cam kết */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-center text-3xl font-bold text-gray-900">Cam kết của chúng tôi</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
              <Icon className="h-8 w-8 text-blue-600" />
              <h3 className="mt-3 font-semibold text-gray-900">{title}</h3>
              <p className="mt-1 text-sm text-gray-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* đánh giá */}
      {reviews.length > 0 && (
        <section className="bg-blue-50 py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold text-gray-900">Khách hàng nói gì về chúng tôi</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => (
                <figure key={r.id} className="flex flex-col rounded-2xl bg-white p-6 shadow-sm">
                  <Quote className="h-6 w-6 text-blue-200" />
                  <StarRating value={r.rating} size="h-4 w-4" />
                  <blockquote className="mt-2 flex-1 text-sm text-gray-700">{r.comment}</blockquote>
                  <figcaption className="mt-4 text-sm font-semibold text-gray-900">{r.customerName}</figcaption>
                  {r.replyContent && <p className="mt-3 rounded-lg bg-gray-50 p-3 text-xs text-gray-600"><span className="font-semibold">Phản hồi từ tiệm:</span> {r.replyContent}</p>}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* lời kêu gọi hành động ở cuối trang */}
      <section className="mx-auto max-w-4xl px-4 py-14 text-center">
        <h2 className="text-2xl font-bold text-gray-900">{isStaff ? 'Quay lại công việc?' : 'Sẵn sàng có quần áo sạch thơm?'}</h2>
        <Link to={isStaff ? HOME_BY_ROLE[role] : '/booking'} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-8 py-3 text-sm font-semibold text-white hover:bg-blue-700">
          {isStaff ? 'Vào trang quản lý' : 'Đặt giặt ngay'} <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}
