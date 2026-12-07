export const CART_STORAGE_KEY = 'hb:cart:v1';
export const CART_UPDATED_EVENT = 'hb:cart-updated';

export function readCart() {
  if (typeof window === 'undefined') return [];
  try {
    const stored = JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) || '[]');
    return Array.isArray(stored)
      ? stored.filter((item) => item && typeof item.id === 'string' && Number(item.qty) > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CART_UPDATED_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function addCartItem(item) {
  const items = readCart();
  const existing = items.find((entry) => entry.id === item.id);
  const next = existing
    ? items.map((entry) => entry.id === item.id ? { ...entry, qty: Number(entry.qty) + Number(item.qty || 1) } : entry)
    : [...items, { ...item, qty: Number(item.qty) || 1 }];
  return saveCart(next);
}

export function subscribeToCart(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CART_UPDATED_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(CART_UPDATED_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}
