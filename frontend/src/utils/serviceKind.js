import { BedDouble, Footprints, Shirt, Sparkles, WashingMachine, Zap } from 'lucide-react';

/**
 * Nhóm dịch vụ suy ra từ tên / đơn vị, để mỗi loại có biểu tượng và màu riêng
 * thay vì mọi dịch vụ cùng một hình chiếc áo.
 */
const KINDS = {
  shoes: { icon: Footprints, tile: 'bg-emerald-50 text-emerald-600', banner: 'from-emerald-400 to-teal-500', label: 'Giặt giày' },
  express: { icon: Zap, tile: 'bg-amber-50 text-amber-600', banner: 'from-amber-400 to-orange-500', label: 'Lấy trong ngày' },
  bedding: { icon: BedDouble, tile: 'bg-violet-50 text-violet-600', banner: 'from-violet-400 to-indigo-500', label: 'Chăn ga gối đệm' },
  dry: { icon: Sparkles, tile: 'bg-rose-50 text-rose-600', banner: 'from-rose-400 to-pink-500', label: 'Đồ cao cấp' },
  wash: { icon: WashingMachine, tile: 'bg-sky-50 text-sky-600', banner: 'from-sky-400 to-blue-600', label: 'Giặt sấy theo gói' },
  other: { icon: Shirt, tile: 'bg-blue-50 text-blue-600', banner: 'from-blue-400 to-blue-600', label: 'Dịch vụ' },
};

/** Bỏ dấu để so khớp tên ("Chăn" -> "chan"). */
const plain = (text) => (text ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

export function serviceKind(service) {
  const name = plain(service?.name);
  const unit = plain(service?.unit);
  if (unit === 'doi' || name.includes('giay')) return KINDS.shoes;
  if (name.includes('nhanh') || name.includes('express')) return KINDS.express;
  // xét gói giặt sấy TRƯỚC chăn ga: bỏ dấu thì "gói" và "gối" đều thành "goi"
  if (unit === 'goi' || unit === 'kg' || name.startsWith('goi giat') || name.includes('giat say')) return KINDS.wash;
  if (/\b(chan|dem|nem|ga)\b/.test(name)) return KINDS.bedding;
  if (name.includes('giat kho') || name.includes('vest') || name.includes('cao cap')) return KINDS.dry;
  return KINDS.other;
}

