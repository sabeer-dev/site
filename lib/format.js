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
