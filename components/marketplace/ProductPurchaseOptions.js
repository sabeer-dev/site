'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { addCartItem } from '../../lib/cart-store';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';
import ReportButton from '../ReportButton';

function sellerKey(seller) {
  return String(seller.id || `${seller.shop}:${seller.location}`);
}

export default function ProductPurchaseOptions({ product, sellers, unit }) {
  const router = useRouter();
  const [selectedKey, setSelectedKey] = useState(sellers[0] ? sellerKey(sellers[0]) : '');
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState('');
  const selectedSeller = sellers.find((seller) => sellerKey(seller) === selectedKey);
  const quantity = Math.min(999, Math.max(1, Number(qty) || 1));
  const price = selectedSeller ? Number(selectedSeller.price) : 0;

  const updateQty = (value) => {
    const next = Math.floor(Number(value) || 1);
    setQty(Math.min(999, Math.max(1, next)));
  };

  const buildItem = () => {
    if (!selectedSeller || price <= 0) return null;
    const sellerId = selectedSeller.id || null;
    return {
      id: `${product.id}:${sellerKey(selectedSeller)}`,
      product_id: product.id,
      seller_id: sellerId,
      name: product.name,
      description: product.description || '',
      category: product.categoryLabel || '',
      image: product.image,
      price,
      unit,
      shop: selectedSeller.shop,
      location: selectedSeller.location,
      qty: quantity
    };
  };

  const add = () => {
    const item = buildItem();
    if (!item) return;
    if (!addCartItem(item)) {
      setStatus('Could not save this item in browser storage. Check your storage settings and try again.');
      return;
    }
    setStatus(`${quantity} × ${product.name} added to your cart.`);
  };

  const buyNow = () => {
    if (!selectedSeller || price <= 0) return;
    const sellerId = selectedSeller.id ? String(selectedSeller.id) : '';
    if (product.id && /^[1-9][0-9]{0,17}$/.test(sellerId)) {
      const params = new URLSearchParams({
        product: String(product.id),
        seller: sellerId,
        qty: String(quantity)
      });
      router.push(`/buy-now?${params.toString()}`);
      return;
    }
    // Legacy/sample listings without a seller account keep the cart checkout.
    const item = buildItem();
    if (!item) return;
    if (!addCartItem(item)) {
      setStatus('Could not save this item in browser storage. Check your storage settings and try again.');
      return;
    }
    router.push('/checkout');
  };

  return (
    <div className="hb-product-purchase">
      {sellers.length > 1 ? (
        <label className="hb-purchase-seller">
          Choose seller and location
          <select value={selectedKey} onChange={(event) => setSelectedKey(event.target.value)}>
            {sellers.map((seller) => (
              <option value={sellerKey(seller)} key={sellerKey(seller)}>
                {seller.shop} · {seller.location} — {formatPrice(seller.price)}
              </option>
            ))}
          </select>
        </label>
      ) : selectedSeller ? (
        <div className="hb-purchase-seller-note">
          <p>
            Seller: <strong>{selectedSeller.shop}</strong> · {selectedSeller.location}
          </p>
          {selectedSeller.phone || selectedSeller.whatsapp ? (
            <div className="hb-seller-contact-links">
              {selectedSeller.phone ? (
                <a className="hb-seller-contact-chip" href={`tel:${String(selectedSeller.phone).replace(/\s+/g, '')}`}>
                  <Icon name="phone" /> Call seller
                </a>
              ) : null}
              {selectedSeller.whatsapp ? (
                <a
                  className="hb-seller-contact-chip is-whatsapp"
                  href={`https://wa.me/${String(selectedSeller.whatsapp).replace(/\D/g, '').replace(/^0/, '234')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Icon name="chat" /> WhatsApp
                </a>
              ) : null}
            </div>
          ) : null}
          <ReportButton targetType="product" targetId={product.id} label="Report this listing" className="hb-report-btn is-quiet" />
        </div>
      ) : null}
      <div className="hb-product-qty-row">
        <label htmlFor="hb-product-detail-qty">Quantity</label>
        <div className="hb-qty-stepper">
          <button type="button" aria-label="Decrease quantity" onClick={() => updateQty(quantity - 1)} disabled={quantity <= 1}>−</button>
          <input
            id="hb-product-detail-qty"
            type="number"
            min="1"
            max="999"
            inputMode="numeric"
            value={quantity}
            onChange={(event) => updateQty(event.target.value)}
          />
          <button type="button" aria-label="Increase quantity" onClick={() => updateQty(quantity + 1)} disabled={quantity >= 999}>+</button>
        </div>
        {selectedSeller ? (
          <span className="hb-product-line-total">
            Total: <strong>{formatPrice(price * quantity)}</strong>
          </span>
        ) : null}
      </div>
      <div className="hb-product-purchase-actions">
        <button className="btn btn-primary" type="button" onClick={add} disabled={!selectedSeller || price <= 0}>
          <Icon name="cart" /> Add to Cart
        </button>
        <button className="hb-btn hb-buy-now-btn" type="button" onClick={buyNow} disabled={!selectedSeller || price <= 0}>
          Buy Now <Icon name="arrow-right" />
        </button>
      </div>
      {status ? <p className="hb-purchase-status" role="status">{status}</p> : null}
    </div>
  );
}
