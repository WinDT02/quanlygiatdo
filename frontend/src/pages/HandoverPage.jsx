import { useCallback, useEffect, useState } from 'react';
import { Bike, CheckCircle2, HandCoins, Loader2, RefreshCw } from 'lucide-react';
import { confirmHandover, fetchHandovers } from '../api/adminApi';
import { getErrorMessage } from '../api/axiosClient';
import { HANDOVER_CHANGED_EVENT, itemLabel } from '../config/orders';
import { formatDateTime, formatVND } from '../utils/format';
import { Alert, useToast } from '../components/common/Toast';
import DeliveryInfo from '../components/orders/DeliveryInfo';


/**
 * Thông báo bàn giao cho quản lý: mỗi lần shipper giao xong một đơn (kèm ảnh, số tiền đã thu) hiện ở đây.
 * Quản lý nhận tiền từ shipper / xem ảnh xong thì bấm "Đã nhận bàn giao" để tắt thông báo.
 */
export default function HandoverPage() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    fetchHandovers()
      .then(setOrders)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const confirm = async (order) => {
    setBusyId(order.id);
    try {
      await confirmHandover(order.id);
      setOrders((list) => list.filter((o) => o.id !== order.id));
      window.dispatchEvent(new Event(HANDOVER_CHANGED_EVENT));
      toast.success(`Đơn #${order.id}: đã nhận bàn giao${order.collectedAmount != null ? ` ${formatVND(order.collectedAmount)}` : ''}`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  // tiền mặt các shipper đang giữ, gom theo shipper
  const byShipper = orders.reduce((acc, o) => {
    const key = o.shipperName ?? 'Không rõ';
    acc[key] = (acc[key] ?? 0) + Number(o.collectedAmount ?? 0);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><HandCoins className="h-6 w-6 text-green-600" /> Bàn giao từ shipper</h1>
          <p className="mt-1 text-sm text-gray-500">Shipper giao xong đơn nào, thu bao nhiêu tiền sẽ hiện ở đây kèm ảnh bàn giao. Nhận tiền xong thì bấm xác nhận.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      {Object.keys(byShipper).length > 0 && (
        <div className="mt-5 flex flex-wrap gap-3">
          {Object.entries(byShipper).map(([name, amount]) => (
            <div key={name} className="rounded-2xl bg-green-50 px-4 py-3 ring-1 ring-green-100">
              <p className="flex items-center gap-1.5 text-xs text-green-800"><Bike className="h-3.5 w-3.5" /> {name} đang giữ</p>
              <p className="text-lg font-bold text-green-800">{formatVND(amount)}</p>
            </div>
          ))}
        </div>
      )}

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}

      {loading && orders.length === 0 ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : orders.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-white py-16 text-center ring-1 ring-gray-100">
          <CheckCircle2 className="mx-auto h-12 w-12 text-green-300" />
          <p className="mt-3 text-gray-600">Không có bàn giao nào chờ xác nhận.</p>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-900">
                    Đơn #{o.id} · {o.customerName}
                    <span className="ml-2 text-xs font-normal text-gray-400">giao lúc {formatDateTime(o.deliveryAt)}</span>
                  </p>
                  <p className="mt-0.5 text-sm text-gray-500">{o.items.map(itemLabel).join(', ')}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">{o.collectedAmount != null ? 'Shipper đã thu' : 'Khách trả online trước'}</p>
                  <p className={`text-xl font-bold ${o.collectedAmount != null ? 'text-green-700' : 'text-gray-400'}`}>{formatVND(o.collectedAmount ?? 0)}</p>
                </div>
              </div>
              <div className="mt-3"><DeliveryInfo order={o} /></div>
              <div className="mt-3 flex justify-end">
                <button type="button" disabled={busyId === o.id} onClick={() => confirm(o)} className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
                  {busyId === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {o.collectedAmount != null ? `Đã nhận ${formatVND(o.collectedAmount)} từ shipper` : 'Đã xem bàn giao'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
