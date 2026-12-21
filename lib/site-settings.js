import { supabase } from './supabase';
import { isSupabaseConfigured } from './supabase/config';

export const defaultSiteSettings = {
  contact_email: (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim(),
  contact_phone: (process.env.NEXT_PUBLIC_CONTACT_PHONE || '').trim(),
  whatsapp_number: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').trim(),
  support_hours: (process.env.NEXT_PUBLIC_SUPPORT_HOURS || '').trim(),
  business_address: (process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || '').trim(),
  instagram_url: '',
  facebook_url: '',
  x_url: ''
};

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Public, non-sensitive settings that administrators can edit in the admin
 * workspace. Empty database values preserve explicit environment settings;
 * otherwise contact details remain blank rather than being invented.
 */
export async function fetchSiteSettings() {
  if (!isSupabaseConfigured || !supabase) return { ...defaultSiteSettings };

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('key, value');

    if (error || !Array.isArray(data)) return { ...defaultSiteSettings };

    return data.reduce((settings, row) => {
      if (row && row.key in defaultSiteSettings) {
        const value = clean(row.value);
        if (value) settings[row.key] = value;
      }
      return settings;
    }, { ...defaultSiteSettings });
  } catch {
    return { ...defaultSiteSettings };
  }
}
