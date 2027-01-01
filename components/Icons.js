export function Icon({ name, className = '' }) {
  const classes = className ? `icon ${className}` : 'icon';
  return (
    <svg className={classes} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}

export function IconSprite() {
  return (
    <svg className="svg-sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <symbol id="i-logo" viewBox="0 0 24 24" fill="none">
      <path d="M6.2 8.2h11.6l-.92 10.9a1.9 1.9 0 0 1-1.9 1.7H9.02a1.9 1.9 0 0 1-1.9-1.7L6.2 8.2Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"/>
      <path d="M9.2 8.2V6.7a2.8 2.8 0 0 1 5.6 0v1.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"/>
      <circle cx="12" cy="14.4" r="1.8" fill="#F97316" stroke="none"/>
    </symbol>
    <symbol id="i-search" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>
    </symbol>
    <symbol id="i-arrow-right" viewBox="0 0 24 24">
      <path d="M5 12h14M13 6l6 6-6 6"/>
    </symbol>
    <symbol id="i-chevron-down" viewBox="0 0 24 24">
      <path d="M6 9l6 6 6-6"/>
    </symbol>
    <symbol id="i-menu" viewBox="0 0 24 24">
      <path d="M4 7h16M4 12h16M4 17h16"/>
    </symbol>
    <symbol id="i-close" viewBox="0 0 24 24">
      <path d="M6 6l12 12M18 6L6 18"/>
    </symbol>
    <symbol id="i-check" viewBox="0 0 24 24">
      <path d="M5 12l4 4L19 6"/>
    </symbol>
    <symbol id="i-check-circle" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9"/><path d="M8 12l2.5 2.5L16 9"/>
    </symbol>
    <symbol id="i-shield" viewBox="0 0 24 24">
      <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>
    </symbol>
    <symbol id="i-grid" viewBox="0 0 24 24">
      <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
      <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
    </symbol>
    <symbol id="i-sparkles" viewBox="0 0 24 24">
      <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z"/>
      <path d="M19 15l.7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15z"/>
    </symbol>
    <symbol id="i-tag" viewBox="0 0 24 24">
      <path d="M20 12l-8 8-8-8V4h8l8 8z"/><circle cx="8" cy="8" r="1.2"/>
    </symbol>
    <symbol id="i-chart" viewBox="0 0 24 24">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>
    </symbol>
    <symbol id="i-map-pin" viewBox="0 0 24 24">
      <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>
    </symbol>
    <symbol id="i-clock" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
    </symbol>
    <symbol id="i-info" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>
    </symbol>
    <symbol id="i-star" viewBox="0 0 24 24">
      <path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/>
    </symbol>
    <symbol id="i-basket" viewBox="0 0 24 24">
      <path d="M4 10h16l-2 10H6L4 10zM8 10l2-5M16 10l-2-5M9 14v3M15 14v3"/>
    </symbol>
    <symbol id="i-building" viewBox="0 0 24 24">
      <path d="M3 21V8l7-4v17M10 21V12l11-6v15M3 21h18M6 10h1M6 14h1M14 13h3M14 17h3"/>
    </symbol>
    <symbol id="i-house" viewBox="0 0 24 24">
      <path d="M3 11l9-7 9 7M5 10v11h14V10M10 21v-6h4v6"/>
    </symbol>
    <symbol id="i-sprout" viewBox="0 0 24 24">
      <path d="M12 21V11M12 13c-4 0-7-2-7-7 4 0 7 2 7 7zM12 11c0-4 3-6 7-6 0 4-3 6-7 6z"/>
    </symbol>
    <symbol id="i-tv" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>
    </symbol>
    <symbol id="i-phone" viewBox="0 0 24 24">
      <rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>
    </symbol>
    <symbol id="i-shirt" viewBox="0 0 24 24">
      <path d="M8 3L3 6l2 4 2-1v11h10V9l2 1 2-4-5-3-2 2h-4L8 3z"/>
    </symbol>
    <symbol id="i-sneaker" viewBox="0 0 24 24">
      <path d="M3 17c0-3 2-4.5 4-6.5L10 7h4l2 4 5 2c1 .4 1.5 1.5 1.5 3H3zM3 19h18M7 12l2 2M10 10l2 2"/>
    </symbol>
    <symbol id="i-wallet" viewBox="0 0 24 24">
      <rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 9h18M16 13h3v3h-3a1.5 1.5 0 0 1 0-3z"/>
    </symbol>
    <symbol id="i-fabric" viewBox="0 0 24 24">
      <path d="M4 4h16v16H4zM4 9h16M4 14h16M9 4v5M15 9v5M9 14v6"/>
    </symbol>
    <symbol id="i-rice" viewBox="0 0 24 24">
      <path d="M7 4h10l1 16H6L7 4zM9 8h6M8 12h.01M12 12h.01M16 12h.01M9 16h.01M14 16h.01"/>
    </symbol>
    <symbol id="i-oil" viewBox="0 0 24 24">
      <path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3V3zM9 6h6M8 13h8"/>
    </symbol>
    <symbol id="i-noodles" viewBox="0 0 24 24">
      <rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8c2-2 3 2 5 0s3 2 4 0M8 13c2-2 3 2 5 0s3 2 4 0M8 18h8"/>
    </symbol>
    <symbol id="i-tomato" viewBox="0 0 24 24">
      <path d="M12 8c-5 0-8 3-8 7s3 6 8 6 8-2 8-6-3-7-8-7zM12 8V5M12 6L8 3M12 6l4-3"/>
    </symbol>
    <symbol id="i-yam" viewBox="0 0 24 24">
      <path d="M8 4c5 0 8 4 7 9-.7 3.5-3 7-6 7-3.5 0-5-3-4-7 .7-3 2-6 3-9zM15 7c3 1 5 4 5 7s-2 5-5 5"/>
    </symbol>
    <symbol id="i-speaker" viewBox="0 0 24 24">
      <rect x="5" y="3" width="14" height="18" rx="3"/><circle cx="12" cy="14" r="3.2"/><circle cx="12" cy="7" r="1"/>
    </symbol>
    <symbol id="i-generator" viewBox="0 0 24 24">
      <rect x="3" y="8" width="18" height="11" rx="2"/><path d="M7 8V5h7v3M8 13h.01M16 13h.01M8 13a1 1 0 1 0 .01 0M16 13a1 1 0 1 0 .01 0M3 16h18"/>
    </symbol>
    <symbol id="i-mouse" viewBox="0 0 24 24">
      <rect x="7" y="2" width="10" height="20" rx="5"/><path d="M12 2v7M7 12h10"/>
    </symbol>
    <symbol id="i-earbuds" viewBox="0 0 24 24">
      <path d="M8 4a3 3 0 0 0-3 3v3a3 3 0 0 0 5 2l1-1M16 4a3 3 0 0 1 3 3v3a3 3 0 0 1-5 2l-1-1M8 13v4a3 3 0 0 0 3 3h1M16 13v4a3 3 0 0 1-3 3h-1"/>
    </symbol>
    <symbol id="i-cement" viewBox="0 0 24 24">
      <path d="M7 4h10l2 16H5L7 4zM9 9h6M8 14h8M7 19h10"/>
    </symbol>
    <symbol id="i-roof" viewBox="0 0 24 24">
      <path d="M2 14l10-9 10 9M6 14v7M12 5v16M18 14v7M4 21h16"/>
    </symbol>
    <symbol id="i-paint" viewBox="0 0 24 24">
      <path d="M5 10h14l-1 10H6L5 10zM8 10V7a4 4 0 0 1 8 0v3M5 14h14"/>
    </symbol>
    <symbol id="i-pot" viewBox="0 0 24 24">
      <path d="M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-6zM4 10h16M4 13H2M20 13h2M9 6h6"/>
    </symbol>
    <symbol id="i-fan" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 2-6 5-5-1 3-3 5-5 5zM14 13c4 0 6 2 5 5-3-1-5-3-5-5zM10 14c0 4-2 6-5 5 1-3 3-5 5-5zM10 10c-3-2-4-5-2-6 2 1 3 3 2 6z"/>
    </symbol>
    <symbol id="i-detergent" viewBox="0 0 24 24">
      <path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3V3zM9 6h6M8 14h8M10 17h4"/>
    </symbol>
    <symbol id="i-cooker" viewBox="0 0 24 24">
      <rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/><path d="M6 17h2M11 17h2M16 17h2M8 4v2M16 4v2"/>
    </symbol>
    <symbol id="i-maize" viewBox="0 0 24 24">
      <path d="M12 3c4 3 4 15 0 18-4-3-4-15 0-18zM12 6v12M8 9h8M8 13h8M9 17h6M12 21V9M7 7L4 5M17 7l3-2"/>
    </symbol>
    <symbol id="i-fertilizer" viewBox="0 0 24 24">
      <path d="M7 4h10l1 16H6L7 4zM9 8h6M8 12h8M9 16h6M12 8v8"/>
    </symbol>
    <symbol id="i-instagram" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/>
    </symbol>
    <symbol id="i-facebook" viewBox="0 0 24 24">
      <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8.5a1 1 0 0 1 1-1z"/>
    </symbol>
    <symbol id="i-linkedin" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7h.01M12 17v-4a2 2 0 0 1 4 0v4"/>
    </symbol>
    <symbol id="i-x" viewBox="0 0 24 24">
      <path d="M4 4l16 16M20 4L4 20M4 4h4l12 16h-4z"/>
    </symbol>
    <symbol id="i-fish" viewBox="0 0 24 24">
      <path d="M5 12c3-4 7-6 11-4 2 1 3 2.5 5 4-2 1.5-3 3-5 4-4 2-8 0-11-4zM5 12L3 9v6l2-3z"/>
      <circle cx="16" cy="11" r=".8" fill="currentColor" stroke="none"/>
    </symbol>
    <symbol id="i-beans" viewBox="0 0 24 24">
      <path d="M9 4c4 0 7 3 7 7 0 5-3 9-7 9-3 0-5-3-5-7 0-5 2-9 5-9z"/>
      <path d="M10 7c2 2 2 7 0 11M7 11h4"/>
    </symbol>
    <symbol id="i-bread" viewBox="0 0 24 24">
      <path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v9H4v-9zM4 13h16M8 6v4M12 6v4M16 6v4"/>
    </symbol>
    <symbol id="i-milk" viewBox="0 0 24 24">
      <path d="M8 3h8l2 4v13H6V7l2-4zM8 3l2 4h4l2-4M6 12h12"/>
    </symbol>
    <symbol id="i-meat" viewBox="0 0 24 24">
      <path d="M8 4c5-2 11 1 11 7 0 4-3 8-8 8-4 0-7-2-7-6 0-3 1-6 4-9z"/>
      <circle cx="15" cy="9" r="2"/>
    </symbol>
    <symbol id="i-egg" viewBox="0 0 24 24">
      <path d="M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0C5 9 8 3 12 3z"/>
    </symbol>
    <symbol id="i-banana" viewBox="0 0 24 24">
      <path d="M4 6c2 9 7 14 16 14-2 2-6 3-10 1C5 19 3 13 4 6zM4 6c0-2 2-3 4-2"/>
    </symbol>
    <symbol id="i-pepper" viewBox="0 0 24 24">
      <path d="M9 8c-1-3 1-5 3-5s4 2 3 5M9 8c3-1 6 1 6 4s-2 7-5 8c-1-3-4-6-4-9s1-3 3-3zM15 12c2 0 3-1 4-2"/>
    </symbol>
    <symbol id="i-spice" viewBox="0 0 24 24">
      <path d="M8 4h8v3H8zM7 7h10v13H7zM7 12h10M10 16h4"/>
    </symbol>
    <symbol id="i-drink" viewBox="0 0 24 24">
      <path d="M9 3h6v4l2 4v10H7V11l2-4V3zM9 7h6M8 14h8"/>
    </symbol>
    <symbol id="i-heart" viewBox="0 0 24 24">
      <path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 3.5C20 15.3 12 20 12 20z"/>
    </symbol>
    <symbol id="i-heart-filled" viewBox="0 0 24 24">
      <path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 3.5C20 15.3 12 20 12 20z" fill="currentColor"/>
    </symbol>
    <symbol id="i-cart" viewBox="0 0 24 24">
      <path d="M3 4h2l2.2 10.4a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"/>
      <circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/>
    </symbol>
    <symbol id="i-user" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>
    </symbol>
    <symbol id="i-truck" viewBox="0 0 24 24">
      <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z"/>
      <circle cx="7" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>
    </symbol>
    <symbol id="i-headset" viewBox="0 0 24 24">
      <path d="M4 13v-2a8 8 0 0 1 16 0v2"/>
      <rect x="3" y="12" width="4" height="6" rx="2"/><rect x="17" y="12" width="4" height="6" rx="2"/>
      <path d="M19 18a4 4 0 0 1-4 3h-2"/>
    </symbol>
    <symbol id="i-percent" viewBox="0 0 24 24">
      <path d="M19 5L5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>
    </symbol>
    <symbol id="i-leaf" viewBox="0 0 24 24">
      <path d="M20 4C9 4 4 9 4 15a5 5 0 0 0 5 5c6 0 11-5 11-16z"/><path d="M4 20c3-5 7-8 12-10"/>
    </symbol>
    <symbol id="i-plus" viewBox="0 0 24 24">
      <path d="M12 5v14M5 12h14"/>
    </symbol>
    <symbol id="i-minus" viewBox="0 0 24 24">
      <path d="M5 12h14"/>
    </symbol>
    <symbol id="i-trash" viewBox="0 0 24 24">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>
    </symbol>
    <symbol id="i-quote" viewBox="0 0 24 24">
      <path d="M9 7H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v3H4M19 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2v3h-4" fill="currentColor" stroke="none"/>
    </symbol>
    <symbol id="i-lock" viewBox="0 0 24 24">
      <rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
    </symbol>
    <symbol id="i-bell" viewBox="0 0 24 24">
      <path d="M18 9a6 6 0 0 0-12 0c0 6-2 7-2 7h16s-2-1-2-7M10 20a2 2 0 0 0 4 0"/>
    </symbol>
    <symbol id="i-eye" viewBox="0 0 24 24">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>
    </symbol>
    <symbol id="i-eye-off" viewBox="0 0 24 24">
      <path d="M3 3l18 18M10.6 6.2A11 11 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.1 3.9M6.2 6.7C3.5 8.6 2 12 2 12s4 7 10 7a10 10 0 0 0 4.3-.9"/>
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>
    </symbol>
    <symbol id="i-upload" viewBox="0 0 24 24">
      <path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>
    </symbol>
    <symbol id="i-package" viewBox="0 0 24 24">
      <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>
    </symbol>
    <symbol id="i-settings" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-2.8-2.8.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 2.8-2.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 2.8 2.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1v4h-.1a1.7 1.7 0 0 0-1.6 1z"/>
    </symbol>
    <symbol id="i-mail" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>
    </symbol>
    <symbol id="i-calendar" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>
    </symbol>
    <symbol id="i-refresh" viewBox="0 0 24 24">
      <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>
    </symbol>
    <symbol id="i-logout" viewBox="0 0 24 24">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11"/>
    </symbol>
    <symbol id="i-help" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-.8.6-1.5 1.2-1.5 2.5M12 17h.01"/>
    </symbol>
    <symbol id="i-warning" viewBox="0 0 24 24">
      <path d="M12 3l10 18H2L12 3zM12 9v5M12 17h.01"/>
    </symbol>
    <symbol id="i-external" viewBox="0 0 24 24">
      <path d="M14 3h7v7M21 3l-9 9M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>
    </symbol>
    <symbol id="i-chat" viewBox="0 0 24 24">
      <path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.1a8.4 8.4 0 0 1-.9-4A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/>
    </symbol>
    <symbol id="i-card" viewBox="0 0 24 24">
      <rect x="2" y="5" width="20" height="14" rx="2"/>
      <path d="M2 10h20M6 15h5"/>
    </symbol>
    <symbol id="i-link" viewBox="0 0 24 24">
      <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.43"/>
      <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07l1.33-1.33"/>
    </symbol>
    <symbol id="i-copy" viewBox="0 0 24 24">
      <rect x="9" y="9" width="12" height="12" rx="2"/>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </symbol>
    <symbol id="i-share" viewBox="0 0 24 24">
      <circle cx="18" cy="5" r="3"/>
      <circle cx="6" cy="12" r="3"/>
      <circle cx="18" cy="19" r="3"/>
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>
    </symbol>
  </svg>
  );
}
