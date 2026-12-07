'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../Icons';
import { formatPrice } from '../../lib/format';
import { cartCount, cartSubtotal } from '../../lib/marketplace';

const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '').replace(/[^\d]/g, '');
const BUDGET_KEY = 'hb:shopping-budget:v1';

export default function CartDrawer({ open, onClose, items, onUpdateQty, onRemove, onClear, isSampleCatalog }) {
  const dialogRef = useRef(null);
  const [checkout, setCheckout] = useState(false);
  const [copied, setCopied] = useState(false);
  const [budget, setBudget] = useState('');
  const [budgetReady, setBudgetReady] = useState(false);

  const count = cartCount(items);
  const subtotal = cartSubtotal(items);
  const budgetValue = budget === '' ? null : Number(budget);
  const budgetDifference = budgetValue === null || !Number.isFinite(budgetValue) || budgetValue < 0
    ? null
    : budgetValue - subtotal;
  const orderText = useMemo(() => {
    const lines = items.map((item) => `${item.qty} × ${item.name} (${item.unit}) — ${formatPrice(item.price * item.qty)}`);
    return [
      'Hello, I am enquiring about these catalogue items:',
      '',
      ...lines,
      '',
      `Estimated total: ${formatPrice(subtotal)}`
    ].join('\n');
  }, [items, subtotal]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) setCheckout(false);
  }, [open]);

  useEffect(() => {
    try {
      const savedBudget = window.localStorage.getItem(BUDGET_KEY);
      if (savedBudget !== null) setBudget(savedBudget);
    } catch {
      setBudget('');
    }
    setBudgetReady(true);
  }, []);

  useEffect(() => {
    if (!budgetReady) return;
    try {
      window.localStorage.setItem(BUDGET_KEY, budget);
    } catch {
      // The calculator remains available for this visit if storage is disabled.
    }
  }, [budget, budgetReady]);

  const close = () => onClose();
  const handleBackdrop = (event) => {
    if (event.target === event.currentTarget) close();
  };
  const copyOrder = async () => {
    try {
      await navigator.clipboard.writeText(orderText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const whatsappHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(orderText)}`
    : null;

  return (
    <dialog className="hb-drawer" ref={dialogRef} onClose={close} onClick={handleBackdrop} aria-labelledby="hb-cart-title">
      <div className="hb-drawer-panel">
        <div className="hb-drawer-head">
          <div>
            <span className="hb-kicker"><Icon name="cart" /> My Shopping List</span>
            <h2 id="hb-cart-title">{count} item{count === 1 ? '' : 's'} on your list</h2>
          </div>
          <button className="hb-icon-btn" type="button" onClick={close} aria-label="Close cart"><Icon name="close" /></button>
        </div>

        {!checkout ? (
          <>
            <div className="hb-drawer-body">
              {items.length ? items.map((item) => (
                <article className="hb-cart-item" key={item.id}>
                  <span className="hb-cart-image">
                    <Image src={item.image} alt="" fill sizes="80px" />
                  </span>
                  <div className="hb-cart-info">
                    <h3>{item.name}</h3>
                    <p>{item.unit}{item.shop ? ` · ${item.shop}` : ''}</p>
                    <strong>{formatPrice(item.price * item.qty)}</strong>
                  </div>
                  <div className="hb-qty" aria-label={`Quantity for ${item.name}`}>
                    <button type="button" onClick={() => onUpdateQty(item.id, -1)} aria-label={`Decrease ${item.name} quantity`}><Icon name="minus" /></button>
                    <span>{item.qty}</span>
                    <button type="button" onClick={() => onUpdateQty(item.id, 1)} aria-label={`Increase ${item.name} quantity`}><Icon name="plus" /></button>
                  </div>
                  <button className="hb-remove-btn" type="button" onClick={() => onRemove(item.id)} aria-label={`Remove ${item.name}`}><Icon name="trash" /></button>
                </article>
              )) : (
                <div className="hb-cart-empty">
                  <span><Icon name="basket" /></span>
                  <h3>Your shopping list is empty</h3>
                  <p>Add foodstuffs from the marketplace to get started.</p>
                  <button className="hb-btn hb-btn-primary" type="button" onClick={close}>Continue shopping</button>
                </div>
              )}
              <div className="hb-budget-tool">
                <label htmlFor="hb-cart-budget">Shopping budget</label>
                <div className="hb-budget-input">
                  <span aria-hidden="true">₦</span>
                  <input
                    id="hb-cart-budget"
                    type="number"
                    min="0"
                    step="100"
                    inputMode="numeric"
                    placeholder="Set your spending limit"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                  />
                </div>
                {budgetDifference !== null && Number.isFinite(budgetDifference) ? (
                  <p className={budgetDifference >= 0 ? 'hb-budget-result' : 'hb-budget-result is-over'} aria-live="polite">
                    {items.length
                      ? budgetDifference >= 0
                        ? `${formatPrice(budgetDifference)} remaining`
                        : `${formatPrice(Math.abs(budgetDifference))} over budget`
                      : 'Add food items to compare against your budget.'}
                  </p>
                ) : null}
              </div>
            </div>

            {items.length ? (
              <div className="hb-drawer-foot">
                <div className="hb-subtotal"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
                <p className="hb-cart-note"><Icon name="info" /> {isSampleCatalog
                  ? 'Prices are illustrative and may not be current. Sample catalogues cannot be ordered.'
                  : 'Prices are rechecked when you place an order. Delivery fees are confirmed separately.'}</p>
                {!isSampleCatalog ? (
                  <Link className="hb-btn hb-btn-primary hb-btn-block" href="/checkout" onClick={close}>
                    Proceed to checkout <Icon name="arrow-right" />
                  </Link>
                ) : null}
                <button className="hb-btn hb-btn-outline hb-btn-block" type="button" onClick={() => setCheckout(true)}>
                  Review enquiry <Icon name="arrow-right" />
                </button>
                <button className="hb-text-btn" type="button" onClick={() => { onClear(); setCheckout(false); }}>Clear shopping list</button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="hb-checkout">
            <button className="hb-back-btn" type="button" onClick={() => setCheckout(false)}><Icon name="arrow-right" /> Back to shopping list</button>
            <h3>Review your enquiry</h3>
            <p>Copy this separate seller enquiry or send it on WhatsApp. Confirm availability and current prices with sellers; no payment is taken for this enquiry.</p>
            <textarea value={orderText} readOnly rows={Math.min(10, 4 + items.length * 2)} aria-label="Order summary" />
            <div className="hb-checkout-actions">
              <button className="hb-btn hb-btn-outline" type="button" onClick={copyOrder}>
                <Icon name={copied ? 'check' : 'basket'} /> {copied ? 'Copied' : 'Copy order'}
              </button>
              {whatsappHref ? (
                <a className="hb-btn hb-btn-primary" href={whatsappHref} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp <Icon name="arrow-right" />
                </a>
              ) : (
                <span className="hb-checkout-hint"><Icon name="info" /> Set NEXT_PUBLIC_WHATSAPP_NUMBER to enable WhatsApp sending.</span>
              )}
            </div>
            <p className="hb-cart-note"><Icon name="lock" /> No card details or personal data are collected here.</p>
          </div>
        )}
      </div>
    </dialog>
  );
}
