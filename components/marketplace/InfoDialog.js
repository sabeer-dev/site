'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '../Icons';

const content = {
  privacy: {
    title: 'Privacy Policy',
    paragraphs: [
      'Harvest Basket is a marketplace demo. We do not ask for personal details to browse foodstuffs.',
      'Your basket is stored only in your own browser using local storage. Clearing browser data removes it.',
      'Listings, sellers and prices shown here come from the connected sample catalogue and are for demonstration only.',
      'Product photography is sourced from Wikimedia Commons and does not represent real sellers or live offers.'
    ]
  },
  terms: {
    title: 'Terms and Conditions',
    paragraphs: [
      'Harvest Basket is presented as a demonstration marketplace. Catalogue information is illustrative sample data and should not be treated as a live offer to sell.',
      'No payments or order fulfilment are processed through this site. Any order request you copy or send is handled outside the site.',
      'Prices, seller details and availability may not reflect real shops or current market prices.'
    ]
  }
};

export default function InfoDialog({ type, onClose, isSampleCatalog }) {
  const dialogRef = useRef(null);
  const details = type ? content[type] : null;
  const paragraphs = details && isSampleCatalog
    ? details.paragraphs
    : type === 'privacy'
      ? [
          'Harvest Basket stores your cart in this browser. When you place an order request, your name, phone, email, delivery address and selected items are stored securely with the order.',
          'Order details are available through the private confirmation link returned after submission. Do not share that link with anyone you do not trust.',
          'Product photography is illustrative and may not depict the exact seller listing.'
        ]
      : type === 'terms'
        ? [
            'Orders submitted through Harvest Basket are pending requests. Sellers must confirm availability and the current listing price before fulfilment.',
            'Delivery fees are confirmed separately and no payment is collected through this site.',
            'Order totals are calculated from the seller listings at submission time. If a listing price has changed, you will be asked to review the updated price before placing the order.'
          ]
        : [];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (details && !dialog.open) dialog.showModal();
    if (!details && dialog.open) dialog.close();
  }, [details]);

  const handleBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog className="hb-drawer hb-info-dialog" ref={dialogRef} onClose={onClose} onClick={handleBackdrop} aria-labelledby="hb-info-title">
      <div className="hb-drawer-panel hb-info-panel">
        <div className="hb-drawer-head">
          <div>
            <span className="hb-kicker"><Icon name="info" /> Harvest Basket</span>
            <h2 id="hb-info-title">{details ? details.title : 'Information'}</h2>
          </div>
          <button className="hb-icon-btn" type="button" onClick={onClose} aria-label="Close information"><Icon name="close" /></button>
        </div>
        <div className="hb-info-body">
          {details ? paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>) : null}
        </div>
      </div>
    </dialog>
  );
}
