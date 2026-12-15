/**
 * Nén ảnh chụp từ điện thoại trước khi gửi lên server: thu cạnh dài về tối đa `maxSize` px và lưu JPEG.
 * Ảnh gốc điện thoại 3-8 MB còn khoảng 100-300 KB, đủ rõ để làm bằng chứng bàn giao.
 * Trả về data URL "data:image/jpeg;base64,...".
 */
export function compressImage(file, maxSize = 1280, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn một tệp ảnh'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // ảnh PNG trong suốt -> nền trắng
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh, vui lòng chụp lại'));
    };
    img.src = url;
  });
}
