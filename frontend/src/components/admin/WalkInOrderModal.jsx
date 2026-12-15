import { useEffect, useMemo, useState } from 'react';
import { Loader2, Minus, Plus, Store } from 'lucide-react';
import { createWalkInOrder } from '../../api/adminApi';
import { fetchServices } from '../../api/laundryApi';
import { getErrorMessage } from '../../api/axiosClient';
import { OVERWEIGHT_FEE_PER_KG } from '../../config/orders';
import { formatVND } from '../../utils/format';
import Modal from '../common/Modal';
import { Alert } from '../common/Toast';
import ServiceIcon from '../common/ServiceIcon';

const PHONE_RE = /^0\d{9}$/;

/**
 * Nhân viên tạo đơn tại quầy cho khách mang đồ tới tiệm (khách không cần tài khoản).
 * Backend tìm khách theo số điện thoại: khách đã đăng ký thì đơn hiện trong tài khoản của họ,
 * chưa có thì tạo hồ sơ khách vãng lai. Đơn bắt đầu ở "Đang xử lý" vì tiệm đã nhận đồ.
 * Giá chỉ để xem trước: server mới là nơi tính tiền thật.
 * `onCreated(order)` nhận đơn vừa tạo.
 */
export default function WalkInOrderModal({ onClose, onCreated }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ customerName: '', phone: '', note: '', paidNow: true });
  const [quantities, setQuantities] = useState({}); // { [serviceId]: số lượng, hoặc số kg cân được với gói tính theo kg }
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchServices()
      .then((list) => !cancelled && setServices(list))
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const selected = useMemo(() => services.filter((s) => (quantities[s.id] ?? 0) > 0), [services, quantities]);
  // gói theo kg: giá gói + kg vượt sức chứa x phí mỗi kg (cùng công thức với server)
  const lineTotal = (s) => (s.maxKg ? Number(s.price) + Math.max(0, quantities[s.id] - s.maxKg) * OVERWEIGHT_FEE_PER_KG : Number(s.price) * quantities[s.id]);
  const total = selected.reduce((sum, s) => sum + lineTotal(s), 0);

  const setQty = (id, next) => setQuantities((q) => ({ ...q, [id]: Math.max(0, Math.min(1000, next)) }));
  // bấm + lần đầu ở gói theo kg thì nhảy thẳng tới sức chứa của gói (thường cân xong mới chỉnh lại)
  const increase = (s, qty) => setQty(s.id, s.maxKg && qty === 0 ? s.maxKg : qty + 1);
  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const validate = () => {
    const next = {};
    if (!form.customerName.trim()) next.customerName = 'Vui lòng nhập tên khách';
    if (!PHONE_RE.test(form.phone.trim())) next.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0';
    if (selected.length === 0) next.items = 'Chọn ít nhất một dịch vụ';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setError('');
    try {
      const order = await createWalkInOrder({
        customerName: form.customerName.trim(),
        phone: form.phone.trim(),
        note: form.note.trim() || null,
        paidNow: form.paidNow,
        items: selected.map((s) => (s.maxKg
          ? { serviceId: s.id, quantity: 1, kg: Math.min(quantities[s.id], 50) }
          : { serviceId: s.id, quantity: quantities[s.id] })),
      });
      onCreated(order);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const input = 'mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200';

  return (
    <Modal title="Tạo đơn tại quầy" onClose={onClose} size="lg" closeDisabled={saving}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <p className="flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
          <Store className="mt-0.5 h-4 w-4 shrink-0" />
          Dành cho khách mang đồ tới tiệm. Khách đã có tài khoản với số điện thoại này sẽ thấy đơn trong mục "Đơn của tôi".
        </p>

        {error && <Alert variant="error" onClose={() => setError('')}>{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">
            Tên khách
            <input value={form.customerName} onChange={update('customerName')} className={input} placeholder="Nguyễn Văn A" autoFocus />
            {errors.customerName && <span className="mt-1 block text-xs text-red-600">{errors.customerName}</span>}
          </label>
          <label className="text-sm font-medium text-gray-700">
            Số điện thoại
            <input value={form.phone} onChange={update('phone')} inputMode="numeric" className={input} placeholder="0912345678" />
            {errors.phone && <span className="mt-1 block text-xs text-red-600">{errors.phone}</span>}
          </label>
        </div>

        <div>
          <p className="text-sm font-medium text-gray-700">Dịch vụ</p>
          {loading ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Đang tải dịch vụ...</p>
          ) : (
            <ul className="mt-2 max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
              {services.map((s) => {
                const qty = quantities[s.id] ?? 0;
                return (
                  <li key={s.id} className={`flex items-center gap-3 px-3 py-2 ${qty > 0 ? 'bg-blue-50/50' : ''}`}>
                    <ServiceIcon service={s} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-900">{s.name}</p>
                      <p className="text-xs text-gray-500">{formatVND(s.price)} / {s.unit}{s.maxKg ? ` · gồm ${s.maxKg} kg (đếm theo kg cân được)` : ''}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label={`Bớt ${s.name}`} onClick={() => setQty(s.id, qty - 1)} disabled={qty === 0} className="rounded-md border border-gray-300 p-1 text-gray-600 hover:bg-gray-50 disabled:opacity-40"><Minus className="h-3.5 w-3.5" /></button>
                      <span className="w-10 text-center text-sm font-semibold">{qty}{s.maxKg ? ' kg' : ''}</span>
                      <button type="button" aria-label={`Thêm ${s.name}`} onClick={() => increase(s, qty)} className="rounded-md border border-gray-300 p-1 text-gray-600 hover:bg-gray-50"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {errors.items && <span className="mt-1 block text-xs text-red-600">{errors.items}</span>}
        </div>

        <label className="block text-sm font-medium text-gray-700">
          Ghi chú (không bắt buộc)
          <textarea value={form.note} onChange={update('note')} rows={2} className={input} placeholder="Ví dụ: áo trắng giặt riêng" />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.paidNow} onChange={update('paidNow')} className="h-4 w-4 rounded border-gray-300" />
            Khách trả tiền mặt ngay
          </label>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">Tạm tính <strong className="text-base text-blue-700">{formatVND(total)}</strong></span>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Tạo đơn
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
