import { useEffect, useState } from 'react';
import { Banknote, Bike, CheckCircle2, RotateCcw, Loader2, MapPin, MessageSquareText, Phone, Scale, Truck, User, UserCheck } from 'lucide-react';
import { assignOrderEmployee, assignOrderShipper, fetchEmployees, fetchShippers, markOrderPaid, markOrderRefunded, markSurchargePaid, setOrderOverweight, updateOrderStatus } from '../../api/adminApi';
import { getErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { DELIVERY_LABELS, ORDER_STATUS, OVERWEIGHT_FEE_PER_KG } from '../../config/orders';
import { formatDateTime, formatVND } from '../../utils/format';
import Modal from '../common/Modal';
import { Alert, useToast } from '../common/Toast';
import { OrderStatusBadge, PaymentStatusBadge } from '../orders/Badges';
import DeliveryInfo from '../orders/DeliveryInfo';

/** Cùng máy trạng thái với OrderStatus.canTransitionTo của backend. */
export const NEXT_STATUSES = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['DELIVERING', 'COMPLETED', 'CANCELLED'],
  DELIVERING: ['COMPLETED', 'PROCESSING', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

/**
 * Chi tiết đơn cho nhân viên, kèm các thao tác: đổi trạng thái (ADMIN + EMPLOYEE) và gán nhân viên (chỉ ADMIN).
 * EMPLOYEE không có ô gán nhân viên: backend ghi nhận nhân viên đầu tiên đổi trạng thái là người phụ trách.
 * `onUpdated(order)` nhận đơn do server trả về để danh sách cập nhật lại dòng của nó.
 */
export default function AdminOrderModal({ order, onClose, onUpdated }) {
  const { role } = useAuth();
  const toast = useToast();
  const isAdmin = role === 'ADMIN';
  const allowed = NEXT_STATUSES[order.status] ?? [];
  const canAssign = isAdmin && allowed.length > 0;

  const [nextStatus, setNextStatus] = useState(allowed[0] ?? '');
  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState('');
  const [busy, setBusy] = useState(null); // 'status' | 'assign'
  const [error, setError] = useState('');
  const [cashCollected, setCashCollected] = useState(false);
  const canCollect = order.paymentStatus === 'UNPAID' && order.status !== 'CANCELLED';
  // đơn đã trả tiền rồi bị hủy: nhân viên hoàn tiền cho khách rồi bấm xác nhận
  // số tiền khách đã trả = tiền đơn (nếu đã thanh toán) + phụ thu (nếu đã thu)
  const refundable = (order.paymentStatus === 'PAID' ? Number(order.totalAmount) : 0) + (order.surchargePaidAt ? Number(order.surchargeAmount ?? 0) : 0);
  const refundDue = order.status === 'CANCELLED' && refundable > 0 && !order.refundedAt;

  // Phụ thu vượt cân: nhập số ký vượt gói sau khi cân đồ (chỉ sửa được khi đơn chưa xong/hủy và chưa thu phụ thu)
  const surcharge = Number(order.surchargeAmount ?? 0);
  const surchargeDue = surcharge > 0 && !order.surchargePaidAt && order.status !== 'CANCELLED';
  const canEditOverweight = ['PENDING', 'PROCESSING', 'DELIVERING'].includes(order.status) && !order.surchargePaidAt;
  const declaredKg = order.items.reduce((sum, i) => sum + (i.declaredKg ?? 0), 0); // tổng kg khách khai, để so khi cân
  const [overweight, setOverweight] = useState(String(order.overweightKg ?? 0));
  const overweightValue = overweight === '' ? NaN : Number(overweight);
  const overweightValid = Number.isInteger(overweightValue) && overweightValue >= 0 && overweightValue <= 100;
  // tiền mặt cần thu khi trả đồ: tiền đơn (nếu chưa thanh toán) + phụ thu (nếu chưa thu)
  const cashDue = (canCollect ? Number(order.totalAmount) : 0) + (surchargeDue ? surcharge : 0);

  // shipper: ADMIN và EMPLOYEE đều giao đơn cho shipper được, khi đơn chưa xong
  const canAssignShipper = allowed.length > 0;
  const [shippers, setShippers] = useState([]);
  const [shipperId, setShipperId] = useState(order.shipperId ? String(order.shipperId) : '');
  useEffect(() => {
    if (!canAssignShipper) return undefined;
    let cancelled = false;
    fetchShippers()
      .then((list) => !cancelled && setShippers(list))
      .catch(() => !cancelled && setShippers([]));
    return () => {
      cancelled = true;
    };
  }, [canAssignShipper]);
  useEffect(() => {
    setShipperId(order.shipperId ? String(order.shipperId) : '');
  }, [order.shipperId]);

  useEffect(() => {
    if (!canAssign) return undefined;
    let cancelled = false;
    fetchEmployees('ACTIVE')
      .then((list) => !cancelled && setEmployees(list.filter((e) => e.role !== 'SHIPPER')))
      .catch((e) => !cancelled && setError(getErrorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [canAssign]);

  // đồng bộ ô nhập khi đơn được cập nhật từ server
  useEffect(() => {
    setOverweight(String(order.overweightKg ?? 0));
  }, [order.overweightKg]);

  // giữ cho ô chọn luôn hợp lệ khi đơn thay đổi (ví dụ sau khi đổi trạng thái)
  useEffect(() => {
    setNextStatus((NEXT_STATUSES[order.status] ?? [])[0] ?? '');
  }, [order.status]);

  const run = async (kind, action, successMessage) => {
    setError('');
    setBusy(kind);
    try {
      const updated = await action();
      toast.success(successMessage);
      onUpdated(updated);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal title={`Đơn hàng #${order.id}`} onClose={onClose} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} orderStatus={order.status} refundedAt={order.refundedAt} />
          <span className="text-sm text-gray-500">Đặt lúc {formatDateTime(order.orderedAt)}</span>
        </div>

        {error && <Alert variant="error" onClose={() => setError('')}>{error}</Alert>}

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p className="flex items-center gap-2"><User className="h-4 w-4 text-gray-400" /><span className="font-medium text-gray-900">{order.customerName}</span></p>
          <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-gray-400" />{order.customerPhone || <span className="text-gray-400">Chưa có số điện thoại</span>}</p>
          <div className="flex gap-2">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
            <div>
              <p className="font-medium text-gray-900">{DELIVERY_LABELS[order.deliveryMethod] ?? order.deliveryMethod}</p>
            </div>
          </div>
          <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{order.address}</p>
          {order.note && <p className="flex gap-2 whitespace-pre-line sm:col-span-2"><MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{order.note}</p>}
          <p className="flex items-center gap-2 sm:col-span-2">
            <UserCheck className="h-4 w-4 text-gray-400" />
            Nhân viên phụ trách: {order.employeeName ? <span className="font-medium text-gray-900">{order.employeeName}</span> : <span className="text-gray-400">Chưa có</span>}
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Món đồ / dịch vụ</th>
                <th className="px-3 py-2 text-right">Khối lượng / SL</th>
                <th className="hidden px-3 py-2 text-right sm:table-cell">Đơn giá</th>
                <th className="px-3 py-2 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2 text-gray-900">
                    {item.serviceName}
                    {Number(item.extraFee) > 0 && <span className="block text-xs text-amber-700">+ {formatVND(item.extraFee)} kg khai vượt gói</span>}
                  </td>
                  <td className="px-3 py-2 text-right">{item.declaredKg != null ? `${item.declaredKg} kg (gói ${item.maxKg ?? '?'} kg)` : `${item.quantity} ${item.unit}`}</td>
                  <td className="hidden px-3 py-2 text-right text-gray-500 sm:table-cell">{formatVND(item.unitPrice)}</td>
                  <td className="px-3 py-2 text-right font-medium">{formatVND(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-gray-500">Tạm tính</dt><dd>{formatVND(order.subtotalAmount)}</dd></div>
          {Number(order.discountAmount) > 0 && <div className="flex justify-between text-green-700"><dt>Giảm giá{order.promotionCode ? ` (${order.promotionCode})` : ''}</dt><dd>-{formatVND(order.discountAmount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-gray-500">Phí vận chuyển</dt><dd>{formatVND(order.shippingFee)}</dd></div>
          <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold"><dt>Tổng cộng</dt><dd className="text-blue-700">{formatVND(order.totalAmount)}</dd></div>
          <div className="flex items-center justify-between pt-1">
            <dt className="text-gray-500">Thanh toán</dt>
            <dd className="text-right"><PaymentStatusBadge status={order.paymentStatus} orderStatus={order.status} refundedAt={order.refundedAt} />{order.paidAt && <span className="block text-xs text-gray-400">{formatDateTime(order.paidAt)}</span>}</dd>
          </div>
          {surcharge > 0 && (
            <div className="flex items-center justify-between pt-1">
              <dt className="text-gray-500">Phụ thu vượt cân ({order.overweightKg} kg)</dt>
              <dd className="text-right font-medium">{formatVND(surcharge)}
                <span className={`block text-xs font-normal ${order.surchargePaidAt ? 'text-green-600' : 'text-amber-600'}`}>
                  {order.surchargePaidAt
                    ? `${order.surchargeMethod === 'VNPAY' ? 'Khách đã chuyển khoản VNPay' : 'Đã thu tiền mặt'} · ${formatDateTime(order.surchargePaidAt)}`
                    : order.surchargeMethod === 'CASH' ? 'Chưa thu · khách chọn trả tiền mặt' : 'Chưa thu · khách chưa chọn cách trả'}
                </span>
              </dd>
            </div>
          )}
          {canCollect && (
            <div className="flex justify-end pt-1">
              <button type="button" disabled={busy !== null} onClick={() => run('pay', () => markOrderPaid(order.id), `Đơn #${order.id}: đã thu ${formatVND(order.totalAmount)}`)} className="flex items-center gap-1.5 rounded-lg border border-green-300 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50 disabled:opacity-60">
                {busy === 'pay' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Banknote className="h-3.5 w-3.5" />} Xác nhận đã thu tiền mặt
              </button>
            </div>
          )}
          {order.refundedAt && (
            <div className="flex items-center justify-between pt-1 text-slate-600">
              <dt>Đã hoàn tiền</dt><dd className="text-xs">{formatDateTime(order.refundedAt)}</dd>
            </div>
          )}
          {refundDue && (
            <div className="space-y-1 pt-1">
              <p className="text-right text-xs text-amber-700">Khách đã trả {formatVND(refundable)}{order.surchargePaidAt ? ' (gồm phụ thu)' : ''} nhưng đơn bị hủy: hoàn tiền cho khách rồi bấm xác nhận.</p>
              <div className="flex justify-end">
                <button type="button" disabled={busy !== null} onClick={() => run('refund', () => markOrderRefunded(order.id), `Đơn #${order.id}: đã hoàn tiền`)} className="flex items-center gap-1.5 rounded-lg border border-amber-400 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-60">
                  {busy === 'refund' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Xác nhận đã hoàn tiền
                </button>
              </div>
            </div>
          )}
          {surchargeDue && (
            <div className="flex justify-end pt-1">
              <button type="button" disabled={busy !== null} onClick={() => run('surcharge-pay', () => markSurchargePaid(order.id), `Đơn #${order.id}: đã thu phụ thu ${formatVND(surcharge)}`)} className="flex items-center gap-1.5 rounded-lg border border-green-300 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50 disabled:opacity-60">
                {busy === 'surcharge-pay' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Banknote className="h-3.5 w-3.5" />} Xác nhận đã thu phụ thu
              </button>
            </div>
          )}
        </dl>

        <DeliveryInfo order={order} showHandover />

        {canEditOverweight && (
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <label className="text-sm font-medium text-gray-700">
              Số ký vượt gói (sau khi cân)
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={overweight}
                onChange={(e) => setOverweight(e.target.value)}
                className="mt-1 block w-32 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              disabled={!overweightValid || busy !== null || overweightValue === Number(order.overweightKg ?? 0)}
              onClick={() => run('overweight', () => setOrderOverweight(order.id, overweightValue), overweightValue > 0 ? `Đơn #${order.id}: phụ thu vượt ${overweightValue} kg` : `Đơn #${order.id}: không phụ thu`)}
              className="flex items-center gap-2 rounded-lg border border-amber-500 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100 disabled:opacity-50"
            >
              {busy === 'overweight' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scale className="h-4 w-4" />} Lưu vượt cân
            </button>
            <p className="basis-full text-xs text-gray-500">
              {declaredKg > 0 && <>Khách khai tổng <strong>{declaredKg} kg</strong>: chỉ nhập phần cân thực tế nặng hơn số này. </>}
              Làm tròn lên số nguyên, nhập 0 nếu không vượt. Phụ thu {formatVND(OVERWEIGHT_FEE_PER_KG)}/kg. Khách thấy khoản này trong đơn và chọn trả tiền mặt hoặc chuyển khoản VNPay (trả VNPay thì hệ thống tự ghi nhận).
              {overweightValid && overweightValue > 0 && <> Dự kiến: <strong>{formatVND(OVERWEIGHT_FEE_PER_KG * overweightValue)}</strong>.</>}
            </p>
          </div>
        )}

        {allowed.length > 0 && (
          <div className="space-y-3 rounded-xl bg-gray-50 p-4">
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm font-medium text-gray-700">
                Chuyển trạng thái
                <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                  {allowed.map((s) => <option key={s} value={s}>{ORDER_STATUS[s].label}</option>)}
                </select>
              </label>
              <button
                type="button"
                disabled={busy !== null || (nextStatus === 'DELIVERING' && !order.shipperId)}
                onClick={() => run('status', () => updateOrderStatus(order.id, nextStatus, nextStatus === 'COMPLETED' && cashDue > 0 && cashCollected ? true : undefined), `Đơn #${order.id}: ${ORDER_STATUS[nextStatus].label}`)}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {busy === 'status' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Cập nhật
              </button>
            </div>
            {nextStatus === 'DELIVERING' && !order.shipperId && (
              <p className="text-xs text-amber-700">Chọn shipper ở bên dưới trước, rồi mới chuyển sang "Đang giao".</p>
            )}
            {nextStatus === 'COMPLETED' && order.status === 'DELIVERING' && (
              <p className="text-xs text-gray-500">Bình thường shipper tự bấm "Giao thành công" (kèm ảnh) trên trang của shipper.</p>
            )}
            {nextStatus === 'COMPLETED' && cashDue > 0 && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={cashCollected} onChange={(e) => setCashCollected(e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
                Khách đã trả tiền mặt ({formatVND(cashDue)}{surchargeDue ? ', gồm phụ thu vượt cân' : ''})
              </label>
            )}

            {canAssignShipper && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-sm font-medium text-gray-700">
                  <span className="flex items-center gap-1"><Bike className="h-4 w-4" /> Shipper lấy / giao đồ</span>
                  <select value={shipperId} onChange={(e) => setShipperId(e.target.value)} className="mt-1 block min-w-[12rem] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                    <option value="">— Chọn shipper —</option>
                    {shippers.map((sh) => <option key={sh.id} value={sh.id}>{sh.fullName}{sh.phone ? ` · ${sh.phone}` : ''}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={!shipperId || busy !== null || Number(shipperId) === order.shipperId}
                  onClick={() => run('shipper', () => assignOrderShipper(order.id, Number(shipperId)), 'Đã giao đơn cho shipper')}
                  className="flex items-center gap-2 rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                >
                  {busy === 'shipper' && <Loader2 className="h-4 w-4 animate-spin" />} {order.shipperId ? 'Đổi shipper' : 'Giao shipper'}
                </button>
                {shippers.length === 0 && <p className="basis-full text-xs text-gray-400">Chưa có tài khoản shipper. Admin tạo trong trang Nhân viên (chọn vai trò Shipper).</p>}
              </div>
            )}

            {canAssign && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-sm font-medium text-gray-700">
                  Giao cho nhân viên
                  <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="mt-1 block min-w-[12rem] rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                    <option value="">— Chọn nhân viên —</option>
                    {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.fullName}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={!employeeId || busy !== null}
                  onClick={() => run('assign', () => assignOrderEmployee(order.id, Number(employeeId)), 'Đã giao đơn cho nhân viên')}
                  className="flex items-center gap-2 rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                >
                  {busy === 'assign' && <Loader2 className="h-4 w-4 animate-spin" />} Giao đơn
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
