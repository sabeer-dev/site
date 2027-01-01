'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { Icon } from './Icons';

const HIDDEN_PREFIXES = ['/admin', '/seller'];
const DISMISS_KEY = 'hb:announcements:dismissed:v1';
const LEVEL_ICON = { info: 'info', success: 'check-circle', warning: 'warning', urgent: 'warning' };

function readDismissed() {
  try {
    return JSON.parse(window.localStorage.getItem(DISMISS_KEY) || '[]');
  } catch {
    return [];
  }
}

export default function AnnouncementBanner() {
  const pathname = usePathname();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (HIDDEN_PREFIXES.some((prefix) => pathname?.startsWith(prefix))) {
      setItems([]);
      return undefined;
    }
    let active = true;
    (async () => {
      if (!supabase) return;
      // RLS already restricts this to active, within-window announcements.
      const { data } = await supabase
        .from('announcements')
        .select('id, title, body, level')
        .order('created_at', { ascending: false })
        .limit(3);
      if (!active || !Array.isArray(data)) return;
      const dismissed = readDismissed();
      setItems(data.filter((item) => !dismissed.includes(item.id)));
    })();
    return () => { active = false; };
  }, [supabase, pathname]);

  const dismiss = (id) => {
    const dismissed = readDismissed();
    if (!dismissed.includes(id)) {
      dismissed.push(id);
      try { window.localStorage.setItem(DISMISS_KEY, JSON.stringify(dismissed)); } catch { /* storage unavailable */ }
    }
    setItems((current) => current.filter((item) => item.id !== id));
  };

  if (!items.length) return null;

  return (
    <div className="hb-announce-stack" aria-live="polite">
      {items.map((item) => (
        <div key={item.id} className={`hb-announce-bar hb-announce-${item.level || 'info'}`} role="status">
          <span className="hb-announce-icon"><Icon name={LEVEL_ICON[item.level] || 'info'} /></span>
          <div className="hb-announce-text">
            <strong>{item.title}</strong>
            {item.body ? <span>{item.body}</span> : null}
          </div>
          <button type="button" className="hb-announce-close" aria-label="Dismiss announcement" onClick={() => dismiss(item.id)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
    </div>
  );
}
