'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '../Icons';
import { formatDateTime, formatPrice } from '../../lib/format';
import { bestSeller, getUnit } from '../../lib/marketplace';
import { citiesForListingState } from '../../lib/marketplace';

function ProductCard({ product, onAddToCart, isFavorite, onToggleFavorite, isPriceAlert, onTogglePriceAlert, isSampleCatalog }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const [qty, setQty] = useState(1);
  const seller = product.selectedSeller || bestSeller(product);
  const price = seller ? Number(seller.price) : 0;
  const priceTimestamp = formatDateTime(seller?.price_updated_at);
  const unit = getUnit(product.name);
  const offerCount = product.sellerCount ?? product.sellers?.length ?? 0;

  useEffect(() => {
    if (!added) return undefined;
    const timer = window.setTimeout(() => setAdded(false), 1600);
    return () => window.clearTimeout(timer);
  }, [added]);

  const quantity = Math.min(999, Math.max(1, Number(qty) || 1));

  const cartItem = () => ({
    id: `${product.id}:${seller.id || `${seller.shop}:${seller.location}`}`,
    product_id: product.id,
    seller_id: seller.id || null,
    name: product.name,
    image: product.image,
    price,
    unit,
    shop: seller?.shop || product.shop || '',
    location: seller?.location || product.location || '',
    qty: quantity
  });

  const add = () => {
    if (!seller || !price) return;
    onAddToCart(cartItem());
    setAdded(true);
  };

  const buyNow = () => {
    if (!seller || !price) return;
    const sellerId = seller.id ? String(seller.id) : '';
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
    onAddToCart(cartItem(), { openDrawer: false });
    router.push('/checkout');
  };

  const updateQty = (value) => {
    const next = Math.floor(Number(value) || 1);
    setQty(Math.min(999, Math.max(1, next)));
  };

  return (
    <article className="hb-product-card" data-reveal>
      <div className="hb-product-media">
        <Link href={`/product/${encodeURIComponent(product.id)}`} aria-label={`View details for ${product.name}`}>
          <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 25vw" />
        </Link>
        <button
          className={`hb-favorite-btn${isFavorite ? ' is-favorite' : ''}`}
          type="button"
          aria-label={isFavorite ? `Remove ${product.name} from saved items` : `Save ${product.name}`}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(product.id)}
        >
          <Icon name={isFavorite ? 'heart-filled' : 'heart'} />
        </button>
        <button
          className={`hb-alert-btn${isPriceAlert ? ' is-active' : ''}`}
          type="button"
          aria-label={isPriceAlert ? `Turn off price alert for ${product.name}` : `Set a price alert for ${product.name}`}
          aria-pressed={isPriceAlert}
          onClick={() => onTogglePriceAlert(product.id)}
        >
          <Icon name="clock" />
        </button>
        <span className="hb-product-badge">{isSampleCatalog ? 'Sample price' : 'Listed price'}</span>
        <span className="hb-product-unit">{unit}</span>
      </div>
      <div className="hb-product-body">
        <div className="hb-product-topline">
          <span>{product.categoryLabel || 'Foodstuff'}</span>
          <span><Icon name="map-pin" /> {seller?.location || product.location || 'Nigeria'}</span>
        </div>
        <h3>
          <Link href={`/product/${encodeURIComponent(product.id)}`}>{product.name}</Link>
        </h3>
        <div className="hb-product-price">
          <strong>{formatPrice(price)}</strong>
        </div>
        <p className="hb-product-price-note">
          {isSampleCatalog
            ? `Lowest listed${product.selectedSeller ? ` in ${product.selectedSeller.location}` : ''} · illustrative, not live`
            : `Current catalogue listing${product.selectedSeller ? ` in ${product.selectedSeller.location}` : ''}`}
          {priceTimestamp ? ` · updated ${priceTimestamp}` : ''}
        </p>
        <p className="hb-product-seller">
          <Icon name="building" />
          <span>{seller?.shop || product.shop || 'Market seller'}{offerCount > 1 ? ` · ${offerCount} offers` : ''}</span>
        </p>
        <div className="hb-product-qty-row">
          <label htmlFor={`qty-${product.id}`}>Quantity</label>
          <div className="hb-qty-stepper">
            <button type="button" aria-label={`Decrease quantity for ${product.name}`} onClick={() => updateQty(quantity - 1)} disabled={quantity <= 1}>−</button>
            <input
              id={`qty-${product.id}`}
              type="number"
              min="1"
              max="999"
              inputMode="numeric"
              value={quantity}
              onChange={(event) => updateQty(event.target.value)}
              aria-label={`Quantity for ${product.name}`}
            />
            <button type="button" aria-label={`Increase quantity for ${product.name}`} onClick={() => updateQty(quantity + 1)} disabled={quantity >= 999}>+</button>
          </div>
          {quantity > 1 ? <span className="hb-product-line-total">Total: <strong>{formatPrice(price * quantity)}</strong></span> : null}
        </div>
        <div className="hb-product-actions">
          <button className={`hb-btn hb-btn-primary hb-add-btn${added ? ' is-added' : ''}`} type="button" onClick={add} disabled={!seller || !price}>
            {added ? <><Icon name="check" /> Added</> : <><Icon name="cart" /> Add to Cart</>}
          </button>
          <button className="hb-btn hb-buy-now-btn" type="button" onClick={buyNow} disabled={!seller || !price}>
            Buy Now
          </button>
          <Link className="hb-btn hb-btn-outline hb-details-btn" href={`/product/${encodeURIComponent(product.id)}`}>
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function Products({
  matches,
  allCount,
  query,
  setQuery,
  categories,
  locationOptions,
  categoryId,
  activeFilter,
  onCategory,
  stateValue,
  onState,
  location,
  onLocation,
  sort,
  onSort,
  onClear,
  onAddToCart,
  favorites,
  onToggleFavorite,
  priceAlerts,
  onTogglePriceAlert,
  alertMessage,
  savedOnly,
  onSavedOnly,
  isSampleCatalog
}) {
  const cityOptions = citiesForListingState(locationOptions, stateValue);
  const hasFilters = Boolean(query.trim()) || Boolean(activeFilter) || stateValue !== 'all' || location !== 'all' || sort !== 'popular' || savedOnly;

  return (
    <section className="hb-section hb-products" id="browse-products">
      <span id="compare-prices" className="hb-anchor" aria-hidden="true" />
      <div className="hb-container">
        <div className="hb-section-head" data-reveal>
          <div>
            <span className="hb-kicker"><Icon name="basket" /> Food marketplace</span>
            <h2>Browse available products</h2>
            <p>Compare seller prices, sizes and locations before you order.</p>
          </div>
          <span className="hb-result-pill" aria-live="polite">
            {matches.length} of {allCount} items
          </span>
        </div>

        <div className="hb-filter-panel" data-reveal>
          {alertMessage ? <p className="hb-alert-status" role="status">{alertMessage}</p> : null}
          <div className="hb-filter-chips" role="group" aria-label="Filter by category">
            <button className={`hb-chip${!categoryId && !activeFilter ? ' is-active' : ''}`} type="button" onClick={() => onCategory(null)}>
              All items
            </button>
            {categories.map((category) => (
              <button
                className={`hb-chip${categoryId === category.id ? ' is-active' : ''}`}
                type="button"
                key={category.id}
                onClick={() => onCategory({ id: category.id, label: category.label, match: { category: category.id } })}
              >
                {category.label}
              </button>
            ))}
            <button
              className={`hb-chip hb-saved-filter${savedOnly ? ' is-active' : ''}`}
              type="button"
              aria-pressed={savedOnly}
              onClick={() => onSavedOnly(!savedOnly)}
            >
              <Icon name="heart" /> Saved ({favorites.length})
            </button>
          </div>

          <div className="hb-filter-row">
            <label className="hb-select-field">
              <span className="hb-sr-only">Filter by state</span>
              <select value={stateValue} onChange={(event) => onState(event.target.value)}>
                <option value="all">All states</option>
                {locationOptions.states.map((group) => <option key={group.state} value={group.state}>{group.state}</option>)}
              </select>
              <Icon name="chevron-down" />
            </label>
            <label className="hb-select-field">
              <span className="hb-sr-only">Filter by city</span>
              <select value={location} onChange={(event) => onLocation(event.target.value)}>
                <option value="all">All cities</option>
                {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
              <Icon name="chevron-down" />
            </label>
            <label className="hb-select-field">
              <span className="hb-sr-only">Sort products</span>
              <select value={sort} onChange={(event) => onSort(event.target.value)}>
                <option value="popular">Catalogue order</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
              <Icon name="chevron-down" />
            </label>
            {hasFilters ? (
              <button className="hb-clear-btn" type="button" onClick={onClear}><Icon name="close" /> Clear</button>
            ) : null}
          </div>

          {query.trim() ? (
            <div className="hb-active-filter">
              <Icon name="search" /> Searching <strong>{query.trim()}</strong>
              <button type="button" onClick={() => setQuery('')} aria-label="Clear product search"><Icon name="close" /></button>
            </div>
          ) : null}

          {activeFilter ? (
            <div className="hb-active-filter">
              <Icon name="tag" /> Showing <strong>{activeFilter.label}</strong>
              <button type="button" onClick={() => onCategory(null)} aria-label="Remove category filter"><Icon name="close" /></button>
            </div>
          ) : null}
        </div>

        {matches.length ? (
          <div className="hb-product-grid">
            {matches.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                isFavorite={favorites.includes(product.id)}
                onToggleFavorite={onToggleFavorite}
                isPriceAlert={Boolean(priceAlerts[product.id])}
                onTogglePriceAlert={onTogglePriceAlert}
                isSampleCatalog={isSampleCatalog}
              />
            ))}
          </div>
        ) : (
          <div className="hb-empty-state" data-reveal>
            <span className="hb-empty-icon"><Icon name="search" /></span>
            <h3>No foodstuffs match those filters</h3>
            <p>Try another search term or clear the filters to see the full catalogue.</p>
            <button className="hb-btn hb-btn-primary" type="button" onClick={onClear}>Show all foodstuffs</button>
          </div>
        )}
      </div>
    </section>
  );
}
