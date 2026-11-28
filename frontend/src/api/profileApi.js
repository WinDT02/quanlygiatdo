import axiosClient from './axiosClient';

/** Tài khoản của chính người dùng đang đăng nhập (mọi vai trò). */
export const fetchProfile = () => axiosClient.get('/profile');
/** Body: { fullName, phone, address }. Trả về user đã cập nhật (cùng cấu trúc với /auth/me). */
export const updateProfile = (body) => axiosClient.put('/profile', body);
/** Body: { currentPassword, newPassword, confirmPassword }. Trả về { message }. */
export const changePassword = (body) => axiosClient.put('/profile/password', body);
