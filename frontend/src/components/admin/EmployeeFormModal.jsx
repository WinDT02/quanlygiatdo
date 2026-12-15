import { useState } from 'react';
import { Bike, KeyRound, Lock, Mail, MapPin, Phone, User, WashingMachine } from 'lucide-react';
import { createEmployee, updateEmployee } from '../../api/adminApi';
import { getErrorMessage } from '../../api/axiosClient';
import Modal from '../common/Modal';
import { Alert } from '../common/Toast';
import Field from '../auth/Field';
import AddressAutocomplete from '../common/AddressAutocomplete';
import SubmitButton from '../auth/SubmitButton';

/**
 * Popup thêm hoặc sửa nhân viên.
 *  - employee = null  -> thêm mới: tạo tài khoản EMPLOYEE (để trống mật khẩu thì server tự sinh một mật khẩu).
 *  - employee = {...} -> sửa: họ tên, số điện thoại, địa chỉ; email đăng nhập không đổi được.
 *                        Tick "Đặt lại mật khẩu" thì server tạo mật khẩu tạm mới và trả về một lần.
 * `onSaved(result, mode)` nhận { employee, temporaryPassword } từ server, mode = 'create' | 'edit'.
 */
export default function EmployeeFormModal({ employee = null, onClose, onSaved }) {
  const editing = Boolean(employee);
  const [form, setForm] = useState({
    fullName: employee?.fullName ?? '',
    email: employee?.email ?? '',
    phone: employee?.phone ?? '',
    address: employee?.address ?? '',
    password: '',
    resetPassword: false,
    role: 'EMPLOYEE',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Họ tên không được để trống';
    if (!editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Email không hợp lệ';
    if (form.phone.trim() && !/^[0-9+\-\s]{8,20}$/.test(form.phone.trim())) next.phone = 'Số điện thoại không hợp lệ';
    if (!editing && form.password && (form.password.length < 8 || form.password.length > 72)) next.password = 'Mật khẩu phải từ 8 đến 72 ký tự';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!validate()) return;

    setSaving(true);
    try {
      const common = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
      };
      const result = editing
        ? await updateEmployee(employee.id, { ...common, resetPassword: form.resetPassword })
        : await createEmployee({ ...common, email: form.email.trim(), password: form.password || null, role: form.role });
      onSaved(result, editing ? 'edit' : 'create');
    } catch (e) {
      const fieldErrors = e.response?.data?.errors;
      if (e.response?.status === 400 && fieldErrors) setErrors(fieldErrors);
      if (e.response?.status === 409) setErrors({ email: getErrorMessage(e) });
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={editing ? `Sửa nhân viên: ${employee.fullName}` : 'Thêm nhân viên'} onClose={onClose} closeDisabled={saving}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert variant="error">{error}</Alert>}
        {!editing && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-gray-700">Vai trò</legend>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'EMPLOYEE', icon: WashingMachine, title: 'Nhân viên giặt', desc: 'Nhận đơn, giặt, cân đồ, thu tiền tại tiệm' },
                { value: 'SHIPPER', icon: Bike, title: 'Shipper', desc: 'Tới lấy đồ, giao đồ, chụp ảnh, thu tiền' },
              ].map(({ value, icon: Icon, title, desc }) => (
                <label key={value} className={`flex cursor-pointer gap-2 rounded-xl border p-3 text-sm ${form.role === value ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input type="radio" name="employee-role" value={value} checked={form.role === value} onChange={() => setForm((f) => ({ ...f, role: value }))} className="mt-1" />
                  <span><span className="flex items-center gap-1 font-semibold text-gray-900"><Icon className="h-4 w-4 text-blue-600" /> {title}</span><span className="block text-xs text-gray-500">{desc}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Field label="Họ và tên" icon={User} value={form.fullName} onChange={set('fullName')} error={errors.fullName} placeholder="Nguyễn Văn A" />
        {editing ? (
          <div>
            <p className="text-sm font-medium text-gray-700">Email đăng nhập</p>
            <p className="mt-1 flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-600"><Mail className="h-4 w-4 text-gray-400" /> {employee.email}</p>
          </div>
        ) : (
          <Field label="Email đăng nhập" icon={Mail} type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="nhanvien@example.com" />
        )}
        <Field label={form.role === 'SHIPPER' && !editing ? 'Số điện thoại (nên có để khách gọi shipper)' : 'Số điện thoại (không bắt buộc)'} icon={Phone} type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
        <AddressAutocomplete label="Địa chỉ (không bắt buộc)" icon={MapPin} value={form.address} onChange={(v) => setForm((f) => ({ ...f, address: v }))} error={errors.address} />
        {editing ? (
          <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm">
            <input type="checkbox" checked={form.resetPassword} onChange={set('resetPassword')} className="mt-0.5 h-4 w-4 rounded border-gray-300" />
            <span>
              <span className="flex items-center gap-1.5 font-medium text-gray-900"><KeyRound className="h-4 w-4 text-amber-600" /> Đặt lại mật khẩu</span>
              <span className="block text-xs text-gray-500">Tạo mật khẩu tạm mới cho nhân viên (dùng khi nhân viên quên mật khẩu). Mật khẩu chỉ hiện một lần.</span>
            </span>
          </label>
        ) : (
          <Field label="Mật khẩu (không bắt buộc)" icon={Lock} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint="Để trống để hệ thống tự tạo mật khẩu ngẫu nhiên và hiển thị một lần." />
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100">Hủy</button>
          <div className="w-40"><SubmitButton loading={saving}>{editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}</SubmitButton></div>
        </div>
      </form>
    </Modal>
  );
}
