import { lowestPrice } from './format';
import { locationToState, stateCityOptions } from '../data/catalog';

const categoryArt = {
  rice: '/assets/products/basmati-rice.jpg',
  beans: '/assets/products/brown-beans.jpg',
  garri: '/assets/products/garri.jpg',
  yam: '/assets/products/yam-10kg.jpg',
  maize: '/assets/products/maize.jpg',
  'palm-oil': '/assets/products/palm-oil.jpg',
  'groundnut-oil': '/assets/categories/groundnut-oil.jpg',
  tomatoes: '/assets/products/tomatoes-basket.jpg',
  onions: '/assets/categories/onions.jpg',
  pepper: '/assets/products/fresh-pepper.jpg',
  vegetables: '/assets/products/irish-potato.jpg',
  other: '/assets/products/indomie-carton.jpg'
};

/**
 * The twelve storefront categories requested for the marketplace. Each one maps
 * to real products already present in the catalogue; no prices are invented.
 */
export const shopCategories = [
  { id: 'rice', label: 'Rice', blurb: 'Local & premium grains', icon: 'rice', image: categoryArt.rice, match: { tags: ['rice'] } },
  { id: 'beans', label: 'Beans', blurb: 'Everyday protein staples', icon: 'beans', image: categoryArt.beans, match: { tags: ['beans', 'brown beans'] } },
  { id: 'garri', label: 'Garri', blurb: 'Cassava favourites', icon: 'rice', image: categoryArt.garri, match: { tags: ['garri', 'cassava'] } },
  { id: 'yam', label: 'Yam', blurb: 'Fresh tubers & roots', icon: 'yam', image: categoryArt.yam, match: { tags: ['yam', 'tuber', 'potato'] } },
  { id: 'maize', label: 'Maize', blurb: 'Quality grain supply', icon: 'maize', image: categoryArt.maize, match: { tags: ['maize', 'corn', 'grain'] } },
  { id: 'palm-oil', label: 'Palm Oil', blurb: 'Kitchen essentials', icon: 'oil', image: categoryArt['palm-oil'], match: { tags: ['palm oil', 'oil'] } },
  { id: 'groundnut-oil', label: 'Groundnut Oil', blurb: 'Pure cooking oil', icon: 'oil', image: categoryArt['groundnut-oil'], match: { tags: ['groundnut oil', 'groundnut'] } },
  { id: 'tomatoes', label: 'Tomatoes', blurb: 'Fresh & paste', icon: 'tomato', image: categoryArt.tomatoes, match: { tags: ['tomatoes', 'tomato'] } },
  { id: 'onions', label: 'Onions', blurb: 'Fresh from the market', icon: 'pepper', image: categoryArt.onions, match: { tags: ['onion', 'onions'] } },
  { id: 'pepper', label: 'Pepper', blurb: 'Fresh & dried chillies', icon: 'pepper', image: categoryArt.pepper, match: { tags: ['pepper', 'chilli', 'spice'] } },
  { id: 'vegetables', label: 'Vegetables', blurb: 'Fresh produce picks', icon: 'sprout', image: categoryArt.vegetables, match: { tags: ['vegetables', 'fresh produce', 'potato'] } },
  { id: 'other', label: 'Other Foodstuffs', blurb: 'Packaged foods & more', icon: 'basket', image: categoryArt.other, match: { categories: ['packaged', 'drinks', 'protein', 'spices'] } }
];

export function getUnit(name = '') {
  const parts = name.split(/\s+[–-]\s+/);
  return parts.length > 1 ? parts.pop().trim() : 'per listing';
}

export function sellersForLocation(product, { state = 'all', city = 'all' } = {}) {
  let sellers = [...(product.sellers || [])].filter((seller) => Number(seller.price) > 0);
  if (city !== 'all') {
    sellers = sellers.filter((seller) => seller.location === city);
  } else if (state !== 'all') {
    sellers = sellers.filter((seller) => locationToState[seller.location] === state);
  }
  return sellers.sort((a, b) => Number(a.price) - Number(b.price));
}

export function bestSeller(product, location) {
  const sellers = sellersForLocation(product, location);
  return sellers[0] || null;
}

export function productMatches(product, filter) {
  if (!filter) return true;
  const tags = (product.tags || []).map((tag) => tag.toLowerCase());
  const wantedTags = (filter.tags || []).map((tag) => tag.toLowerCase());
  const matchesTag = wantedTags.some((tag) => tags.some((item) => item.includes(tag) || tag.includes(item)));
  const matchesCategory = (filter.categories || []).includes(product.category);
  const matchesSingleCategory = filter.category && product.category === filter.category;
  if (filter.tags && !filter.categories) return matchesTag;
  if (filter.categories && !filter.tags) return matchesCategory;
  return Boolean(matchesTag || matchesCategory || matchesSingleCategory);
}

export function categoryCount(category, products) {
  return products.filter((product) => (
    productMatches(product, category.match)
    && (product.sellers || []).some((seller) => Number(seller.price) > 0)
  )).length;
}

export function categoriesWithListings(categories = [], products = []) {
  const listedCategories = new Set(
    products
      .filter((product) => (product.sellers || []).some((seller) => Number(seller.price) > 0))
      .map((product) => product.category)
  );
  return categories.filter((category) => listedCategories.has(category.id));
}

export function getListingLocationOptions(products = []) {
  const cities = [...new Set(
    products.flatMap((product) => (product.sellers || [])
      .filter((seller) => Number(seller.price) > 0)
      .map((seller) => String(seller.location || '').trim())
      .filter(Boolean))
  )].sort((a, b) => a.localeCompare(b));
  const availableCities = new Set(cities);
  const states = stateCityOptions
    .map((group) => ({
      ...group,
      cities: group.cities.filter((city) => availableCities.has(city))
    }))
    .filter((group) => group.cities.length > 0);

  return { states, cities };
}

export function citiesForListingState(options, state) {
  if (state === 'all') return options?.cities || [];
  return options?.states?.find((group) => group.state === state)?.cities || [];
}

/**
 * The current catalogue has no verified-price or verified-previous-price
 * fields, so it cannot safely support savings claims yet.
 */
export function getDatabaseOffers() {
  return [];
}

export function cartCount(items) {
  return items.reduce((total, item) => total + (Number(item.qty) || 0), 0);
}

export function cartSubtotal(items) {
  return items.reduce((total, item) => total + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);
}
