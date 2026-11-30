'use client';

import { useMemo, useState } from 'react';
import { Icon } from './Icons';
import { formatPrice, lowestPrice } from '../lib/format';

export default function CompareSection({ products, onCompare }) {
  const [selectedId, setSelectedId] = useState(products[0]?.id || '');
  const product = useMemo(() => products.find((item) => item.id === selectedId) || products[0], [products, selectedId]);
  const sellers = useMemo(() => (product ? [...(product.sellers || [])].sort((a, b) => a.price - b.price) : []), [product]);
  const lowest = sellers.length ? sellers[0].price : 0;
  const spread = sellers.length > 1 ? sellers[sellers.length - 1].price - lowest : 0;

  return (
    <section className="section compare-section" id="compare-prices">
      <div className="container">
        <div className="section-heading heading-split">
          <div>
            <span className="section-tag"><Icon name="chart" /> Compare prices</span>
            <h2>See the price difference before you buy</h2>
            <p>Choose a food item to view its sample prices across sellers and locations. The lowest sample price is highlighted clearly.</p>
          </div>
          <div className="demo-note">
            <Icon name="info" />
            <span><strong>Demo data:</strong> these are sample prices, not live market offers.</span>
          </div>
        </div>
        {product ? (
          <div className="compare-board">
            <div className="compare-board-head">
              <label htmlFor="compare-product-select">Choose a food item</label>
              <div className="select-wrap">
                <Icon name="basket" />
                <select id="compare-product-select" value={product.id} onChange={(event) => setSelectedId(event.target.value)}>
                  {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <Icon name="chevron-down" className="chevron" />
              </div>
              <button className="btn btn-primary btn-sm" type="button" onClick={() => onCompare(product)}>Full comparison <Icon name="arrow-right" /></button>
            </div>
            <div className="compare-table-wrap">
              <table className="compare-table">
                <caption className="sr-only">Sample seller prices for {product.name}</caption>
                <thead><tr><th scope="col">Seller</th><th scope="col">Location</th><th scope="col">Note</th><th scope="col">Sample price</th></tr></thead>
                <tbody>
                  {sellers.map((seller, index) => (
                    <tr key={`${seller.shop}-${seller.location}-${index}`} className={index === 0 ? 'best-row' : undefined}>
                      <td><span className="seller-cell"><span className={`seller-avatar${index === 0 ? ' green' : ''}`}>{seller.shop?.slice(0, 1) || 'S'}</span><strong>{seller.shop}</strong></span></td>
                      <td>{seller.location}</td>
                      <td>{seller.note || 'Sample listing'}</td>
                      <td><strong>{formatPrice(seller.price)}</strong>{index === 0 ? <span className="best-price-tag">Lowest sample price</span> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="compare-board-foot">
              <span><Icon name="check-circle" /> Lowest sample price: <strong>{formatPrice(lowest)}</strong></span>
              {spread > 0 ? <span>Sample price spread: <strong>{formatPrice(spread)}</strong></span> : null}
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><Icon name="chart" /></div>
            <h3>No items to compare yet</h3>
            <p>Add products in the admin dashboard to build a comparison table.</p>
          </div>
        )}
      </div>
    </section>
  );
}