import { ORDER_STATUS, PAYMENT_STATUS } from '../../config/orders';

const base = 'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium';

export function OrderStatusBadge({ status }) {
  const meta = ORDER_STATUS[status];
  return <span className={`${base} ${meta?.badge ?? 'bg-gray-100 text-gray-600'}`}>{meta?.label ?? status}</span>;
}

/**
 * Truyền `orderStatus` (và `refundedAt`) để đơn đã trả tiền rồi bị hủy hiện "Chờ hoàn tiền" (vàng),
 * hoặc "Đã hoàn tiền" (xám) sau khi nhân viên xác nhận, thay vì "Đã thanh toán" màu xanh cạnh "Đã hủy".
 */
export function PaymentStatusBadge({ status, orderStatus, refundedAt }) {
  if (orderStatus === 'CANCELLED' && status === 'PAID') {
    return refundedAt
      ? <span className={`${base} bg-slate-100 text-slate-700`}>Đã hoàn tiền</span>
      : <span className={`${base} bg-amber-100 text-amber-800`}>Chờ hoàn tiền</span>;
  }
  const meta = PAYMENT_STATUS[status];
  return <span className={`${base} ${meta?.badge ?? 'bg-gray-100 text-gray-600'}`}>{meta?.label ?? status}</span>;
}
