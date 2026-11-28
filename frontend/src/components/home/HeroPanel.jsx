import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CheckCircle2, PackageCheck, Truck, WashingMachine } from 'lucide-react';
import { fetchMyOrders } from '../../api/laundryApi';
import { useAuth } from '../../context/AuthContext';
import { NAV_LINKS, ROLE_LABELS } from '../../config/navigation';
import { ORDER_STATUS, ORDER_STEPS } from '../../config/orders';
import { formatDateTime, formatVND } from '../../utils/format';

const STEP_LABELS = { PENDING: 'Đã đặt lịch', PROCESSING: 'Tiệm đã nhận đơn', WASHING: 'Đang giặt sấy', COMPLETED: 'Hoàn thành' };
const STEP_ICONS = { PENDING: CalendarCheck, PROCESSING: Truck, WASHING: WashingMachine, COMPLETED: PackageCheck };

/** Thẻ trắng dùng chung cho cả ba kiểu. */
function Card({ children }) {
  return <div className="rounded-3xl bg-white p-6 text-slate-900 shadow-2xl shadow-blue-950/50">{children}</div>;
}

/** Các bước của một đơn: bước đã qua tô xanh, bước hiện tại có vòng sáng. */
function Steps({ status, firstTime }) {
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="mt-6 space-y-4">
      {ORDER_STEPS.map((step, index) => {
        const Icon = STEP_ICONS[step];
        const done = index <= current;
        const isCurrent = index === current;
        return (
          <li key={step} className="flex items-center gap-3">
            <span className={`flex h-9 w-9 items-center justify-center rounded-full ${isCurrent ? 'bg-blue-600 text-white ring-4 ring-blue-100' : done ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
              <Icon className="h-4 w-4" />
            </span>
            <span className={`flex-1 text-sm ${done ? 'font-semibold' : 'text-slate-400'}`}>{STEP_LABELS[step]}</span>
            {index === 0 && firstTime && <span className="text-xs text-slate-400">{firstTime}</span>}
            {isCurrent && index > 0 && <span className="text-xs font-medium text-blue-600">hiện tại</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Khách chưa đăng nhập / chưa có đơn: thẻ VÍ DỤ, ghi rõ là minh họa để không ai tưởng là đơn thật. */
function ExampleCard({ loggedIn }) {
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ví dụ minh họa</p>
          <p className="text-lg font-bold">Theo dõi đơn từng bước</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">Mẫu</span>
      </div>
      <Steps status="WASHING" />
      <Link to={loggedIn ? '/booking' : '/register'} className="mt-6 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        {loggedIn ? 'Đặt đơn đầu tiên của bạn' : 'Tạo tài khoản để theo dõi đơn'} <ArrowRight className="h-4 w-4" />
      </Link>
    </Card>
  );
}

/** Khách đã có đơn: hiện ĐƠN THẬT gần nhất lấy từ server. */
function LatestOrderCard({ order }) {
  const status = ORDER_STATUS[order.status];
  const cancelled = order.status === 'CANCELLED';
  return (
    <Card>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Đơn gần nhất của bạn</p>
          <p className="text-lg font-bold">#{order.id}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status?.badge ?? 'bg-slate-100 text-slate-600'}`}>{status?.label ?? order.status}</span>
      </div>
      <p className="mt-1 truncate text-sm text-slate-500">{order.items.map((i) => `${i.serviceName} × ${i.quantity}`).join(', ')}</p>
      {cancelled ? (
        <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">Đơn này đã bị hủy.</p>
      ) : (
        <Steps status={order.status} firstTime={formatDateTime(order.orderedAt)} />
      )}
      <div className="mt-6 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm">
        <span className="text-slate-500">{order.paymentStatus === 'PAID' ? 'Đã thanh toán' : 'Chưa thanh toán'}</span>
        <span className="font-bold text-blue-700">{formatVND(order.totalAmount)}</span>
      </div>
      <Link to="/my-orders" className="mt-3 flex items-center justify-center gap-1 text-sm font-semibold text-blue-700 hover:underline">
        Xem tất cả đơn <ArrowRight className="h-4 w-4" />
      </Link>
    </Card>
  );
}

/** Admin / nhân viên: không đặt đơn, nên thay bằng lối tắt tới các trang quản lý của đúng vai trò. */
function StaffCard({ role, name }) {
  const links = NAV_LINKS[role] ?? [];
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Xin chào, {name}</p>
      <p className="text-lg font-bold">Bạn đang đăng nhập với quyền {ROLE_LABELS[role]?.toLowerCase()}</p>
      <ul className="mt-5 space-y-2">
        {links.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-blue-50 hover:text-blue-700">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-blue-600 shadow-sm"><Icon className="h-4 w-4" /></span>
              <span className="flex-1">{label}</span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400"><CheckCircle2 className="h-3.5 w-3.5" /> Đặt đơn chỉ dành cho tài khoản khách hàng.</p>
    </Card>
  );
}

/**
 * Thẻ bên phải banner trang chủ, đổi theo người đang xem:
 *  - khách vãng lai / khách chưa có đơn -> thẻ ví dụ (ghi rõ "Ví dụ minh họa")
 *  - khách đã có đơn                    -> đơn thật gần nhất
 *  - admin / nhân viên                  -> lối tắt tới trang quản lý
 */
export default function HeroPanel() {
  const { user, role, isAuthenticated } = useAuth();
  const isCustomer = isAuthenticated && role === 'CUSTOMER';
  const [latest, setLatest] = useState(null);

  useEffect(() => {
    if (!isCustomer) return undefined;
    let cancelled = false;
    fetchMyOrders()
      .then((orders) => !cancelled && setLatest(orders[0] ?? null)) // server trả đơn mới nhất trước
      .catch(() => !cancelled && setLatest(null)); // lỗi thì vẫn hiện thẻ ví dụ, không làm hỏng trang chủ
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  if (isAuthenticated && (role === 'ADMIN' || role === 'EMPLOYEE')) {
    return <StaffCard role={role} name={user?.fullName ?? ''} />;
  }
  if (isCustomer && latest) return <LatestOrderCard order={latest} />;
  return <ExampleCard loggedIn={isCustomer} />;
}

