import { Link } from 'react-router-dom';
import { Hammer } from 'lucide-react';

/** Trang tạm cho những trang các bước sau sẽ xây. Thay element của route khi trang thật đã có. */
export default function ComingSoon({ title }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <Hammer className="h-12 w-12 text-blue-500" />
      <h1 className="mt-4 text-xl font-bold text-gray-900">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">Trang này sẽ được xây dựng ở bước tiếp theo.</p>
      <Link to="/" className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
        Về trang chủ
      </Link>
    </div>
  );
}
