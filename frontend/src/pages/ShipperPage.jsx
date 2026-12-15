import { useCallback, useEffect, useRef, useState } from 'react';
import { Bike, Camera, CheckCircle2, ClipboardList, HandCoins, Loader2, MapPin, MessageSquareText, Navigation, PackageCheck, Phone, RefreshCw, RotateCcw, Store, Undo2 } from 'lucide-react';
import { fetchShipperOrders, markDelivered, markDeliveryFailed, markPickedUp } from '../api/shipperApi';
import { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { itemLabel } from '../config/orders';
import { formatDateTime, formatVND } from '../utils/format';
import { compressImage } from '../utils/image';
import { Alert, useToast } from '../components/common/Toast';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Modal from '../components/common/Modal';
import { OrderStatusBadge, PaymentStatusBadge } from '../components/orders/Badges';

const TABS = [
  { key: 'pickup', label: 'Cần lấy đồ', icon: ClipboardList, match: (o) => o.status === 'PENDING' },
  { key: 'deliver', label: 'Cần giao', icon: Bike, match: (o) => o.status === 'DELIVERING' },
  { key: 'shop', label: 'Đang ở tiệm', icon: Store, match: (o) => o.status === 'PROCESSING' },
  { key: 'done', label: 'Đã giao', icon: PackageCheck, match: (o) => o.status === 'COMPLETED' && o.deliveryAt },
];

/** Hộp thoại "Giao thành công": chụp ảnh hàng lúc bàn giao, xác nhận đã nhận tiền (nếu còn phải thu), rồi gửi. */
function DeliverDialog({ order, onClose, onDone }) {
  const toast = useToast();
  const inputRef = useRef(null);
  const [photo, setPhoto] = useState('');
  const [reading, setReading] = useState(false);
  const [cash, setCash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const due = Number(order.amountDue ?? 0);

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // chọn lại cùng ảnh vẫn nhận
    if (!file) return;
    setReading(true);
    setError('');
    try {
      setPhoto(await compressImage(file));
    } catch (e) {
      setError(e.message);
    } finally {
      setReading(false);
    }
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const updated = await markDelivered(order.id, photo, due > 0 ? cash : undefined);
      toast.success(`Đơn #${order.id}: giao thành công${due > 0 ? `, đã thu ${formatVND(due)}` : ''}. Quản lý đã nhận được thông báo.`, 6000);
      onDone(updated);
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Giao thành công đơn #${order.id}`} onClose={onClose} closeDisabled={busy}>
      <div className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        <div className={`rounded-xl p-4 ${due > 0 ? 'bg-amber-50 ring-1 ring-amber-200' : 'bg-green-50 ring-1 ring-green-200'}`}>
          {due > 0 ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><HandCoins className="h-5 w-5" /> Thu của khách: <span className="text-xl">{formatVND(due)}</span></p>
              <p className="mt-1 text-xs text-amber-800">
                {order.paymentStatus === 'UNPAID' ? `Tiền đơn ${formatVND(order.totalAmount)}` : 'Tiền đơn đã trả online'}
                {Number(order.surchargeAmount) > 0 && !order.surchargePaidAt ? ` + phụ thu vượt cân ${formatVND(order.surchargeAmount)}` : ''}
              </p>
            </>
          ) : (
            <p className="flex items-center gap-2 text-sm font-semibold text-green-800"><CheckCircle2 className="h-5 w-5" /> Khách đã thanh toán đủ, không thu thêm tiền.</p>
          )}
        </div>

        <div>
          <p className="text-sm font-medium text-gray-700">1. Chụp ảnh hàng khi bàn giao</p>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="hidden" />
          {photo ? (
            <div className="mt-2">
              <img src={photo} alt="Ảnh bàn giao" className="max-h-64 w-full rounded-xl object-contain ring-1 ring-gray-200" />
              <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"><RotateCcw className="h-4 w-4" /> Chụp lại</button>
            </div>
          ) : (
            <button type="button" onClick={() => inputRef.current?.click()} disabled={reading} className="mt-2 flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 py-8 text-sm font-medium text-gray-600 hover:border-blue-400 hover:bg-blue-50">
              {reading ? <Loader2 className="h-8 w-8 animate-spin text-blue-600" /> : <Camera className="h-8 w-8 text-blue-600" />}
              {reading ? 'Đang xử lý ảnh...' : 'Bấm để chụp ảnh / chọn ảnh'}
            </button>
          )}
        </div>

        {due > 0 && (
          <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm">
            <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="mt-0.5 h-5 w-5 rounded border-gray-300" />
            <span>2. Tôi đã nhận đủ <b>{formatVND(due)}</b> tiền mặt từ khách <b>{order.customerName}</b></span>
          </label>
        )}

        <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100">Quay lại</button>
          <button type="button" onClick={submit} disabled={busy || !photo || (due > 0 && !cash)} className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Xác nhận bàn giao
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Thẻ một đơn trên điện thoại: khách, số điện thoại (bấm gọi), địa chỉ (mở bản đồ), món đồ, tiền phải thu, nút thao tác. */
function OrderCard({ order, busy, onPickedUp, onDeliver, onFailed }) {
  const due = Number(order.amountDue ?? 0);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.address)}`;
  return (
    <li className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-bold text-gray-900">#{order.id}</span>
        <OrderStatusBadge status={order.status} />
        <PaymentStatusBadge status={order.paymentStatus} orderStatus={order.status} refundedAt={order.refundedAt} />
      </div>
      <p className="mt-2 font-semibold text-gray-900">{order.customerName}</p>
      {order.customerPhone && (
        <a href={`tel:${order.customerPhone}`} className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700"><Phone className="h-4 w-4" /> {order.customerPhone}</a>
      )}
      <p className="mt-2 flex gap-2 text-sm text-gray-700">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
        <span>{order.address} <a href={mapsUrl} target="_blank" rel="noreferrer" className="ml-1 inline-flex items-center gap-0.5 font-medium text-blue-700 hover:underline"><Navigation className="h-3.5 w-3.5" /> Chỉ đường</a></span>
      </p>
      {order.note && <p className="mt-1 flex gap-2 whitespace-pre-line text-sm text-gray-600"><MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />{order.note}</p>}
      <p className="mt-2 text-sm text-gray-500">{order.items.map(itemLabel).join(', ')}</p>

      {order.status === 'COMPLETED' ? (
        <p className="mt-3 rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-600">
          Giao lúc {formatDateTime(order.deliveryAt)}
          {order.collectedAmount != null && <> · đã thu <b className="text-green-700">{formatVND(order.collectedAmount)}</b></>}
          {' · '}{order.handoverConfirmedAt ? <span className="text-green-700">quản lý đã xác nhận</span> : <span className="text-amber-700">chờ quản lý xác nhận</span>}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-sm">
          <span className="text-gray-600">{due > 0 ? (order.status === 'PENDING' ? 'Sẽ thu khi giao trả:' : 'Thu khi giao:') : 'Khách đã trả đủ'}</span>
          {due > 0 && <span className="text-lg font-bold text-amber-700">{formatVND(due)}</span>}
        </div>
      )}

      {order.status === 'PENDING' && (
        <button type="button" disabled={busy} onClick={() => onPickedUp(order)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ClipboardList className="h-4 w-4" />} Đã lấy đồ, mang về tiệm
        </button>
      )}
      {order.status === 'DELIVERING' && (
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button type="button" disabled={busy} onClick={() => onDeliver(order)} className="flex items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
            <Camera className="h-4 w-4" /> Giao thành công{due > 0 ? ' & thu tiền' : ''}
          </button>
          <button type="button" disabled={busy} onClick={() => onFailed(order)} className="flex items-center gap-1 rounded-xl border border-gray-300 px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-60" title="Khách vắng, không giao được">
            <Undo2 className="h-4 w-4" /> Không giao được
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Trang của shipper (dùng tốt trên điện thoại): các đơn được giao cho mình, chia theo việc cần làm.
 *  - Cần lấy đồ: tới nhà khách lấy đồ rồi bấm "Đã lấy đồ".
 *  - Cần giao: tiệm giặt xong; giao cho khách, chụp ảnh, thu tiền (nếu khách chưa trả) rồi bấm "Giao thành công".
 *    Quản lý nhận thông báo "shipper đã bàn giao / đã thu tiền".
 */
export default function ShipperPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('pickup');
  const [busyId, setBusyId] = useState(null);
  const [deliverTarget, setDeliverTarget] = useState(null);
  const [pickupTarget, setPickupTarget] = useState(null);
  const [failTarget, setFailTarget] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    fetchShipperOrders()
      .then(setOrders)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const replace = (updated) => setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));

  const run = async (order, action, message) => {
    setBusyId(order.id);
    try {
      replace(await action());
      toast.success(message);
    } catch (e) {
      toast.error(getErrorMessage(e));
      load();
    } finally {
      setBusyId(null);
      setPickupTarget(null);
      setFailTarget(null);
    }
  };

  const current = TABS.find((t) => t.key === tab);
  const visible = orders.filter(current.match);
  const dueTotal = orders.filter((o) => o.status === 'DELIVERING').reduce((sum, o) => sum + Number(o.amountDue ?? 0), 0);
  const collectedPending = orders.filter((o) => o.deliveryAt && !o.handoverConfirmedAt).reduce((sum, o) => sum + Number(o.collectedAmount ?? 0), 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Bike className="h-6 w-6 text-blue-600" /> Giao nhận</h1>
          <p className="text-sm text-gray-500">Xin chào {user?.fullName}. Đây là các đơn tiệm giao cho bạn.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="rounded-lg border border-gray-300 bg-white p-2.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50" aria-label="Làm mới">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-100"><p className="text-xs text-amber-800">Cần thu khi giao</p><p className="text-xl font-bold text-amber-800">{formatVND(dueTotal)}</p></div>
        <div className="rounded-2xl bg-green-50 p-4 ring-1 ring-green-100"><p className="text-xs text-green-800">Đã thu, chờ nộp quản lý</p><p className="text-xl font-bold text-green-800">{formatVND(collectedPending)}</p></div>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {TABS.map(({ key, label, icon: Icon, match }) => {
          const count = orders.filter(match).length;
          return (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${tab === key ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'}`}>
              <Icon className="h-4 w-4" /> {label}
              <span className={`rounded-full px-1.5 text-xs ${tab === key ? 'bg-white/20' : 'bg-gray-100'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {error && <Alert variant="error" className="mt-4">{error} <button type="button" onClick={load} className="font-semibold underline">Thử lại</button></Alert>}

      {loading && orders.length === 0 ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : visible.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-white py-14 text-center text-sm text-gray-500 ring-1 ring-gray-100">Không có đơn nào trong mục "{current.label}".</div>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((order) => (
            <OrderCard key={order.id} order={order} busy={busyId === order.id}
              onPickedUp={setPickupTarget} onDeliver={setDeliverTarget} onFailed={setFailTarget} />
          ))}
        </ul>
      )}

      {pickupTarget && (
        <ConfirmDialog title={`Đã lấy đồ đơn #${pickupTarget.id}?`} confirmLabel="Đã lấy đồ" busy={busyId === pickupTarget.id}
          onConfirm={() => run(pickupTarget, () => markPickedUp(pickupTarget.id), `Đơn #${pickupTarget.id}: đã lấy đồ, mang về tiệm`)} onClose={() => setPickupTarget(null)}>
          Bạn đã nhận đồ của <b>{pickupTarget.customerName}</b>. Đơn chuyển sang "Đang xử lý" để tiệm giặt.
        </ConfirmDialog>
      )}
      {failTarget && (
        <ConfirmDialog title={`Không giao được đơn #${failTarget.id}?`} confirmLabel="Mang đồ về tiệm" busy={busyId === failTarget.id}
          onConfirm={() => run(failTarget, () => markDeliveryFailed(failTarget.id), `Đơn #${failTarget.id}: mang đồ về tiệm, chờ giao lại`)} onClose={() => setFailTarget(null)}>
          Đơn sẽ quay lại "Đang xử lý" để tiệm sắp xếp giao lại.
        </ConfirmDialog>
      )}
      {deliverTarget && (
        <DeliverDialog order={deliverTarget} onClose={() => setDeliverTarget(null)}
          onDone={(updated) => { replace(updated); setDeliverTarget(null); setTab('done'); }} />
      )}
    </div>
  );
}
