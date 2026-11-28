import { useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, Loader2, Scale } from 'lucide-react';
import { chooseSurchargeCash, redirectToVnpay } from '../../api/laundryApi';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDateTime, formatVND } from '../../utils/format';
import { Alert, useToast } from '../common/Toast';

/**
 * Khối "phụ thu vượt cân" trong chi tiết đơn của khách. Nhân viên cân đồ và nhập số ký vượt, khách thấy khối này
 * và chọn một trong hai cách trả:
 *  - Trả tiền mặt: đơn ghi "sẽ trả tiền mặt"; nhân viên thu khi giao đồ / khi khách tới tiệm rồi bấm xác nhận.
 *  - Chuyển khoản online: chuyển sang VNPay; VNPay báo thành công thì server tự ghi "đã thanh toán phụ thu",
 *    nhân viên không phải bấm gì.
 * `onChanged(order)` nhận đơn đã cập nhật sau khi khách chọn tiền mặt.
 */
export default function SurchargePanel({ order, onChanged }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null); // 'cash' | 'online' | null
  const [error, setError] = useState('');

  const amount = Number(order.surchargeAmount ?? 0);
  if (amount <= 0) return null;

  const paid = Boolean(order.surchargePaidAt);
  const choseCash = order.surchargeMethod === 'CASH';
  const canAct = !paid && order.status !== 'CANCELLED';

  const payOnline = async () => {
    setError('');
    setBusy('online');
    try {
      await redirectToVnpay(order.id, 'SURCHARGE'); // rời khỏi trang
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(null);
    }
  };

  const payCash = async () => {
    setError('');
    setBusy('cash');
    try {
      const updated = await chooseSurchargeCash(order.id);
      toast.success('Đã ghi nhận: bạn trả phụ thu bằng tiền mặt');
      onChanged(updated);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (paid) {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="flex justify-between font-semibold">
            <span>Đã thanh toán phụ thu vượt cân ({order.overweightKg} kg)</span>
            <span>{formatVND(amount)}</span>
          </p>
          <p className="mt-0.5 text-xs">
            {order.surchargeMethod === 'VNPAY' ? 'Chuyển khoản qua VNPay' : 'Tiền mặt'} · {formatDateTime(order.surchargePaidAt)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
      <div className="flex items-start gap-3 text-amber-900">
        <Scale className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="flex-1">
          <p className="flex justify-between gap-2 font-semibold">
            <span>Đồ vượt {order.overweightKg} kg so với gói</span>
            <span>{formatVND(amount)}</span>
          </p>
          <p className="mt-0.5 text-xs text-amber-800">
            Tiệm đã cân đồ của bạn và nặng hơn số ký của gói. Khoản phụ thu này chưa nằm trong số tiền của đơn.
          </p>
        </div>
      </div>

      {error && <Alert variant="error" className="mt-3" onClose={() => setError('')}>{error}</Alert>}

      {canAct && choseCash && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
          <span className="flex items-center gap-2 text-gray-700"><Banknote className="h-4 w-4 text-green-600" /> Bạn chọn trả tiền mặt khi nhận đồ hoặc khi tới tiệm.</span>
          <button type="button" onClick={payOnline} disabled={busy !== null} className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline disabled:opacity-60">
            {busy === 'online' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />} Đổi sang chuyển khoản online
          </button>
        </div>
      )}

      {canAct && !choseCash && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={payCash} disabled={busy !== null} className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 text-left transition hover:border-green-400 hover:bg-green-50 disabled:opacity-60">
            {busy === 'cash' ? <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-green-600" /> : <Banknote className="mt-0.5 h-5 w-5 text-green-600" />}
            <span>
              <span className="block font-semibold text-gray-900">Trả tiền mặt</span>
              <span className="block text-xs text-gray-500">Khi nhận đồ hoặc khi tới tiệm</span>
            </span>
          </button>
          <button type="button" onClick={payOnline} disabled={busy !== null} className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 text-left transition hover:border-blue-400 hover:bg-blue-50 disabled:opacity-60">
            {busy === 'online' ? <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-blue-600" /> : <CreditCard className="mt-0.5 h-5 w-5 text-blue-600" />}
            <span>
              <span className="block font-semibold text-gray-900">Chuyển khoản online</span>
              <span className="block text-xs text-gray-500">Qua VNPay, xác nhận ngay</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
