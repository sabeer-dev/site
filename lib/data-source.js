import { supabase } from './supabase';
import { isSupabaseConfigured } from './supabase/config';
import {
  categories as fallbackCategories,
  products as fallbackProducts,
  testimonials as fallbackTestimonials
} from '../data/catalog';

export const fallbackCatalog = {
  categories: fallbackCategories,
  products: fallbackProducts,
  testimonials: fallbackTestimonials,
  source: 'sample'
};

function mapCategory(row) {
  return {
    id: row.id,
    label: row.label,
    desc: row.description || '',
    icon: row.icon || 'rice'
  };
}

function mapTestimonial(row) {
  return {
    initials: row.initials || '',
    name: row.name || '',
    location: row.location || '',
    quote: row.quote || ''
  };
}

/**
 * Loads the catalogue from Supabase when environment variables are present.
 * Falls back to the bundled sample data so the site always renders — locally,
 * in preview deployments, and before the Supabase tables are seeded.
 */
export async function fetchCatalog() {
  if (!isSupabaseConfigured || !supabase) return fallbackCatalog;

  try {
    const [categoryResult, productResult, sellerResult, testimonialResult] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('products').select('*').order('sort_order', { ascending: true }),
      supabase.from('sellers').select('*').order('sort_order', { ascending: true }),
      supabase.from('testimonials').select('*').order('sort_order', { ascending: true })
    ]);

    const failed = [categoryResult, productResult, sellerResult, testimonialResult].find(
      (result) => result.error
    );
    if (failed) throw failed.error;

    const categories = (categoryResult.data || []).map(mapCategory);
    if (!categories.length || !productResult.data?.length) return fallbackCatalog;

    const categoryLabels = new Map(categories.map((category) => [category.id, category.label]));

    const sellersByProduct = new Map();
    for (const row of sellerResult.data || []) {
      if (row.is_active === false) continue;
      const sellers = sellersByProduct.get(row.product_id) || [];
      sellers.push({
        id: String(row.id),
        shop: row.shop || '',
        location: row.location || '',
        note: row.note || '',
        price: Number(row.price) || 0,
        price_updated_at: row.price_updated_at || null,
        phone: row.contact_phone || '',
        whatsapp: row.whatsapp || '',
        logo: row.logo_url || ''
      });
      sellersByProduct.set(row.product_id, sellers);
    }

    const products = productResult.data
      .map((row) => ({
        id: row.id,
        name: row.name || '',
        description: row.description || '',
        category: row.category_id || '',
        categoryLabel: categoryLabels.get(row.category_id) || '',
        visual: row.visual || 'rice',
        shop: row.shop || '',
        location: row.location || '',
        was: Number(row.was) || 0,
        image: row.image || '',
        tags: Array.isArray(row.tags) ? row.tags : [],
        sellers: sellersByProduct.get(row.id) || []
      }))
      .filter((product) => product.sellers.length > 0);

    if (!products.length) return fallbackCatalog;

    const testimonials = (testimonialResult.data || []).map(mapTestimonial);

    return {
      categories,
      products,
      testimonials: testimonials.length ? testimonials : fallbackTestimonials,
      source: 'supabase'
    };
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[Harvest Basket] Supabase fetch failed; using bundled sample data.', error);
    }
    return fallbackCatalog;
  }
}
