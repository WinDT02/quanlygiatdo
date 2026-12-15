import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgePercent, CheckCircle2, Copy, History, Loader2, Ticket } from 'lucide-react';
import { fetchMyOrders, fetchPromotions, fetchServices } from '../api/laundryApi';
import { getErrorMessage } from '../api/axiosClient';
import { Alert, useToast } from '../components/common/Toast';
import { formatDateTime, formatVND } from '../utils/format';

/**
 * "Ưu đãi của tôi": khách xem
 *  - các mã đang dùng được, mỗi mã dùng cho gói nào;
 *  - các mã mình đã dùng ở những đơn trước (mã, đơn, số tiền được giảm) và tổng tiền đã tiết kiệm.
 */
export default function MyPromotionsPage() {
  const toast = useToast();
  const [promotions, setPromotions] = useState([]);
  const [orders, setOrders] = useState([]);
  const [serviceCount, setServiceCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchPromotions(), fetchMyOrders(), fetchServices()])
      .then(([p, o, s]) => {
        setPromotions(p);
        setOrders(o);
        setServiceCount(s.length);
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const used = useMemo(() => orders.filter((o) => o.promotionCode && o.status !== 'CANCELLED'), [orders]);
  const saved = used.reduce((sum, o) => sum + Number(o.discountAmount), 0);
  const usedCodes = new Set(used.map((o) => o.promotionCode));
  // mỗi tài khoản dùng mỗi mã một lần: mã đã dùng xếp xuống cuối, làm mờ
  const available = promotions.filter((p) => !usedCodes.has(p.code));
  const sorted = [...available, ...promotions.filter((p) => usedCodes.has(p.code))];

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Đã chép mã ${code}`);
    } catch {
      toast.info(`Mã: ${code}`);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Ticket className="h-6 w-6 text-blue-600" /> Ưu đãi của tôi</h1>
      <p className="mt-1 text-sm text-gray-500">Mã nào dùng cho gói nào, và những mã bạn đã dùng. Mỗi mã chỉ dùng được một lần cho mỗi tài khoản (đơn bị hủy thì được dùng lại). Lúc đặt đơn, hệ thống tự chọn mã giảm nhiều nhất trong các mã bạn chưa dùng.</p>
      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100"><p className="text-sm text-gray-500">Mã đang dùng được</p><p className="mt-1 text-2xl font-bold text-gray-900">{available.length}</p></div>
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100"><p className="text-sm text-gray-500">Số đơn đã dùng mã</p><p className="mt-1 text-2xl font-bold text-gray-900">{used.length}</p></div>
        <div className="rounded-2xl bg-green-50 p-5 ring-1 ring-green-100"><p className="text-sm text-green-700">Bạn đã tiết kiệm</p><p className="mt-1 text-2xl font-bold text-green-700">{formatVND(saved)}</p></div>
      </div>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 font-semibold text-gray-900"><BadgePercent className="h-5 w-5 text-amber-500" /> Mã đang dùng được</h2>
        {promotions.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">Hiện chưa có chương trình khuyến mãi nào.</p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {sorted.map((p) => {
              const isUsed = usedCodes.has(p.code);
              const all = !p.serviceIds?.length || p.serviceIds.length >= serviceCount;
              return (
                <li key={p.id} className={`flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100 ${isUsed ? 'opacity-60' : ''}`}>
                  <div className="flex w-20 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50 text-amber-700">
                    <span className="text-2xl font-extrabold">{Number(p.discountPercent)}%</span>
                    <span className="text-[10px] uppercase">giảm</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-lg font-bold text-gray-900">{p.code}</span>
                      {!isUsed && <button type="button" onClick={() => copy(p.code)} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label={`Chép mã ${p.code}`}><Copy className="h-4 w-4" /></button>}
                    </div>
                    <p className="text-sm text-gray-700">{p.title}{p.subtitle ? ` ${p.subtitle}` : ''}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      Áp dụng: {all ? <b>mọi gói</b> : p.serviceNames.join(', ')}
                    </p>
                    <p className="text-xs text-gray-400">Hết hạn {formatDateTime(p.endDate)}</p>
                    {isUsed && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-gray-600"><CheckCircle2 className="h-3.5 w-3.5" /> Đã dùng · không dùng lại được</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Link to="/booking" className="mt-4 inline-block rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Đặt đơn và dùng mã</Link>
      </section>

      <section className="mt-10">
        <h2 className="flex items-center gap-2 font-semibold text-gray-900"><History className="h-5 w-5 text-blue-600" /> Mã bạn đã dùng</h2>
        {used.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">Bạn chưa dùng mã nào.</p>
        ) : (
          <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr><th className="px-4 py-2">Mã</th><th className="px-4 py-2">Đơn</th><th className="hidden px-4 py-2 sm:table-cell">Ngày đặt</th><th className="px-4 py-2 text-right">Được giảm</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {used.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2 font-mono font-semibold text-gray-900">{o.promotionCode}</td>
                    <td className="px-4 py-2"><Link to="/my-orders" state={{ openOrderId: o.id }} className="text-blue-700 hover:underline">#{o.id}</Link></td>
                    <td className="hidden px-4 py-2 text-gray-500 sm:table-cell">{formatDateTime(o.orderedAt)}</td>
                    <td className="px-4 py-2 text-right font-semibold text-green-700">-{formatVND(o.discountAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
