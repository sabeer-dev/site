const money = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0
});

export function formatPrice(value) {
  return money.format(value).replace(/\u00A0/g, ' ');
}

export function lowestPrice(product) {
  return Math.min(...product.sellers.map((seller) => seller.price));
}

export function formatDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${new Intl.DateTimeFormat('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC'
  }).format(date)} UTC`;
}
