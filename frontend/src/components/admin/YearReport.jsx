import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Loader2, Repeat, Trophy, UserPlus } from 'lucide-react';
import { fetchReport } from '../../api/adminApi';
import { getErrorMessage } from '../../api/axiosClient';
import { formatVND } from '../../utils/format';
import { Alert } from '../common/Toast';
import GroupedBarChart from './GroupedBarChart';

const MONTH_LABELS = Array.from({ length: 12 }, (_, i) => `T${i + 1}`);
const now = new Date();

function Change({ value }) {
  if (value === null || value === undefined) return <span className="text-gray-300">—</span>;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 font-medium ${up ? 'text-green-700' : 'text-red-600'}`}>
      <Icon className="h-3.5 w-3.5" /> {up ? '+' : ''}{value}%
    </span>
  );
}

/** Danh sách gói dùng nhiều nhất: thanh ngang một màu (một series), số đơn ghi bên cạnh. */
function TopServices({ rows, empty }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-gray-400">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.orderCount));
  return (
    <ol className="mt-3 space-y-3">
      {rows.slice(0, 6).map((r, i) => (
        <li key={r.serviceId}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate text-gray-800">{i === 0 && <Trophy className="mr-1 inline h-4 w-4 text-amber-500" />}{r.serviceName}</span>
            <span className="shrink-0 text-gray-900"><b>{r.orderCount}</b> đơn <span className="text-gray-400">· {formatVND(r.revenue)}</span></span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-gray-100">
            <div className="h-2 rounded-full" style={{ width: `${(r.orderCount / max) * 100}%`, backgroundColor: '#257de0' }} />
          </div>
          {r.totalKg > 0 && <p className="mt-0.5 text-xs text-gray-400">Tổng {r.totalKg} kg khách khai</p>}
        </li>
      ))}
    </ol>
  );
}

/**
 * Báo cáo theo năm cho trang Thống kê: doanh thu từng tháng (so với năm trước), bảng so sánh tháng,
 * khách mới / khách quay lại, gói dùng nhiều nhất trong tháng và trong năm.
 */
export default function YearReport() {
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    fetchReport(year, month)
      .then((r) => !cancelled && setReport(r))
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [year, month]);

  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i);
  const yearChange = report && Number(report.previousYearRevenue) > 0
    ? Math.round(((Number(report.yearRevenue) - Number(report.previousYearRevenue)) / Number(report.previousYearRevenue)) * 1000) / 10
    : null;
  const bestMonth = report?.months.reduce((best, m) => (Number(m.revenue) > Number(best.revenue) ? m : best), report.months[0]);
  const totalCustomers = report ? report.yearNewCustomers + report.yearReturningCustomers : 0;

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Báo cáo theo năm</h2>
          <p className="text-sm text-gray-500">Doanh thu = đơn hoàn thành (gồm phụ thu), tính theo tháng đặt đơn. Khách tính trên đơn không bị hủy.</p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-gray-600">Năm
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-gray-600">Tháng
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5">
              {MONTH_LABELS.map((l, i) => <option key={l} value={i + 1}>{i + 1}</option>)}
            </select>
          </label>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
        </div>
      </div>

      {error && <Alert variant="error" className="mt-4">{error}</Alert>}
      {!report ? (
        !error && <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : (
        <div className={loading ? 'opacity-60' : ''}>
          {/* số tổng của năm */}
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <p className="text-sm text-gray-500">Doanh thu năm {report.year}</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{formatVND(report.yearRevenue)}</p>
              <p className="mt-1 text-xs text-gray-500">So với {report.year - 1}: <Change value={yearChange} /></p>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <p className="text-sm text-gray-500">Đơn hoàn thành</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{report.yearOrders}</p>
              <p className="mt-1 text-xs text-gray-500">Tháng cao nhất: {bestMonth && Number(bestMonth.revenue) > 0 ? `T${bestMonth.month} (${formatVND(bestMonth.revenue)})` : '—'}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <p className="flex items-center gap-1.5 text-sm text-gray-500"><UserPlus className="h-4 w-4" /> Khách mới trong năm</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{report.yearNewCustomers}</p>
              <p className="mt-1 text-xs text-gray-500">Đặt đơn đầu tiên trong năm {report.year}</p>
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <p className="flex items-center gap-1.5 text-sm text-gray-500"><Repeat className="h-4 w-4" /> Khách quay lại</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{report.yearReturningCustomers}</p>
              <p className="mt-1 text-xs text-gray-500">{totalCustomers > 0 ? `${Math.round((report.yearReturningCustomers / totalCustomers) * 100)}% số khách có đơn trong năm` : 'Chưa có khách trong năm'}</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <h3 className="font-semibold text-gray-900">Doanh thu từng tháng</h3>
              <p className="mb-2 text-xs text-gray-500">Năm {report.year} so với cùng tháng năm {report.year - 1} · đơn vị: VNĐ</p>
              <GroupedBarChart
                title={`Doanh thu từng tháng năm ${report.year}`}
                labels={MONTH_LABELS}
                series={[
                  { name: `Năm ${report.year}`, values: report.months.map((m) => Number(m.revenue)) },
                  { name: `Năm ${report.year - 1}`, values: report.months.map((m) => Number(m.previousYearRevenue)) },
                ]}
                format={formatVND}
              />
            </section>
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <h3 className="font-semibold text-gray-900">Khách mới và khách quay lại</h3>
              <p className="mb-2 text-xs text-gray-500">Số khách có đơn trong tháng · năm {report.year}</p>
              <GroupedBarChart
                title={`Khách mới và khách quay lại năm ${report.year}`}
                labels={MONTH_LABELS}
                series={[
                  { name: 'Khách mới', values: report.months.map((m) => m.newCustomers) },
                  { name: 'Khách quay lại', values: report.months.map((m) => m.returningCustomers) },
                ]}
                format={(v) => `${v} khách`}
                compact={(v) => String(Math.round(v * 10) / 10)}
              />
            </section>
          </div>

          {/* bảng so sánh doanh thu các tháng */}
          <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
            <h3 className="px-5 pt-5 font-semibold text-gray-900">Bảng so sánh doanh thu các tháng năm {report.year}</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2">Tháng</th>
                    <th className="px-4 py-2 text-right">Doanh thu</th>
                    <th className="px-4 py-2 text-right">Đơn hoàn thành</th>
                    <th className="px-4 py-2 text-right">So với tháng trước</th>
                    <th className="px-4 py-2 text-right">Cùng kỳ {report.year - 1}</th>
                    <th className="px-4 py-2 text-right">Khách mới</th>
                    <th className="px-4 py-2 text-right">Khách quay lại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 tabular-nums">
                  {report.months.map((m) => (
                    <tr key={m.month} className={m.month === report.month ? 'bg-blue-50/60' : ''}>
                      <td className="px-4 py-2 font-medium text-gray-900">Tháng {m.month}</td>
                      <td className="px-4 py-2 text-right font-semibold text-gray-900">{formatVND(m.revenue)}</td>
                      <td className="px-4 py-2 text-right">{m.completedOrders}</td>
                      <td className="px-4 py-2 text-right"><Change value={m.changeFromPreviousMonthPercent} /></td>
                      <td className="px-4 py-2 text-right text-gray-500">{formatVND(m.previousYearRevenue)}</td>
                      <td className="px-4 py-2 text-right">{m.newCustomers}</td>
                      <td className="px-4 py-2 text-right">{m.returningCustomers}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 font-semibold">
                  <tr>
                    <td className="px-4 py-2">Cả năm</td>
                    <td className="px-4 py-2 text-right">{formatVND(report.yearRevenue)}</td>
                    <td className="px-4 py-2 text-right">{report.yearOrders}</td>
                    <td className="px-4 py-2 text-right"><Change value={yearChange} /></td>
                    <td className="px-4 py-2 text-right text-gray-500">{formatVND(report.previousYearRevenue)}</td>
                    <td className="px-4 py-2 text-right">{report.yearNewCustomers}</td>
                    <td className="px-4 py-2 text-right">{report.yearReturningCustomers}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* gói dùng nhiều nhất */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <h3 className="font-semibold text-gray-900">Gói dùng nhiều nhất tháng {report.month}/{report.year}</h3>
              <TopServices rows={report.topServicesOfMonth} empty="Tháng này chưa có đơn." />
            </section>
            <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <h3 className="font-semibold text-gray-900">Gói dùng nhiều nhất năm {report.year}</h3>
              <TopServices rows={report.topServicesOfYear} empty="Năm này chưa có đơn." />
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
