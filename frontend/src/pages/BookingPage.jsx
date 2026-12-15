import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import ServiceIcon from '../components/common/ServiceIcon';
import { CheckCircle2, Lightbulb, Loader2, Minus, Phone, Plus, Shirt, Sparkles, Tag, Truck, Store, X } from 'lucide-react';
import { checkPromotion, createOrder, fetchServices, redirectToVnpay, suggestPromotions } from '../api/laundryApi';
import { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { OVERWEIGHT_FEE_PER_KG, SHIPPING_FEE } from '../config/orders';
import { formatVND } from '../utils/format';
import { Alert, useToast } from '../components/common/Toast';
import OrderConfirmModal from '../components/booking/OrderConfirmModal';
import AddressAutocomplete from '../components/common/AddressAutocomplete';

const MAX_QUANTITY = 1000;
const PHONE_PATTERN = /^0\d{9}$/;

/**
 * Nút - / + và ô số. `min` = 0 nghĩa là giảm về 0 thì bỏ dịch vụ khỏi đơn (trang cha hiện lại nút "Chọn").
 * Ô giữ chữ riêng khi đang gõ, nên có thể xóa trắng rồi gõ lại mà dòng không biến mất.
 */
function Stepper({ value, onChange, min = 0, max = MAX_QUANTITY, suffix, label }) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clamp = (n) => Math.min(Math.max(n, min), max);

  const handleInput = (event) => {
    const text = event.target.value.replace(/\D/g, '').slice(0, 4);
    setDraft(text);
    const parsed = parseInt(text, 10);
    if (parsed >= 1) onChange(clamp(parsed));
  };

  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => onChange(clamp(value - 1))} className="rounded-lg border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-100" aria-label={`Giảm ${label}`}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        inputMode="numeric"
        value={draft}
        onChange={handleInput}
        onBlur={() => setDraft(String(value))}
        className="w-14 rounded-lg border border-gray-300 py-1.5 text-center text-sm outline-none focus:border-blue-500"
        aria-label={label}
      />
      {suffix && <span className="text-sm text-gray-500">{suffix}</span>}
      <button type="button" onClick={() => onChange(clamp(value + 1))} className="rounded-lg border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-100" aria-label={`Tăng ${label}`}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Thành tiền một dòng: gói theo kg = giá gói + kg vượt sức chứa x phí mỗi kg; dịch vụ thường = giá x số lượng. */
function lineTotal(service, pick) {
  return service.maxKg ? Number(service.price) : Number(service.price) * pick.quantity;
}

/** "Gói giặt sấy nhanh 6 kg" -> "Gói giặt sấy nhanh": các gói cùng loại, chỉ khác mốc kg. */
const familyName = (name) => name.replace(/\d+\s*kg/i, '').replace(/\s+/g, ' ').trim();
const packageFamily = (name) => familyName(name).toLowerCase();

export default function BookingPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // ---- danh mục ----
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [servicesError, setServicesError] = useState('');

  // ---- form ----
  const [picks, setPicks] = useState({}); // { [serviceId]: { quantity, kg } }
  const [deliveryMethod, setDeliveryMethod] = useState('PICKUP');
  const [address, setAddress] = useState(user?.address ?? '');
  const [returnAddress, setReturnAddress] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});

  // ---- khuyến mãi ----
  const [suggestions, setSuggestions] = useState([]);
  const [suggesting, setSuggesting] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(null); // { code, title, percent, discountAmount, auto }
  const [promoMessage, setPromoMessage] = useState(null); // { ok, text }
  const [promoChecking, setPromoChecking] = useState(false);
  const promoTouched = useRef(false); // khách đã tự chọn / bỏ mã thì không tự áp mã gợi ý nữa
  const promoRef = useRef(null);
  useEffect(() => {
    promoRef.current = promo;
  }, [promo]);

  // ---- xác nhận / gửi đơn ----
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const pickFor = () => ({ quantity: 1 });

  const loadServices = () => {
    setServicesLoading(true);
    setServicesError('');
    fetchServices()
      .then((list) => {
        setServices(list);
        // /booking?service=3 (từ trang chủ / trang chi tiết) bắt đầu với gói đó đã được chọn
        const preselected = list.find((s) => s.id === Number(searchParams.get('service')));
        if (preselected) setPicks({ [preselected.id]: pickFor(preselected) });
      })
      .catch((e) => setServicesError(getErrorMessage(e)))
      .finally(() => setServicesLoading(false));
  };

  useEffect(() => {
    loadServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- các dòng đơn ----
  const lines = useMemo(
    () =>
      services
        .filter((s) => picks[s.id])
        .map((s) => {
          const pick = picks[s.id];
          return {
            id: s.id,
            service: s,
            name: s.name,
            quantity: s.maxKg ? 1 : pick.quantity,
            label: s.maxKg ? s.name : `${s.name} × ${pick.quantity} ${s.unit}`,
            total: lineTotal(s, pick),
          };
        }),
    [services, picks],
  );
  const linesKey = lines.map((l) => `${l.id}:${l.total}`).join('|');

  // ---- gợi ý mã: hỏi server mỗi khi giỏ đổi (chờ 400ms để không gọi liên tục khi bấm +/-) ----
  useEffect(() => {
    if (lines.length === 0) {
      setSuggestions([]);
      if (promo) setPromo(null);
      return undefined;
    }
    let cancelled = false;
    setSuggesting(true);
    const timer = setTimeout(() => {
      suggestPromotions(lines.map((l) => ({ serviceId: l.id, amount: l.total })))
        .then((list) => {
          if (cancelled) return;
          setSuggestions(list);
          const current = promoRef.current;
          if (current && !current.auto) {
            // mã đang dùng: cập nhật số tiền giảm theo giỏ mới, hoặc bỏ nếu không còn áp dụng cho gói nào
            const again = list.find((x) => x.code === current.code);
            if (again) {
              setPromo({ ...current, discountAmount: Number(again.discountAmount) });
            } else {
              setPromo(null);
              setPromoMessage({ ok: false, text: `Mã ${current.code} không áp dụng cho các gói đang chọn nên đã được bỏ.` });
            }
            return;
          }
          // mã do hệ thống tự chọn: luôn đổi theo mã giảm nhiều nhất cho giỏ hiện tại
          const best = list.find((x) => x.best);
          if (best && !promoTouched.current) {
            setPromo({ code: best.code, title: best.title, percent: Number(best.discountPercent), discountAmount: Number(best.discountAmount), auto: true });
          } else if (current?.auto) {
            setPromo(null);
          }
        })
        .catch(() => !cancelled && setSuggestions([]))
        .finally(() => !cancelled && setSuggesting(false));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey]);

  // ---- tổng tiền ----
  const summary = useMemo(() => {
    const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
    const discount = promo ? Math.min(subtotal, promo.discountAmount ?? 0) : 0;
    const shipping = deliveryMethod === 'PICKUP' ? SHIPPING_FEE : 0;
    return {
      lines,
      subtotal,
      discount,
      shipping,
      total: subtotal - discount + shipping,
      promoCode: promo?.code,
      deliveryMethod,
      address: address.trim(),
    };
  }, [lines, promo, deliveryMethod, address]);

  const setPick = (service, patch) =>
    setPicks((p) => {
      const next = { ...p, [service.id]: { ...(p[service.id] ?? pickFor(service)), ...patch } };
      if (!service.maxKg && next[service.id].quantity <= 0) delete next[service.id];
      return next;
    });
  /** Gói theo kg: mỗi loại gói chỉ một mốc. Chọn mốc khác thì bỏ mốc đang chọn của cùng loại; bấm lại mốc đang chọn để bỏ. */
  const choosePackage = (service) =>
    setPicks((p) => {
      const next = { ...p };
      if (next[service.id]) {
        delete next[service.id];
        return next;
      }
      services
        .filter((x) => x.maxKg && packageFamily(x.name) === packageFamily(service.name))
        .forEach((x) => delete next[x.id]);
      next[service.id] = pickFor(service);
      return next;
    });

  // gói theo kg gom theo loại (Gói giặt sấy: 3 / 6 / 10 kg), dịch vụ còn lại hiện như cũ
  const families = [];
  services.filter((x) => x.maxKg).forEach((x) => {
    const key = packageFamily(x.name);
    let f = families.find((y) => y.key === key);
    if (!f) {
      f = { key, name: familyName(x.name), options: [] };
      families.push(f);
    }
    f.options.push(x);
  });
  families.forEach((f) => f.options.sort((a, b) => a.maxKg - b.maxKg));
  const otherServices = services.filter((x) => !x.maxKg);

  // ---- khuyến mãi ----
  const applyPromo = async (rawCode = promoInput) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    promoTouched.current = true;
    setPromoInput(code);
    setPromoChecking(true);
    setPromoMessage(null);
    try {
      const result = await checkPromotion(code, summary.subtotal, lines.map((l) => ({ serviceId: l.id, amount: l.total })));
      if (result.valid) {
        setPromo({ code: result.code, title: result.title, percent: Number(result.discountPercent), discountAmount: Number(result.discountAmount ?? 0), auto: false });
        setPromoMessage({ ok: true, text: `Đang dùng mã ${result.code}: giảm ${formatVND(result.discountAmount ?? 0)}` });
        setPromoInput('');
      } else {
        setPromoMessage({ ok: false, text: result.message });
      }
    } catch (e) {
      setPromoMessage({ ok: false, text: getErrorMessage(e) });
    } finally {
      setPromoChecking(false);
    }
  };

  const removePromo = () => {
    promoTouched.current = true;
    setPromo(null);
    setPromoMessage(null);
  };

  // ---- gửi đơn ----
  const composedNote = () => {
    const parts = [];
    if (returnAddress.trim()) parts.push(`Giao trả tại: ${returnAddress.trim()}`); // backend chỉ có một trường địa chỉ
    if (note.trim()) parts.push(note.trim());
    return parts.join('\n');
  };

  const openConfirm = () => {
    const next = {};
    if (lines.length === 0) next.items = 'Vui lòng chọn ít nhất một gói';
    if (!PHONE_PATTERN.test(phone.trim())) next.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0';
    if (deliveryMethod === 'PICKUP' && !address.trim()) next.address = 'Vui lòng nhập địa chỉ lấy đồ';
    if (address.length > 500 || returnAddress.length > 500) next.address = 'Địa chỉ tối đa 500 ký tự';
    if (composedNote().length > 2000) next.note = 'Ghi chú quá dài (tối đa 2000 ký tự)';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.warning(Object.values(next)[0]);
      return;
    }
    setSubmitError('');
    setConfirmOpen(true);
  };

  const placeOrder = async (method) => {
    setSubmitError('');
    setSubmitting(true);
    let order;
    try {
      order = await createOrder({
        items: lines.map((l) => ({ serviceId: l.id, quantity: l.quantity })),
        deliveryMethod,
        shippingAddress: deliveryMethod === 'PICKUP' ? address.trim() : null,
        note: composedNote() || null,
        contactPhone: phone.trim(),
        promotionCode: promo?.code ?? null,
      });
    } catch (e) {
      setSubmitError(getErrorMessage(e));
      setSubmitting(false);
      return;
    }
    refreshUser?.().catch(() => {}); // số điện thoại vừa nhập đã được lưu vào hồ sơ

    if (method === 'VNPAY') {
      try {
        await redirectToVnpay(order.id); // trình duyệt chuyển sang VNPay
        return;
      } catch (e) {
        // đơn đã tạo; có thể thanh toán lại trong "Đơn của tôi"
        toast.warning(`Đơn #${order.id} đã được tạo nhưng chưa mở được VNPay (${getErrorMessage(e)}). Bạn có thể thanh toán lại trong Đơn của tôi.`, 9000);
        navigate('/my-orders', { replace: true, state: { openOrderId: order.id } });
        return;
      }
    }
    toast.success(`Đặt giặt thành công! Mã đơn #${order.id}. Bạn thanh toán tiền mặt cho shipper khi nhận đồ.`, 7000);
    navigate('/my-orders', { replace: true, state: { openOrderId: order.id } });
  };

  const otherSuggestions = suggestions.filter((s) => s.code !== promo?.code);

  // ---- hiển thị ----
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-gray-900">Đặt giặt</h1>
      <p className="mt-1 text-sm text-gray-500">Chọn gói, nhập thông tin giao nhận. Không cần hẹn giờ: shipper sẽ gọi cho bạn trước khi tới.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* 1. gói */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Shirt className="h-5 w-5 text-blue-600" /> 1. Chọn gói</h2>
            {errors.items && <p className="mt-2 text-sm text-red-600">{errors.items}</p>}
            {servicesLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
            ) : servicesError ? (
              <Alert variant="error" className="mt-3">
                {servicesError}{' '}
                <button type="button" onClick={loadServices} className="font-semibold underline">Thử lại</button>
              </Alert>
            ) : services.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">Hiện chưa có gói nào đang hoạt động.</p>
            ) : (
              <div className="mt-3 space-y-5">
                {/* gói theo kg: hiện từng gói kèm ảnh như cũ, nhưng mỗi loại chỉ chọn được một mốc */}
                {families.map((f) => {
                  const chosen = f.options.find((o) => picks[o.id]);
                  return (
                    <div key={f.key}>
                      <p className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                        {f.name}
                        <span className="font-normal text-gray-500">· chọn 1 mốc{chosen ? ` (đang chọn ${chosen.maxKg} kg)` : ''}</span>
                      </p>
                      <ul className="mt-1 divide-y divide-gray-100" role="radiogroup" aria-label={f.name}>
                        {f.options.map((s) => {
                          const active = Boolean(picks[s.id]);
                          return (
                            <li key={s.id} className={`flex flex-wrap items-center gap-3 py-3 ${active ? 'rounded-xl bg-blue-50/60 px-2' : ''}`}>
                              <ServiceIcon service={s} />
                              <div className="min-w-0 flex-1">
                                <Link to={`/services/${s.id}`} className="font-medium text-gray-900 hover:text-blue-700">{s.name}</Link>
                                <p className="text-sm text-blue-700">{formatVND(s.price)} / {s.unit} · gồm {s.maxKg} kg</p>
                                {s.description && <p className="line-clamp-1 text-xs text-gray-500">{s.description}</p>}
                              </div>
                              <button type="button" role="radio" aria-checked={active} onClick={() => choosePackage(s)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-1.5 text-sm font-medium transition ${active ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700' : 'border-blue-600 text-blue-600 hover:bg-blue-50'}`}>
                                {active ? <><CheckCircle2 className="h-4 w-4" /> Đã chọn</> : chosen ? 'Đổi sang' : 'Chọn'}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}

                {/* dịch vụ tính theo cái / đôi */}
                {otherServices.length > 0 && (
                  <div>
                    {families.length > 0 && <p className="text-sm font-semibold text-gray-800">Dịch vụ khác</p>}
                    <ul className="mt-1 divide-y divide-gray-100">
                      {otherServices.map((s) => {
                        const pick = picks[s.id];
                        const line = lines.find((l) => l.id === s.id);
                        return (
                          <li key={s.id} className={`flex flex-wrap items-center gap-3 py-3 ${pick ? 'rounded-xl bg-blue-50/60 px-2' : ''}`}>
                            <ServiceIcon service={s} />
                            <div className="min-w-0 flex-1">
                              <Link to={`/services/${s.id}`} className="font-medium text-gray-900 hover:text-blue-700">{s.name}</Link>
                              <p className="text-sm text-blue-700">{formatVND(s.price)} / {s.unit}</p>
                              {s.description && <p className="line-clamp-1 text-xs text-gray-500">{s.description}</p>}
                            </div>
                            {!pick ? (
                              <button type="button" onClick={() => setPick(s, {})} className="rounded-lg border border-blue-600 px-4 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50">Chọn</button>
                            ) : (
                              <div className="text-right">
                                <Stepper value={pick.quantity} onChange={(v) => setPick(s, { quantity: v })} label={`số lượng ${s.name}`} />
                                <p className="mt-1 text-xs text-gray-500">{pick.quantity} {s.unit} = <span className="font-semibold text-gray-800">{formatVND(line.total)}</span></p>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
            {families.length > 0 && (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                Mỗi loại gói chọn một mốc 3, 6 hoặc 10 kg. Tiệm cân lại khi nhận đồ: nếu nặng hơn mốc đã chọn,
                phần vượt tính phụ thu {formatVND(OVERWEIGHT_FEE_PER_KG)}/kg (trả tiền mặt hoặc VNPay trong "Đơn của tôi").
              </p>
            )}
          </section>

          {/* 2. giao nhận */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Truck className="h-5 w-5 text-blue-600" /> 2. Giao nhận</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                { value: 'PICKUP', icon: Truck, title: 'Shipper tới lấy & giao đồ', desc: `Phí vận chuyển ${formatVND(SHIPPING_FEE)}` },
                { value: 'DROP_OFF', icon: Store, title: 'Tôi tự mang đến tiệm', desc: 'Miễn phí vận chuyển' },
              ].map(({ value, icon: Icon, title, desc }) => (
                <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${deliveryMethod === value ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input type="radio" name="delivery" value={value} checked={deliveryMethod === value} onChange={() => setDeliveryMethod(value)} className="mt-1" />
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                  <span><span className="block text-sm font-semibold text-gray-900">{title}</span><span className="block text-xs text-gray-500">{desc}</span></span>
                </label>
              ))}
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="contact-phone" className="mb-1 flex items-center gap-1.5 text-sm font-medium text-gray-700"><Phone className="h-4 w-4" /> Số điện thoại liên hệ</label>
                <input id="contact-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} placeholder="Ví dụ 0912345678" className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 sm:w-64 ${errors.phone ? 'border-red-400 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'}`} />
                {errors.phone ? <p className="mt-1 text-xs text-red-600">{errors.phone}</p> : <p className="mt-1 text-xs text-gray-400">Shipper gọi số này trước khi tới lấy / giao đồ. Số được lưu vào hồ sơ cho lần sau.</p>}
              </div>

              {deliveryMethod === 'PICKUP' ? (
                <AddressAutocomplete id="pickup-address" label="Địa chỉ lấy đồ" value={address} onChange={setAddress} error={errors.address} />
              ) : (
                <Alert variant="info">Bạn mang đồ đến tiệm theo địa chỉ ở cuối trang. Đơn sẽ lưu địa chỉ tiệm.</Alert>
              )}

              <AddressAutocomplete id="return-address" label="Địa chỉ giao trả (nếu khác địa chỉ lấy đồ)" value={returnAddress} onChange={setReturnAddress}
                placeholder="Để trống nếu giao trả cùng địa chỉ / tự đến lấy" hint="Địa chỉ này được ghi vào ghi chú đơn hàng để shipper biết." />

              <div>
                <label htmlFor="note" className="mb-1 block text-sm font-medium text-gray-700">Ghi chú</label>
                <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: đồ len giặt nhẹ, áo trắng tách riêng, gọi trước 15 phút..." className="w-full rounded-lg border border-gray-300 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200" />
                {errors.note && <p className="mt-1 text-xs text-red-600">{errors.note}</p>}
              </div>
            </div>
          </section>

          {/* 3. khuyến mãi */}
          <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Tag className="h-5 w-5 text-blue-600" /> 3. Mã khuyến mãi</h2>

            {promo ? (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800 ring-1 ring-green-200">
                <span className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Đang dùng mã <b className="font-mono">{promo.code}</b> · giảm {formatVND(promo.discountAmount)}
                    {promo.auto && <span className="block text-xs text-green-700">Tự chọn vì đây là mã giảm nhiều nhất cho các gói bạn chọn.</span>}
                  </span>
                </span>
                <button type="button" onClick={removePromo} className="rounded p-1 hover:bg-green-100" aria-label="Bỏ mã"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              lines.length > 0 && !suggesting && suggestions.length === 0 && <p className="mt-2 text-sm text-gray-500">Chưa có mã nào dùng được cho các gói bạn chọn.</p>
            )}
            {promoMessage && !promoMessage.ok && <p className="mt-2 text-sm text-red-600">{promoMessage.text}</p>}

            {lines.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">Chọn gói trước, hệ thống sẽ gợi ý mã hợp lý nhất cho từng gói.</p>
            ) : (
              <>
                {suggesting && <p className="mt-3 flex items-center gap-2 text-xs text-gray-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tìm mã phù hợp...</p>}
                {otherSuggestions.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {otherSuggestions.map((s) => (
                      <li key={s.code} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-blue-300 px-3 py-2 text-sm">
                        <span>
                          <span className="font-mono font-bold text-blue-800">{s.code}</span>
                          {s.best && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800"><Sparkles className="h-3 w-3" /> Giảm nhiều nhất</span>}
                          <span className="block text-xs text-gray-500">
                            Giảm {Number(s.discountPercent)}% = {formatVND(s.discountAmount)} · {s.allServices ? 'mọi gói' : `cho ${s.applicableServiceNames.join(', ')}`}
                          </span>
                        </span>
                        <button type="button" onClick={() => applyPromo(s.code)} disabled={promoChecking} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                          {promo ? 'Dùng mã này' : 'Áp dụng'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={(e) => { e.preventDefault(); applyPromo(); }} className="mt-3 flex gap-2">
                  <input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} placeholder="Hoặc nhập mã khác" maxLength={50} className="flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200" aria-label="Mã khuyến mãi" />
                  <button type="submit" disabled={promoChecking || !promoInput.trim()} className="flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50">
                    {promoChecking && <Loader2 className="h-4 w-4 animate-spin" />} Áp dụng
                  </button>
                </form>
              </>
            )}
          </section>
        </div>

        {/* tóm tắt */}
        <aside className="lg:col-span-1">
          <div className="sticky top-20 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
            <h2 className="font-semibold text-gray-900">Tóm tắt đơn hàng</h2>
            {lines.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">Chưa chọn gói nào</p>
            ) : (
              <ul className="mt-3 space-y-1 text-sm">
                {lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-2">
                    <span className="text-gray-700">{l.label}</span>
                    <span className="shrink-0 font-medium">{formatVND(l.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-gray-500">Tạm tính</dt><dd>{formatVND(summary.subtotal)}</dd></div>
              {summary.discount > 0 && <div className="flex justify-between text-green-700"><dt>Giảm giá ({summary.promoCode})</dt><dd>-{formatVND(summary.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-gray-500">Phí vận chuyển</dt><dd>{formatVND(summary.shipping)}</dd></div>
              <div className="flex justify-between border-t border-gray-100 pt-2 text-lg font-bold"><dt>Tổng cộng</dt><dd className="text-blue-700">{formatVND(summary.total)}</dd></div>
            </dl>
            <button type="button" onClick={openConfirm} className="mt-4 w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700">
              Tiếp tục
            </button>
            <p className="mt-2 text-center text-xs text-gray-400">Số tiền cuối cùng do hệ thống tính khi tạo đơn.</p>
          </div>
        </aside>
      </div>

      {confirmOpen && (
        <OrderConfirmModal summary={summary} submitting={submitting} error={submitError} onConfirm={placeOrder} onClose={() => setConfirmOpen(false)} />
      )}
    </div>
  );
}
