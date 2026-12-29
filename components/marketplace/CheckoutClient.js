'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { readCart, saveCart, subscribeToCart } from '../../lib/cart-store';
import { cartCount, cartSubtotal, getUnit } from '../../lib/marketplace';
import { formatPrice } from '../../lib/format';
import { NIGERIAN_STATES } from '../../lib/nigeria';
import { Icon } from '../Icons';

function sellerIdentity(seller) {
  return String(seller.id || `${seller.shop}:${seller.location}`);
}

function normalizeCartItem(item, products) {
  const productId = item.product_id || item.id?.split(':')[0] || item.id;
  const product = products.find((entry) => entry.id === productId);
  if (!product) return item;

  const seller = product.sellers.find((entry) => (
    item.seller_id && String(entry.id) === String(item.seller_id)
  )) || (!item.seller_id ? product.sellers.find((entry) => (
    entry.shop === item.shop
      && (!item.location || entry.location === item.location)
      && Number(entry.price) === Number(item.price)
  )) : null);
  const sellerId = item.seller_id || seller?.id || null;
  const shop = item.shop || seller?.shop || product.shop || '';
  const location = item.location || seller?.location || product.location || '';
  return {
    ...item,
    id: `${productId}:${sellerId || `${shop}:${location}`}`,
    product_id: productId,
    seller_id: sellerId,
    name: item.name || product.name,
    description: item.description || product.description || '',
    category: item.category || product.categoryLabel || '',
    image: item.image || product.image,
    price: Number(item.price) || Number(seller?.price) || 0,
    unit: item.unit || getUnit(product.name),
    shop,
    location,
    qty: Math.max(1, Number(item.qty) || 1)
  };
}

export default function CheckoutClient({ catalog, serviceFee = 200 }) {
  const router = useRouter();
  const products = catalog?.products || [];
  const isSampleCatalog = catalog?.source !== 'supabase';
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [items, setItems] = useState([]);
  const [cartReady, setCartReady] = useState(false);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [customer, setCustomer] = useState({
    name: '',
    phone: '',
    whatsapp: '',
    email: '',
    state: '',
    city: '',
    address: ''
  });
  const subtotal = cartSubtotal(items);

  useEffect(() => {
    const refresh = () => {
      const restored = readCart().map((item) => normalizeCartItem(item, products));
      setItems(restored);
      setCartReady(true);
    };
    refresh();
    return subscribeToCart(refresh);
  }, [products]);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setAuthReady(true);
      return undefined;
    }

    (async () => {
      const { data } = await supabase.auth.getUser();
      const currentUser = data?.user || null;
      if (!active) return;
      setUser(currentUser);

      if (currentUser) {
        const metadata = currentUser.user_metadata || {};
        let profile = null;
        const { data: profileRow } = await supabase
          .from('customer_profiles')
          .select('full_name, phone')
          .eq('user_id', currentUser.id)
          .maybeSingle();
        profile = profileRow || null;
        if (!active) return;
        setCustomer((current) => ({
          name: current.name || profile?.full_name || metadata.full_name || '',
          phone: current.phone || profile?.phone || metadata.phone || '',
          whatsapp: current.whatsapp || profile?.phone || metadata.phone || '',
          email: current.email || currentUser.email || '',
          state: current.state,
          city: current.city,
          address: current.address
        }));
      }

      if (active) setAuthReady(true);
    })();

    return () => { active = false; };
  }, [supabase]);

  const updateQuantity = (id, delta) => {
    const updated = items
      .map((item) => item.id === id ? { ...item, qty: item.qty + delta } : item)
      .filter((item) => item.qty > 0);
    setItems(updated);
    saveCart(updated);
  };

  const removeItem = (id) => {
    const updated = items.filter((item) => item.id !== id);
    setItems(updated);
    saveCart(updated);
  };

  const handleCustomerChange = (event) => {
    const { name, value } = event.target;
    setCustomer((current) => ({ ...current, [name]: value }));
  };

  const acceptRequotedPrices = (quotes) => {
    const updated = quotes.map((quote) => {
      const current = items.find((item) => item.product_id === quote.product_id);
      return {
        ...current,
        ...quote,
        id: `${quote.product_id}:${quote.seller_id}`,
        seller_id: String(quote.seller_id),
        name: quote.product_name,
        image: quote.product_image || current?.image || '',
        description: quote.product_description || current?.description || '',
        category: quote.category_label || current?.category || '',
        shop: quote.seller_name,
        location: quote.seller_location,
        price: Number(quote.price),
        unit: current?.unit || getUnit(quote.product_name),
        qty: Number(quote.quantity)
      };
    });
    setItems(updated);
    saveCart(updated);
    setStatus({
      type: 'notice',
      message: 'A seller price changed. Review the updated total, then place the order again to confirm it.'
    });
  };

  const submitOrder = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!user) {
      setStatus({ type: 'error', message: 'Please sign in or create an account to complete your order.' });
      return;
    }
    if (isSampleCatalog) {
      setStatus({ type: 'error', message: 'Orders are disabled for the bundled sample catalogue. Connect the live Supabase catalogue first.' });
      return;
    }
    if (!supabase) {
      setStatus({ type: 'error', message: 'Supabase is not configured. Your order has not been submitted.' });
      return;
    }
    if (!items.length || items.some((item) => !item.product_id || !item.seller_id || Number(item.price) <= 0)) {
      setStatus({ type: 'error', message: 'One or more cart listings are no longer orderable. Remove them and add a current seller listing.' });
      return;
    }

    setSubmitting(true);
    setStatus({ type: '', message: '' });
    try {
      const { data, error } = await supabase.rpc('place_customer_order', {
        p_customer_name: customer.name.trim(),
        p_customer_phone: customer.phone.trim(),
        p_customer_email: customer.email.trim(),
        p_delivery_address: customer.address.trim(),
        p_items: items.map((item) => ({
          product_id: item.product_id,
          seller_id: item.seller_id,
          quantity: item.qty,
          price: item.price
        })),
        p_customer_whatsapp: customer.whatsapp.trim(),
        p_delivery_state: customer.state.trim(),
        p_delivery_city: customer.city.trim()
      });
      if (error) {
        const missingMigration = error.code === 'PGRST202' || error.code === 'PGRST203';
        throw new Error(missingMigration
          ? 'The order database migration is not installed yet. Ask the site owner to run supabase/orders.sql.'
          : error.message);
      }

      if (data?.status === 'price_changed') {
        acceptRequotedPrices(data.items || []);
        return;
      }
      if (data?.status !== 'pending' || !data.receipt_token) {
        throw new Error('The database did not return a valid order confirmation. Please check the cart and try again.');
      }

      saveCart([]);
      setItems([]);
      router.push(`/order/${encodeURIComponent(data.receipt_token)}`);
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'The order could not be submitted. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (!cartReady) {
    return <main className="hb-checkout-page"><p role="status">Loading your cart…</p></main>;
  }

  return (
    <main className="hb-checkout-page">
      <div className="hb-checkout-container">
        <Link className="hb-checkout-back" href="/shop"><Icon name="arrow-right" /> Continue shopping</Link>
        <header className="hb-checkout-heading">
          <span className="hb-kicker"><Icon name="lock" /> Secure order request</span>
          <h1>Checkout</h1>
          <p>Review your seller listings and delivery details before submitting.</p>
        </header>

        {isSampleCatalog ? (
          <p className="hb-checkout-status is-error" role="alert">
            The connected live catalogue could not be loaded. Sample fallback prices cannot be used to place real orders.
          </p>
        ) : null}
        {status.message ? (
          <p className={`hb-checkout-status is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>{status.message}</p>
        ) : null}

        {!items.length ? (
          <section className="hb-checkout-empty">
            <Icon name="basket" />
            <h2>Your cart is empty</h2>
            <p>Add products from the marketplace before checkout.</p>
            <Link className="hb-btn hb-btn-primary" href="/shop">Start shopping</Link>
          </section>
        ) : (
          <form className="hb-checkout-grid" onSubmit={submitOrder}>
            <section className="hb-checkout-card hb-checkout-review" aria-labelledby="hb-checkout-order-title">
              <h2 id="hb-checkout-order-title">Review your order</h2>
              <div className="hb-checkout-items">
                {items.map((item) => (
                  <article className="hb-checkout-item" key={item.id}>
                    <span className="hb-checkout-image">
                      {item.image ? <Image src={item.image} alt="" fill sizes="76px" /> : null}
                    </span>
                    <div className="hb-checkout-item-info">
                      <h3>{item.name}</h3>
                      <p>{item.shop} · {item.location}</p>
                      <strong>{formatPrice(item.price * item.qty)}</strong>
                    </div>
                    <div className="hb-checkout-quantity" aria-label={`Quantity for ${item.name}`}>
                      <button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => updateQuantity(item.id, -1)}><Icon name="minus" /></button>
                      <span>{item.qty}</span>
                      <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => updateQuantity(item.id, 1)}><Icon name="plus" /></button>
                    </div>
                    <button className="hb-checkout-remove" type="button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}>
                      <Icon name="trash" />
                    </button>
                  </article>
                ))}
              </div>
              <div className="hb-checkout-total">
                <span>Cart quantity</span><strong>{cartCount(items)} item{cartCount(items) === 1 ? '' : 's'}</strong>
                <span>Items subtotal</span><strong>{formatPrice(subtotal)}</strong>
                <span>Customer service fee</span><strong>{formatPrice(serviceFee)}</strong>
                <span>Delivery fee</span><strong>Confirmed by sellers</strong>
                <span className="hb-checkout-total-label">Estimated total (before delivery)</span>
                <strong className="hb-checkout-total-value">{formatPrice(subtotal + serviceFee)}</strong>
              </div>
              <p className="hb-checkout-delivery-note">
                Each seller confirms availability, price and delivery fee before you pay. Your exact final total and the administrator&apos;s bank transfer details are shown on your order page before you send any money.
              </p>
            </section>

            {!authReady ? (
              <section className="hb-checkout-card hb-checkout-customer" aria-labelledby="hb-checkout-auth-title">
                <h2 id="hb-checkout-auth-title">Your details</h2>
                <p className="hb-checkout-privacy">Checking your account…</p>
              </section>
            ) : !user ? (
              <section className="hb-checkout-card hb-checkout-customer hb-checkout-auth-gate" aria-labelledby="hb-checkout-auth-title">
                <span className="hb-kicker"><Icon name="user" /> Account required</span>
                <h2 id="hb-checkout-auth-title">Sign in to complete your order</h2>
                <p className="hb-auth-description">
                  Your cart is saved. Create an account or sign in to enter delivery details and place your order.
                </p>
                <div className="hb-checkout-auth-actions">
                  <Link className="hb-btn hb-btn-primary" href="/register?next=/checkout">Create account</Link>
                  <Link className="hb-btn hb-btn-outline" href="/login?next=/checkout">Sign in</Link>
                </div>
                <p className="hb-checkout-privacy">
                  Your cart is saved locally while you sign in. Your delivery details are used only to process this order.
                </p>
              </section>
            ) : (
              <section className="hb-checkout-card hb-checkout-customer" aria-labelledby="hb-checkout-customer-title">
                <h2 id="hb-checkout-customer-title">Your details</h2>
                <p className="hb-checkout-privacy">Signed in as <strong>{user.email}</strong>. Your cart has been kept ready for checkout.</p>
                <label>
                  Full name
                  <input name="name" type="text" autoComplete="name" minLength={2} maxLength={120} required value={customer.name} onChange={handleCustomerChange} />
                </label>
                <label>
                  Phone number
                  <input name="phone" type="tel" autoComplete="tel" inputMode="tel" minLength={7} maxLength={25} pattern="[0-9+\(\) .\-]{7,25}" required value={customer.phone} onChange={handleCustomerChange} />
                </label>
                <label>
                  WhatsApp number
                  <input name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" minLength={7} maxLength={25} pattern="[0-9+\(\) .\-]{7,25}" required value={customer.whatsapp} onChange={handleCustomerChange} placeholder="e.g. 08031234567" />
                </label>
                <label>
                  Email address
                  <input name="email" type="email" autoComplete="email" maxLength={254} required value={customer.email} onChange={handleCustomerChange} />
                </label>
                <div className="hb-seller-form-grid">
                  <label>
                    State
                    <select name="state" autoComplete="address-level1" required value={customer.state} onChange={handleCustomerChange}>
                      <option value="">Select state</option>
                      {NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
                    </select>
                  </label>
                  <label>
                    City / town
                    <input name="city" type="text" autoComplete="address-level2" minLength={2} maxLength={80} required value={customer.city} onChange={handleCustomerChange} />
                  </label>
                </div>
                <label>
                  Delivery address
                  <textarea name="address" autoComplete="street-address" minLength={8} maxLength={1000} rows={4} required value={customer.address} onChange={handleCustomerChange} />
                </label>
                <button className="hb-btn hb-btn-primary hb-place-order" type="submit" disabled={submitting || isSampleCatalog}>
                  {submitting ? 'Submitting order…' : 'Place Order'} <Icon name="arrow-right" />
                </button>
                <p className="hb-checkout-privacy">Your contact and delivery details are used to process this order request.</p>
              </section>
            )}
          </form>
        )}
      </div>
    </main>
  );
}

