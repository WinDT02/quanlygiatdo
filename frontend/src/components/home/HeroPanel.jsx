import { Link } from 'react-router-dom';
import { ArrowRight, Bike, CalendarCheck, PackageCheck, WashingMachine } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ORDER_STEPS } from '../../config/orders';

const STEP_LABELS = { PENDING: 'Đã đặt đơn', PROCESSING: 'Tiệm nhận đồ & giặt sấy', DELIVERING: 'Shipper đang giao', COMPLETED: 'Nhận đồ, chụp ảnh bàn giao' };
const STEP_ICONS = { PENDING: CalendarCheck, PROCESSING: WashingMachine, DELIVERING: Bike, COMPLETED: PackageCheck };
const EXAMPLE_STATUS = 'DELIVERING';

/**
 * Thẻ bên phải banner trang chủ: VÍ DỤ minh họa cách theo dõi một đơn (ghi rõ "Ví dụ minh họa" để không ai tưởng là đơn thật).
 * Không hiện đơn thật của khách ở trang chủ nữa: khách xem đơn trong mục "Đơn của tôi".
 * Nhân viên / shipper / admin không vào trang chủ (được đưa thẳng tới trang làm việc), nên không cần thẻ riêng cho họ.
 */
export default function HeroPanel() {
  const { isAuthenticated } = useAuth();
  const current = ORDER_STEPS.indexOf(EXAMPLE_STATUS);
  return (
    <div className="rounded-3xl bg-white p-6 text-slate-900 shadow-2xl shadow-blue-950/50">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ví dụ minh họa</p>
          <p className="text-lg font-bold">Theo dõi đơn từng bước</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">Mẫu</span>
      </div>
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
              {isCurrent && <span className="text-xs font-medium text-blue-600">hiện tại</span>}
            </li>
          );
        })}
      </ol>
      <Link to={isAuthenticated ? '/booking' : '/register'} className="mt-6 flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
        {isAuthenticated ? 'Đặt đơn ngay' : 'Tạo tài khoản để đặt và theo dõi đơn'} <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
