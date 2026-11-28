import { serviceKind } from '../../utils/serviceKind';

/**
 * Hình đại diện của một dịch vụ: ảnh thật nếu admin đã nhập imageUrl, không thì ô màu kèm biểu tượng theo loại.
 * size: 'sm' (ô 40px trong danh sách), 'md' (ô 56px), 'banner' (dải ảnh đầu thẻ dịch vụ).
 */
export default function ServiceIcon({ service, size = 'md' }) {
  const kind = serviceKind(service);
  const Icon = kind.icon;

  if (size === 'banner') {
    if (service?.imageUrl) {
      return <img src={service.imageUrl} alt={service.name} className="h-40 w-full object-cover" loading="lazy" />;
    }
    return (
      <div className={`relative flex h-40 w-full items-center justify-center overflow-hidden bg-gradient-to-br ${kind.banner}`}>
        <span className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-white/15" aria-hidden="true" />
        <span className="absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-white/10" aria-hidden="true" />
        <Icon className="relative h-14 w-14 text-white drop-shadow-sm" strokeWidth={1.6} aria-hidden="true" />
        <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-gray-800">{kind.label}</span>
      </div>
    );
  }

  const box = size === 'sm' ? 'h-10 w-10' : 'h-14 w-14';
  const icon = size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';
  if (service?.imageUrl) {
    return <img src={service.imageUrl} alt="" className={`${box} shrink-0 rounded-lg object-cover`} />;
  }
  return (
    <span className={`flex ${box} shrink-0 items-center justify-center rounded-lg ${kind.tile}`}>
      <Icon className={icon} aria-hidden="true" />
    </span>
  );
}
