'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { addCartItem } from '../../lib/cart-store';
import { formatPrice } from '../../lib/format';
import { NIGERIAN_STATES } from '../../lib/nigeria';
import { Icon } from '../Icons';

export default function BuyNowCheckoutClient({ product, seller, unit, initialQty = 1, live = true, settings }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const fees = settings || { buy_now_enabled: true, buy_now_delivery_fee: 0, customer_service_fee: 200 };

  const [qty, setQty] = useState(Math.min(999, Math.max(1, Number(initialQty) || 1)));
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [customer, setCustomer] = useState({
    name: '', phone: '', whatsapp: '', email: '', state: '', city: '', address: ''
  });

  const unitPrice = Number(seller?.price) || 0;
  const itemsSubtotal = unitPrice * qty;
  const deliveryFee = Number(fees.buy_now_delivery_fee) || 0;
  const serviceFee = Number(fees.customer_service_fee) || 0;
  const total = itemsSubtotal + deliveryFee + serviceFee;
  const instantEnabled = fees.buy_now_enabled !== false;
  const buyNowPath = `/buy-now?product=${encodeURIComponent(product.id)}&seller=${encodeURIComponent(seller.id)}&qty=${qty}`;
  const authHref = (mode) => `/${mode}?next=${encodeURIComponent(buyNowPath)}`;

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
          ...current,
          name: profile?.full_name || metadata.full_name || current.name || '',
          phone: profile?.phone || metadata.phone || current.phone || '',
          whatsapp: profile?.phone || metadata.phone || current.whatsapp || '',
          email: currentUser.email || current.email || ''
        }));
      }
      if (active) setAuthReady(true);
    })();
    return () => { active = false; };
  }, [supabase]);

  const updateQty = (value) => {
    const next = Math.floor(Number(value) || 1);
    setQty(Math.min(999, Math.max(1, next)));
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setCustomer((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setStatus({ type: '', message: '' });

    if (!user) {
      setStatus({ type: 'error', message: 'Please sign in or create an account to complete your order.' });
      return;
    }
    if (!live) {
      setStatus({ type: 'error', message: 'Instant checkout is unavailable for the sample catalogue. Open a live product listing.' });
      return;
    }
    if (!instantEnabled) {
      setStatus({ type: 'error', message: 'Instant Buy Now is currently disabled. Please add the item to cart and checkout.' });
      return;
    }
    if (customer.name.trim().length < 2) return setStatus({ type: 'error', message: 'Enter your full name.' });
    if (!/^[0-9+() .-]{7,25}$/.test(customer.phone.trim())) {
      return setStatus({ type: 'error', message: 'Enter a valid Nigerian phone number, for example 0803 123 4567.' });
    }
    if (customer.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())) {
      return setStatus({ type: 'error', message: 'Enter a valid email address or leave it blank.' });
    }
    if (!customer.state || customer.city.trim().length < 2) {
      return setStatus({ type: 'error', message: 'Select your state and enter your city.' });
    }
    if (customer.address.trim().length < 8) {
      return setStatus({ type: 'error', message: 'Enter your delivery address (at least 8 characters).' });
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders/buy-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: product.id,
          seller_id: seller.id,
          quantity: qty,
          customer_name: customer.name.trim(),
          customer_phone: customer.phone.trim(),
          customer_email: customer.email.trim() || user.email || '',
          customer_whatsapp: customer.whatsapp.trim(),
          delivery_state: customer.state.trim(),
          delivery_city: customer.city.trim(),
          delivery_address: customer.address.trim()
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const requestError = new Error(data.error || 'Could not create your order.');
        requestError.code = data.code;
        requestError.status = response.status;
        throw requestError;
      }
      if (!data.order?.payment_path) throw new Error('The server did not return a payment link.');
      router.push(data.order.payment_path);
    } catch (error) {
      // Backward-compatible rollback: before the payment-links migration is
      // applied, preserve the previous Buy Now -> cart -> checkout behaviour.
      const migrationMissing = error?.code === 'PGRST202'
        || error?.code === '42883'
        || /buy-now-payment-links\.sql/i.test(error?.message || '');
      if (migrationMissing) {
        const cartItem = {
          id: `${product.id}:${seller.id}`,
          product_id: product.id,
          seller_id: seller.id,
          name: product.name,
          description: product.description || '',
          category: product.categoryLabel || '',
          image: product.image,
          price: unitPrice,
          unit,
          shop: seller.shop,
          location: seller.location,
          qty
        };
        if (addCartItem(cartItem)) {
          router.push('/checkout');
          return;
        }
      }
      setStatus({ type: 'error', message: error.message || 'Could not start your order. Please try again.' });
      setSubmitting(false);
    }
  };

  return (
    <main className="hb-checkout-page hb-buynow-page">
      <div className="hb-checkout-container">
        <Link className="hb-checkout-back" href={`/product/${encodeURIComponent(product.id)}`}>
          <Icon name="arrow-right" /> Back to product
        </Link>

        <header className="hb-checkout-heading">
          <span className="hb-kicker"><Icon name="lock" /> Secure Buy Now · unique payment link</span>
          <h1>Complete your order</h1>
          <p>Your price is locked from the live catalogue and a private Paystack payment link is generated for this order.</p>
        </header>

        {status.message ? (
          <p className={`hb-checkout-status is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
            {status.message}
          </p>
        ) : null}

        {!authReady ? (
          <section className="hb-checkout-card"><p role="status">Checking your account…</p></section>
        ) : !user ? (
          <section className="hb-checkout-card hb-checkout-auth-gate">
            <span className="hb-kicker"><Icon name="user" /> Account required</span>
            <h2>Sign in to buy now</h2>
            <p className="hb-auth-description">Create an account or sign in to enter delivery details and generate your payment link.</p>
            <div className="hb-checkout-auth-actions">
              <Link className="hb-btn hb-btn-primary" href={authHref('register')}>Create account</Link>
              <Link className="hb-btn hb-btn-outline" href={authHref('login')}>Sign in</Link>
            </div>
          </section>
        ) : (
          <form className="hb-checkout-grid hb-buynow-grid" onSubmit={submit}>
            <section className="hb-checkout-card hb-checkout-review" aria-labelledby="hb-bn-review-title">
              <h2 id="hb-bn-review-title">Your item</h2>

              <article className="hb-bn-product">
                <span className="hb-bn-product-image">
                  {product.image ? <Image src={product.image} alt={product.name} fill sizes="96px" /> : <Icon name="package" />}
                </span>
                <div className="hb-bn-product-info">
                  <h3>{product.name}</h3>
                  <p>{seller.shop}{seller.location ? ` · ${seller.location}` : ''}</p>
                  {unit ? <small>{unit}</small> : null}
                  <strong className="hb-bn-unit-price">{formatPrice(unitPrice)} each</strong>
                </div>
              </article>

              <div className="hb-bn-qty-row">
                <label htmlFor="hb-bn-qty">Quantity</label>
                <div className="hb-qty-stepper">
                  <button type="button" aria-label="Decrease quantity" onClick={() => updateQty(qty - 1)} disabled={qty <= 1}><Icon name="minus" /></button>
                  <input id="hb-bn-qty" type="number" min="1" max="999" inputMode="numeric" value={qty} onChange={(e) => updateQty(e.target.value)} />
                  <button type="button" aria-label="Increase quantity" onClick={() => updateQty(qty + 1)} disabled={qty >= 999}><Icon name="plus" /></button>
                </div>
              </div>

              <div className="hb-checkout-total">
                <span>Items subtotal</span><strong>{formatPrice(itemsSubtotal)}</strong>
                <span>Delivery fee</span><strong>{formatPrice(deliveryFee)}</strong>
                <span>Service fee</span><strong>{formatPrice(serviceFee)}</strong>
                <span className="hb-checkout-total-label">Total to pay</span>
                <strong className="hb-checkout-total-value">{formatPrice(total)}</strong>
              </div>
              <p className="hb-checkout-delivery-note">
                The total is calculated on the server from the seller&apos;s current price. You will review the same amount on your secure payment page before Paystack charges you.
              </p>
            </section>

            <section className="hb-checkout-card hb-checkout-customer" aria-labelledby="hb-bn-delivery-title">
              <h2 id="hb-bn-delivery-title">Delivery details</h2>
              <p className="hb-checkout-privacy">Signed in as <strong>{user.email}</strong>.</p>

              <label>
                Full name
                <input name="name" type="text" autoComplete="name" minLength={2} maxLength={120} required value={customer.name} onChange={handleChange} />
              </label>
              <label>
                Phone number
                <input name="phone" type="tel" autoComplete="tel" inputMode="tel" minLength={7} maxLength={25} pattern="[0-9+\(\) .\-]{7,25}" required value={customer.phone} onChange={handleChange} placeholder="0803 123 4567" />
              </label>
              <label>
                WhatsApp number
                <input name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" minLength={7} maxLength={25} pattern="[0-9+\(\) .\-]{7,25}" value={customer.whatsapp} onChange={handleChange} placeholder="e.g. 08031234567" />
              </label>
              <label>
                Email address
                <input name="email" type="email" autoComplete="email" maxLength={254} required value={customer.email} onChange={handleChange} />
              </label>
              <div className="hb-seller-form-grid">
                <label>
                  State
                  <select name="state" autoComplete="address-level1" required value={customer.state} onChange={handleChange}>
                    <option value="">Select state</option>
                    {NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
                  </select>
                </label>
                <label>
                  City / town
                  <input name="city" type="text" autoComplete="address-level2" minLength={2} maxLength={80} required value={customer.city} onChange={handleChange} placeholder="e.g. Ikeja" />
                </label>
              </div>
              <label>
                Delivery address
                <textarea name="address" autoComplete="street-address" minLength={8} maxLength={1000} rows={3} required value={customer.address} onChange={handleChange} placeholder="Market name, shop number, or street address" />
              </label>

              <button className="hb-btn hb-btn-primary hb-place-order" type="submit" disabled={submitting || !instantEnabled}>
                {submitting ? 'Creating your secure order…' : `Generate payment link · ${formatPrice(total)}`}
                {!submitting ? <Icon name="arrow-right" /> : null}
              </button>
              <p className="hb-checkout-privacy">You will not be charged until you complete payment on Paystack.</p>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
