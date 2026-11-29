'use client';

import { useEffect, useRef } from 'react';
import { Icon } from './Icons';
import { infoContent } from '../data/catalog';

export default function InfoDialog({ type, onClose }) {
  const dialogRef = useRef(null);
  const content = type ? infoContent[type] : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (content && !dialog.open) dialog.showModal();
    if (!content && dialog.open) dialog.close();
  }, [content]);

  const handleBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      className="modal info-modal"
      id="info-modal"
      aria-labelledby="info-title"
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdrop}
    >
      <div className="modal-shell">
        <div className="modal-head">
          <div>
            <span className="eyebrow"><Icon name="info" /> Naija Food Prices</span>
            <h2 id="info-title">{content ? content.title : 'Information'}</h2>
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close information">
            <Icon name="close" />
          </button>
        </div>
        <div className="modal-body">
          {content ? (
            <div className="info-copy">
              {content.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
