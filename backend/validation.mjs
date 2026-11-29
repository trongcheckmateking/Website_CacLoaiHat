export class ShopError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function requireValue(condition, message, status = 400) {
  if (!condition) throw new ShopError(status, message);
}
export function textField(value, max, label) {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, 'Kiểm tra lại ' + label + '.');
  return value.trim();
}
export function integer(value, min, max) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, 'Giá, trọng lượng hoặc số lượng không hợp lệ.');
  return value;
}
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function jsonBody(request) {
  requireValue(request.headers.get('content-type')?.startsWith('application/json'), 'Yêu cầu JSON.', 415);
  const text = await request.text();
  requireValue(text.length <= 35000, 'Dữ liệu quá lớn.', 413);
  try { const data = JSON.parse(text); if (data && typeof data === 'object' && !Array.isArray(data)) return data; }
  catch {}
  throw new ShopError(400, 'Dữ liệu gửi lên không hợp lệ.');
}

