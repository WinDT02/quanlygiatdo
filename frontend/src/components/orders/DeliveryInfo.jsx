import { useState } from 'react';
import { Bike, Camera, HandCoins, Loader2, Phone } from 'lucide-react';
import { fetchDeliveryPhoto } from '../../api/laundryApi';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDateTime, formatVND } from '../../utils/format';

/**
 * Khối "Giao nhận" của một đơn: shipper phụ trách (tên, số điện thoại), lúc lấy đồ, lúc bàn giao,
 * tiền shipper đã thu và ảnh chụp lúc bàn giao (chỉ tải khi bấm xem, để danh sách đơn nhẹ).
 * Dùng chung cho khách, nhân viên, admin.
 */
export default function DeliveryInfo({ order, showHandover = false }) {
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!order.shipperName && !order.deliveryAt) return null;

  const loadPhoto = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchDeliveryPhoto(order.id);
      setPhoto(res.photo);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl bg-indigo-50/60 p-4 text-sm ring-1 ring-indigo-100">
      <p className="flex items-center gap-2 font-semibold text-indigo-900"><Bike className="h-4 w-4" /> Giao nhận</p>
      <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {order.shipperName && (
          <div className="flex gap-1">
            <dt className="text-gray-500">Shipper:</dt>
            <dd className="font-medium text-gray-900">
              {order.shipperName}
              {order.shipperPhone && <a href={`tel:${order.shipperPhone}`} className="ml-1 inline-flex items-center gap-0.5 text-blue-700 hover:underline"><Phone className="h-3 w-3" />{order.shipperPhone}</a>}
            </dd>
          </div>
        )}
        {order.pickupAt && <div className="flex gap-1"><dt className="text-gray-500">Đã lấy đồ:</dt><dd>{formatDateTime(order.pickupAt)}</dd></div>}
        {order.deliveryAt && <div className="flex gap-1"><dt className="text-gray-500">Bàn giao:</dt><dd>{formatDateTime(order.deliveryAt)}</dd></div>}
        {order.collectedAmount != null && (
          <div className="flex gap-1"><dt className="text-gray-500">Shipper đã thu:</dt><dd className="font-semibold text-green-700">{formatVND(order.collectedAmount)}</dd></div>
        )}
        {showHandover && order.deliveryAt && (
          <div className="flex gap-1 sm:col-span-2">
            <dt className="text-gray-500">Quản lý:</dt>
            <dd className={order.handoverConfirmedAt ? 'text-green-700' : 'font-medium text-amber-700'}>
              {order.handoverConfirmedAt ? `đã xác nhận nhận bàn giao lúc ${formatDateTime(order.handoverConfirmedAt)}` : 'chưa xác nhận nhận tiền / bàn giao'}
            </dd>
          </div>
        )}
      </dl>
      {order.hasDeliveryPhoto && (
        <div className="mt-3">
          {photo ? (
            <img src={photo} alt={`Ảnh bàn giao đơn #${order.id}`} className="max-h-72 rounded-lg object-contain ring-1 ring-indigo-100" />
          ) : (
            <button type="button" onClick={loadPhoto} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50 disabled:opacity-60">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />} Xem ảnh bàn giao
            </button>
          )}
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
      )}
      {order.amountDue > 0 && order.status !== 'CANCELLED' && !order.deliveryAt && order.shipperName && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-indigo-800"><HandCoins className="h-3.5 w-3.5" /> Khi giao, shipper sẽ thu {formatVND(order.amountDue)} (nếu bạn chưa trả online).</p>
      )}
    </div>
  );
}
