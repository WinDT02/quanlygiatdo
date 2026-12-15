import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bike, CalendarDays, Check, Copy, Loader2, Lock, LockOpen, Mail, MapPin, Pencil, Phone, Plus, Search, ShieldCheck, UserCheck, UserX, Users } from 'lucide-react';
import { fetchEmployees, updateUserStatus } from '../api/adminApi';
import { getErrorMessage } from '../api/axiosClient';
import { formatDateTime } from '../utils/format';
import { Alert, useToast } from '../components/common/Toast';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Modal from '../components/common/Modal';
import EmployeeFormModal from '../components/admin/EmployeeFormModal';

const FILTERS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'ACTIVE', label: 'Đang làm việc' },
  { key: 'BANNED', label: 'Đã khóa' },
  { key: 'SHIPPER', label: 'Shipper' },
];

function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* trình duyệt chặn clipboard: chữ vẫn chọn được trên màn hình */
    }
  };
  return (
    <button type="button" onClick={copy} className="rounded-lg border border-gray-300 p-2 text-gray-600 hover:bg-gray-50" aria-label={label}>
      {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

export default function EmployeeManagement() {
  const toast = useToast();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null); // nhân viên đang sửa (null = popup thêm mới)
  const [created, setCreated] = useState(null); // { employee, temporaryPassword, mode }
  const [statusTarget, setStatusTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEmployees(await fetchEmployees());
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchFilter = (e) => filter === 'ALL' || (filter === 'SHIPPER' ? e.role === 'SHIPPER' : e.status === filter);
    return employees.filter((e) => matchFilter(e) && (!q || e.fullName.toLowerCase().includes(q) || e.email.toLowerCase().includes(q) || (e.phone ?? '').includes(q)));
  }, [employees, filter, search]);

  const confirmStatusChange = async () => {
    const next = statusTarget.status === 'ACTIVE' ? 'BANNED' : 'ACTIVE';
    setBusy(true);
    try {
      await updateUserStatus(statusTarget.userId, next); // userId, không phải id nhân viên
      toast.success(next === 'BANNED' ? `Đã khóa tài khoản ${statusTarget.fullName}` : `Đã mở khóa tài khoản ${statusTarget.fullName}`);
      setEmployees((list) => list.map((e) => (e.id === statusTarget.id ? { ...e, status: next } : e)));
      setStatusTarget(null);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const locking = statusTarget?.status === 'ACTIVE';
  const activeCount = employees.filter((e) => e.status === 'ACTIVE').length;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (emp) => {
    setEditing(emp);
    setFormOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý nhân viên</h1>
          <p className="mt-1 text-sm text-gray-500">Tài khoản nhân viên xử lý đơn hàng. Khóa tài khoản có hiệu lực ngay lập tức.</p>
        </div>
        <button type="button" onClick={openCreate} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
          <Plus className="h-4 w-4" /> Thêm nhân viên
        </button>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          { icon: Users, label: 'Tổng nhân sự', value: employees.length, tone: 'bg-blue-50 text-blue-600' },
          { icon: UserCheck, label: 'Đang làm việc', value: activeCount, tone: 'bg-green-50 text-green-600' },
          { icon: UserX, label: 'Đã khóa', value: employees.length - activeCount, tone: 'bg-red-50 text-red-600' },
        ].map(({ icon: Icon, label, value, tone }) => (
          <div key={label} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></span>
            <div><p className="text-2xl font-bold text-gray-900">{value}</p><p className="text-xs text-gray-500">{label}</p></div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-x-auto" role="tablist">
          {FILTERS.map(({ key, label }) => (
            <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => setFilter(key)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === key ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tên, email hoặc số điện thoại" aria-label="Tìm nhân viên" className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200" />
        </div>
      </div>

      {error && <Alert variant="error" className="mt-4">{error} <button type="button" onClick={load} className="font-semibold underline">Thử lại</button></Alert>}

      {loading && employees.length === 0 ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
      ) : visible.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-white py-16 text-center shadow-sm ring-1 ring-gray-100">
          <Users className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-gray-600">{employees.length === 0 ? 'Chưa có nhân viên nào.' : 'Không có nhân viên phù hợp.'}</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((emp) => {
            const active = emp.status === 'ACTIVE';
            return (
              <li key={emp.id} className={`flex flex-col rounded-2xl bg-white shadow-sm ring-1 transition hover:shadow-md ${active ? 'ring-gray-100' : 'ring-red-100'}`}>
                <div className="flex items-start gap-3 p-5">
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${active ? 'bg-gradient-to-br from-blue-500 to-sky-400' : 'bg-gray-300'}`}>
                    {emp.fullName.trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-gray-900">{emp.fullName}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {emp.role === 'ADMIN' && <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700"><ShieldCheck className="h-3 w-3" /> Quản lý</span>}
                      {emp.role === 'SHIPPER' && <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700"><Bike className="h-3 w-3" /> Shipper</span>}
                      {emp.role === 'EMPLOYEE' && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700">Nhân viên giặt</span>}
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{active ? 'Đang làm việc' : 'Đã khóa'}</span>
                    </div>
                  </div>
                </div>
                <dl className="flex-1 space-y-2 border-t border-gray-100 px-5 py-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0 text-gray-400" /><dd className="truncate">{emp.email}</dd></div>
                  <div className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-gray-400" /><dd>{emp.phone || <span className="text-gray-400">Chưa có số điện thoại</span>}</dd></div>
                  <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" /><dd className="line-clamp-2">{emp.address || <span className="text-gray-400">Chưa có địa chỉ</span>}</dd></div>
                  <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-gray-400" /><dd>Tham gia {formatDateTime(emp.createdAt)}</dd></div>
                </dl>
                <div className="flex gap-2 border-t border-gray-100 p-3">
                  <button type="button" onClick={() => openEdit(emp)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                    <Pencil className="h-4 w-4" /> Sửa
                  </button>
                  {emp.role !== 'ADMIN' && (
                    <button type="button" onClick={() => setStatusTarget(emp)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-sm font-medium ${active ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-green-300 text-green-700 hover:bg-green-50'}`}>
                      {active ? <><Lock className="h-4 w-4" /> Khóa</> : <><LockOpen className="h-4 w-4" /> Mở khóa</>}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {formOpen && (
        <EmployeeFormModal
          employee={editing}
          onClose={() => setFormOpen(false)}
          onSaved={(result, mode) => {
            setFormOpen(false);
            if (mode === 'create' || result.temporaryPassword) {
              setCreated({ ...result, mode }); // hiện email + mật khẩu tạm (chỉ một lần)
            } else {
              toast.success(`Đã lưu thông tin ${result.employee.fullName}`);
            }
            setEmployees((list) => (mode === 'edit' ? list.map((e) => (e.id === result.employee.id ? result.employee : e)) : list));
            if (mode === 'create') load();
          }}
        />
      )}

      {created && (
        <Modal title={created.mode === 'edit' ? 'Đã đặt lại mật khẩu' : 'Đã tạo tài khoản nhân viên'} onClose={() => setCreated(null)} size="sm">
          <div className="space-y-4 text-sm">
            <p className="text-gray-600">
              {created.mode === 'edit' ? 'Mật khẩu mới của ' : 'Tài khoản của '}
              <span className="font-semibold text-gray-900">{created.employee.fullName}</span>
              {created.mode === 'edit' ? ' đã được tạo.' : ' đã sẵn sàng.'}
            </p>
            <div className="space-y-2 rounded-xl bg-gray-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0"><p className="text-xs text-gray-500">Email đăng nhập</p><p className="truncate font-mono text-gray-900">{created.employee.email}</p></div>
                <CopyButton text={created.employee.email} label="Sao chép email" />
              </div>
              {created.temporaryPassword ? (
                <div className="flex items-center justify-between gap-2 border-t border-gray-200 pt-2">
                  <div className="min-w-0"><p className="text-xs text-gray-500">Mật khẩu tạm</p><p className="select-all font-mono text-base font-semibold text-gray-900">{created.temporaryPassword}</p></div>
                  <CopyButton text={created.temporaryPassword} label="Sao chép mật khẩu" />
                </div>
              ) : (
                <p className="border-t border-gray-200 pt-2 text-gray-500">Mật khẩu là mật khẩu bạn vừa nhập.</p>
              )}
            </div>
            {created.temporaryPassword && <Alert variant="warning">Mật khẩu chỉ hiển thị một lần này. Hãy gửi cho nhân viên ngay; sau khi đóng cửa sổ sẽ không xem lại được.</Alert>}
            <div className="flex justify-end"><button type="button" onClick={() => setCreated(null)} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">Đã lưu lại</button></div>
          </div>
        </Modal>
      )}

      {statusTarget && (
        <ConfirmDialog title={locking ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?'} confirmLabel={locking ? 'Khóa tài khoản' : 'Mở khóa'} danger={locking} busy={busy} onConfirm={confirmStatusChange} onClose={() => setStatusTarget(null)}>
          {locking
            ? <>Nhân viên <span className="font-semibold">{statusTarget.fullName}</span> sẽ không thể đăng nhập và không nhận thêm đơn. Phiên đang đăng nhập cũng bị chặn ngay.</>
            : <>Nhân viên <span className="font-semibold">{statusTarget.fullName}</span> sẽ đăng nhập và nhận đơn trở lại bình thường.</>}
        </ConfirmDialog>
      )}
    </div>
  );
}
