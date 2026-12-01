'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './Icons';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { isSupabaseConfigured } from '../lib/supabase/config';

const links = [
  { id: 'home', label: 'Home' },
  { id: 'browse-products', label: 'Browse Food' },
  { id: 'categories', label: 'Categories' },
  { id: 'compare-prices', label: 'Compare Prices' },
  { id: 'location', label: 'Markets' },
  { id: 'about-us', label: 'About Us' },
  { id: 'contact', label: 'Contact' }
];

export default function Header({ navOpen, setNavOpen, onNavigate }) {
  const router = useRouter();
  const [activeId, setActiveId] = useState('home');
  const [userEmail, setUserEmail] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [supabase] = useState(() => (isSupabaseConfigured ? createSupabaseBrowserClient() : null));

  useEffect(() => {
    if (!navOpen) return undefined;
    const handleDocumentClick = (event) => {
      if (!event.target.closest('.site-header')) setNavOpen(false);
    };
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, [navOpen, setNavOpen]);

  useEffect(() => {
    const sections = links
      .map((link) => document.getElementById(link.id))
      .filter(Boolean)
      .sort((a, b) => {
        const aTop = a.getBoundingClientRect().top + window.scrollY;
        const bTop = b.getBoundingClientRect().top + window.scrollY;
        return aTop - bTop;
      });
    if (!sections.length) return undefined;

    let frame = 0;
    const updateActive = () => {
      const marker = window.scrollY + 170;
      let current = sections[0];
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top + window.scrollY <= marker) current = section;
      });
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
      setActiveId(nearBottom ? sections[sections.length - 1].id : current.id);
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        updateActive();
        frame = 0;
      });
    };

    updateActive();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateActive);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateActive);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    let mounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (mounted) setUserEmail(data.user?.email || '');
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email || '');
    });

    return () => {
      mounted = false;
      subscription?.subscription?.unsubscribe();
    };
  }, [supabase]);

  const handleSignOut = async () => {
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    await supabase.auth.signOut();
    setAuthBusy(false);
    router.push('/');
    router.refresh();
  };

  const navigate = (event, id) => {
    setActiveId(id);
    onNavigate(event, id);
  };

  return (
    <header className="site-header">
      <div className="container nav-wrap">
        <a
          className="brand"
          href="#home"
          aria-label="Naija Food Prices home"
          onClick={(event) => navigate(event, 'home')}
        >
          <span className="brand-mark"><Icon name="logo" /></span>
          <span className="brand-name">Naija <span>Food Prices</span></span>
        </a>

        <nav className="nav-menu" id="primary-nav" aria-label="Primary navigation">
          {links.map((link) => (
            <a
              key={link.id}
              className={`nav-link${activeId === link.id ? ' active' : ''}`}
              href={`#${link.id}`}
              aria-current={activeId === link.id ? 'location' : undefined}
              onClick={(event) => navigate(event, link.id)}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          {userEmail ? (
            <>
              <span className="nav-user" title={userEmail}>{userEmail}</span>
              <button className="btn btn-sm btn-secondary nav-auth-btn" type="button" onClick={handleSignOut} disabled={authBusy}>
                {authBusy ? 'Signing out...' : 'Sign out'}
              </button>
            </>
          ) : (
            <>
              <a className="nav-auth-link" href="/login">Sign in</a>
              <a className="btn btn-sm btn-primary nav-auth-btn nav-register" href="/register">
                Register <Icon name="arrow-right" />
              </a>
            </>
          )}
          <button
            className="nav-toggle"
            type="button"
            aria-label={navOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={navOpen}
            aria-controls="primary-nav"
            onClick={() => setNavOpen(!navOpen)}
          >
            <Icon name="menu" className="icon-menu" />
            <Icon name="close" className="icon-close" />
          </button>
        </div>
      </div>
    </header>
  );
}
