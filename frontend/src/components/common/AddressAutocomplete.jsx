import { useEffect, useId, useRef, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { addressProvider, newSessionToken, searchAddresses } from '../../utils/addressSearch';

const PROVIDER_CREDIT = { google: 'Powered by Google', goong: 'Dữ liệu bản đồ: Goong', osm: '© OpenStreetMap contributors' };

const MIN_CHARS = 3;

/**
 * Ô nhập địa chỉ có gợi ý kiểu Google Maps: gõ "184 cao lo" thì một danh sách địa chỉ thật sẽ xổ xuống.
 * Phím mũi tên + Enter / bấm chuột để chọn, Esc để đóng danh sách. Chữ vẫn sửa được, nên địa chỉ không có
 * trong danh sách vẫn có thể tự gõ tay.
 *
 * Điều khiển như input thường, nhưng `onChange` nhận CHUỖI (không phải event).
 */
export default function AddressAutocomplete({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder = 'Số nhà, đường, phường, quận',
  icon: Icon = MapPin,
  id: idProp,
  className = '',
  ...inputProps
}) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const listId = `${id}-listbox`;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [items, setItems] = useState([]);
  const [active, setActive] = useState(-1);
  const [searched, setSearched] = useState('');

  const wrapperRef = useRef(null);
  const typedRef = useRef(false); // chỉ tìm kiếm với chữ người dùng gõ, không tìm với chữ ta tự đặt (chọn gợi ý / điền sẵn)
  const sessionRef = useRef(newSessionToken());

  const query = (value ?? '').trim();
  const debounced = useDebounce(query, 350);

  useEffect(() => {
    if (!typedRef.current || debounced.length < MIN_CHARS) {
      setItems([]);
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    searchAddresses(debounced, { signal: controller.signal, sessionToken: sessionRef.current })
      .then((found) => {
        setItems(found);
        setSearched(debounced);
        setActive(-1);
        setOpen(true);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setItems([]);
        setFailed(true); // khi dịch vụ tra cứu không kết nối được thì ô vẫn hoạt động như input thường
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debounced]);

  useEffect(() => {
    const close = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const choose = (item) => {
    typedRef.current = false; // lần đổi `value` kế tiếp là do ta đặt, đừng tìm kiếm lại
    onChange(item.text);
    setItems([]);
    setOpen(false);
    setActive(-1);
    sessionRef.current = newSessionToken(); // chọn xong một địa chỉ thì kết thúc phiên tính phí của Google
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || items.length === 0) {
      if (e.key === 'ArrowDown' && items.length > 0) setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault(); // chọn gợi ý thay vì gửi form
      choose(items[active]);
    }
  };

  const showList = open && items.length > 0;
  const showEmpty = open && !loading && !failed && items.length === 0 && searched === debounced && debounced.length >= MIN_CHARS && typedRef.current;

  return (
    <div ref={wrapperRef} className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />}
        <input
          id={id}
          type="text"
          autoComplete="off" // tự điền địa chỉ của trình duyệt sẽ che mất danh sách của ta
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-invalid={Boolean(error)}
          placeholder={placeholder}
          {...inputProps}
          value={value ?? ''}
          onChange={(e) => {
            typedRef.current = true;
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => items.length > 0 && setOpen(true)}
          onKeyDown={onKeyDown}
          className={`w-full rounded-lg border py-2.5 text-sm outline-none transition focus:ring-2 ${Icon ? 'pl-9' : 'pl-3'} pr-9 ${
            error ? 'border-red-400 focus:ring-red-200' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
          }`}
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400" aria-label="Đang tìm địa chỉ" />}

        {showList && (
          <ul
            id={listId}
            role="listbox"
            className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg"
          >
            {items.map((item, i) => (
              <li
                key={`${item.id}-${i}`}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault(); // giữ focus ở ô nhập để danh sách không đóng trước khi cú bấm chuột kịp được ghi nhận
                  choose(item);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-start gap-2 px-3 py-2 text-sm ${i === active ? 'bg-blue-50' : ''}`}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                {item.main ? (
                  <span>
                    <span className="block font-medium text-gray-900">{item.main}</span>
                    {item.secondary && <span className="block text-xs text-gray-500">{item.secondary}</span>}
                  </span>
                ) : (
                  <span className="text-gray-800">{item.text}</span>
                )}
              </li>
            ))}
            <li className="px-3 pb-1 pt-1 text-right text-[10px] text-gray-400" aria-hidden="true">
              {PROVIDER_CREDIT[addressProvider()]}
            </li>
          </ul>
        )}

        {showEmpty && (
          <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-500 shadow-lg">
            Không tìm thấy gợi ý, bạn có thể tự nhập địa chỉ đầy đủ.
          </div>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : failed ? (
        <p className="mt-1 text-xs text-amber-600">Chưa tải được gợi ý địa chỉ, bạn vẫn có thể tự nhập.</p>
      ) : (
        hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>
      )}
    </div>
  );
}
