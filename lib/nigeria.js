export const NIGERIAN_STATES = [
  'Abia', 'Abuja (FCT)', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'Gombe', 'Imo', 'Jigawa', 'Kaduna',
  'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
  'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
];

export const SELLER_CATEGORY_OPTIONS = [
  'Rice', 'Beans', 'Garri', 'Yam', 'Maize', 'Palm Oil',
  'Groundnut Oil', 'Tomatoes', 'Onions', 'Pepper', 'Vegetables', 'Other Foodstuffs'
];

/**
 * Accepts a Nigerian mobile number in local (0803…) or international
 * (+234 803… / 234803…) form and returns a normalised +234 number, or ''.
 */
export function normalizeNigerianPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length === 13) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+234${digits.slice(1)}`;
  if (digits.length === 10) return `+234${digits}`;
  return '';
}

export function isValidNigerianPhone(value) {
  return /^\+234[789][01]\d{8}$/.test(normalizeNigerianPhone(value));
}
