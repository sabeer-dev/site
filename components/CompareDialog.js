'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icons';
import { formatPrice } from '../lib/format';

export default function CompareDialog({ product, onClose }) {
  const dialogRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const sellers = useMemo(
    () => (product ? [...product.sellers].sort((a, b) => a.price - b.price) : []),
    [product]
  );

  useEffect(() => {
    setSelectedIndex(null);
  }, [product]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (product && !dialog.open) dialog.showModal();
    if (!product && dialog.open) dialog.close();
  }, [product]);

  const lowest = sellers.length ? sellers[0].price : 0;
  const highest = sellers.length ? sellers[sellers.length - 1].price : 0;
  const selectedSeller = selectedIndex === null ? null : sellers[selectedIndex];

  const handleBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      className="modal"
      id="compare-modal"
      aria-labelledby="compare-title"
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdrop}
    >
      <div className="modal-shell">
        <div className="modal-head">
          <div>
            <span className="eyebrow"><Icon name="chart" /> Sample comparison</span>
            <h2 id="compare-title">{product ? product.name : 'Compare prices'}</h2>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close comparison">
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body" id="compare-body">
          {product ? (
            <>
              <div className="compare-summary">
                <span className="summary-pill">{product.categoryLabel}</span>
                <span className="summary-pill">{sellers.length} sample sellers</span>
                <span className="summary-pill yellow">Save up to {formatPrice(highest - lowest)}</span>
              </div>
              <p className="modal-note">
                All sellers, locations and prices here are sample food data for demonstration. No real purchase can be made.
              </p>
              <div className="seller-list">
                {sellers.map((seller, index) => (
                  <div className={`seller-row${index === 0 ? ' lowest' : ''}`} key={`${seller.shop}-${seller.location}`}>
                    <div>
                      <div className="seller-name">
                        <Icon name={index === 0 ? 'check-circle' : 'map-pin'} />
                        <span>{seller.shop}</span>
                      </div>
                      <div className="seller-meta">{seller.location} · {seller.note}</div>
                    </div>
                    <div className="seller-price">{formatPrice(seller.price)}</div>
                    <div className="seller-action">
                      {index === 0 ? <span className="lowest-badge">Lowest sample</span> : null}
                      <button
                        className="select-seller"
                        type="button"
                        onClick={() => setSelectedIndex(index)}
                      >
                        {selectedIndex === index ? 'Selected' : 'Choose'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="selected-note show" role="status" aria-live="polite">
                {selectedSeller
                  ? `Demo selection: ${selectedSeller.shop} in ${selectedSeller.location} at ${formatPrice(selectedSeller.price)}. No purchase will be made.`
                  : ''}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
