'use client';

import { useState } from 'react';
import { addCartItem } from '../../lib/cart-store';
import { formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

function sellerKey(seller) {
  return String(seller.id || `${seller.shop}:${seller.location}`);
}

export default function ProductPurchaseOptions({ product, sellers, unit }) {
  const [selectedKey, setSelectedKey] = useState(sellers[0] ? sellerKey(sellers[0]) : '');
  const [status, setStatus] = useState('');
  const selectedSeller = sellers.find((seller) => sellerKey(seller) === selectedKey);

  const add = () => {
    if (!selectedSeller || Number(selectedSeller.price) <= 0) return;
    const sellerId = selectedSeller.id || null;
    const item = {
      id: `${product.id}:${sellerKey(selectedSeller)}`,
      product_id: product.id,
      seller_id: sellerId,
      name: product.name,
      description: product.description || '',
      category: product.categoryLabel || '',
      image: product.image,
      price: Number(selectedSeller.price),
      unit,
      shop: selectedSeller.shop,
      location: selectedSeller.location,
      qty: 1
    };
    if (!addCartItem(item)) {
      setStatus('Could not save this item in browser storage. Check your storage settings and try again.');
      return;
    }
    setStatus(`${product.name} added to your cart.`);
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
        <p className="hb-purchase-seller-note">
          Seller: <strong>{selectedSeller.shop}</strong> · {selectedSeller.location}
        </p>
      ) : null}
      <button className="btn btn-primary" type="button" onClick={add} disabled={!selectedSeller || Number(selectedSeller.price) <= 0}>
        <Icon name="cart" /> Add to Cart
      </button>
      {status ? <p className="hb-purchase-status" role="status">{status}</p> : null}
    </div>
  );
}
