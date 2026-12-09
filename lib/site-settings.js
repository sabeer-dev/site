import { supabase } from './supabase';
import { isSupabaseConfigured } from './supabase/config';

export const defaultSiteSettings = {
  contact_email: '',
  contact_phone: '',
  whatsapp_number: '',
  support_hours: '',
  business_address: '',
  instagram_url: '',
  facebook_url: '',
  x_url: ''
};

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Public, non-sensitive settings that administrators can edit in the admin
 * workspace. Missing tables or empty values fall back to an empty object so no
 * contact detail is ever invented in the UI.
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
        settings[row.key] = clean(row.value);
      }
      return settings;
    }, { ...defaultSiteSettings });
  } catch {
    return { ...defaultSiteSettings };
  }
}
