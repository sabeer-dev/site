'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { addCartItem } from '../../lib/cart-store';
import { bestSeller, getUnit } from '../../lib/marketplace';
import { formatDateTime, formatPrice } from '../../lib/format';
import { Icon } from '../Icons';

const navigation = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'profile', label: 'My Profile', icon: 'user' },
  { id: 'orders', label: 'My Orders', icon: 'basket' },
  { id: 'addresses', label: 'My Addresses', icon: 'map-pin' },
  { id: 'wishlist', label: 'My Wishlist', icon: 'heart' },
  { id: 'settings', label: 'Settings', icon: 'shield' }
];

const sectionHref = (id) => (id === 'overview' ? '/account' : `/account/${id}`);

const emptyAddress = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line: '',
  city: '',
  state: '',
  postal_code: '',
  is_default: false
};

const addressFields = 'id, label, recipient_name, phone, address_line, city, state, postal_code, is_default, created_at, updated_at';

function databaseUnavailable(code, migration) {
  return (
    <div className="hb-dashboard-alert" role="alert">
      <strong>This information could not be loaded.</strong>
      <span>{migration} Check that the dashboard database migration is applied in Supabase{code ? ` (database code: ${code})` : ''}.</span>
    </div>
  );
}

function OrderCard({ order }) {
  const status = String(order.status || 'pending').toLowerCase();
  const statusLabel = status === 'fulfilled' ? 'Completed' : status.charAt(0).toUpperCase() + status.slice(1);
  const items = order.order_items || [];

  return (
    <article className="hb-dashboard-order">
      <div className="hb-dashboard-order-head">
        <div>
          <span className="hb-dashboard-overline">Order number</span>
          <strong>{order.order_number}</strong>
          <small>{formatDateTime(order.created_at) || 'Date unavailable'}</small>
        </div>
        <span className={`hb-dashboard-status is-${status}`}>{statusLabel}</span>
      </div>
      <div className="hb-dashboard-order-total">
        <span>{items.length} {items.length === 1 ? 'product' : 'products'}</span>
        <strong>{formatPrice(order.total_amount)}</strong>
      </div>
      <details className="hb-dashboard-order-details">
        <summary>View order details</summary>
        {items.length ? (
          <div className="hb-dashboard-order-items">
            {items.map((item) => (
              <div className="hb-dashboard-order-item" key={item.id}>
                <span>
                  <strong>{item.product_name}</strong>
                  <small>{item.quantity} Ã— {formatPrice(item.unit_price)} Â· {item.seller_name}, {item.seller_location}</small>
                </span>
                <strong>{formatPrice(item.line_total)}</strong>
              </div>
            ))}
          </div>
        ) : <p className="hb-dashboard-muted">No item details are available for this order.</p>}
      </details>
    </article>
  );
}

export default function CustomerDashboard({
  userId,
  email,
  initialProfile,
  initialOrders,
  initialAddresses,
  initialWishlist,
  catalogProducts,
  dataErrors
}) {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const section = useMemo(() => {
    const key = (pathname || '').split('/').filter(Boolean)[1] || 'overview';
    return navigation.some((item) => item.id === key) ? key : 'overview';
  }, [pathname]);
  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [phone, setPhone] = useState(initialProfile.phone || '');
  const [orders] = useState(initialOrders || []);
  const [addresses, setAddresses] = useState(initialAddresses || []);
  const [wishlist, setWishlist] = useState(initialWishlist || []);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [address, setAddress] = useState(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressActionId, setAddressActionId] = useState('');
  const [wishlistBusyId, setWishlistBusyId] = useState('');
  const [passwords, setPasswords] = useState({ password: '', confirm: '' });
  const [showAddressForm, setShowAddressForm] = useState(false);

  const displayName = fullName.trim() || email.split('@')[0] || 'there';
  const productById = useMemo(
    () => new Map((catalogProducts || []).map((product) => [product.id, product])),
    [catalogProducts]
  );
  const savedProducts = wishlist.map((id) => productById.get(id)).filter(Boolean);
  const orderDataAvailable = !dataErrors.orders;
  const completedOrders = orders.filter((order) => order.status === 'fulfilled');
  const pendingOrders = orders.filter((order) => ['pending', 'confirmed'].includes(order.status));
  const recentItems = orders.flatMap((order) => (order.order_items || []).map((item) => ({
    ...item,
    orderNumber: order.order_number,
    createdAt: order.created_at
  }))).slice(0, 4);

  const showMessage = (type, message) => setStatus({ type, message });

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!supabase || savingProfile) return;
    setSavingProfile(true);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase
        .from('customer_profiles')
        .upsert({
          user_id: userId,
          full_name: fullName.trim(),
          phone: phone.trim()
        }, { onConflict: 'user_id' });
      if (error) throw error;
      showMessage('success', 'Your profile details have been saved.');
      router.refresh();
    } catch (error) {
      showMessage('error', error.message || 'Could not save your profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const startNewAddress = () => {
    setEditingAddressId('');
    setAddress({ ...emptyAddress, is_default: addresses.length === 0 });
    setShowAddressForm(true);
    setStatus({ type: '', message: '' });
  };

  const editAddress = (savedAddress) => {
    setEditingAddressId(savedAddress.id);
    setAddress({
      label: savedAddress.label || '',
      recipient_name: savedAddress.recipient_name || '',
      phone: savedAddress.phone || '',
      address_line: savedAddress.address_line || '',
      city: savedAddress.city || '',
      state: savedAddress.state || '',
      postal_code: savedAddress.postal_code || '',
      is_default: savedAddress.is_default
    });
    setShowAddressForm(true);
    setStatus({ type: '', message: '' });
  };

  const saveAddress = async (event) => {
    event.preventDefault();
    if (!supabase || savingAddress) return;
    setSavingAddress(true);
    setStatus({ type: '', message: '' });
    const values = {
      label: address.label.trim(),
      recipient_name: address.recipient_name.trim(),
      phone: address.phone.trim(),
      address_line: address.address_line.trim(),
      city: address.city.trim(),
      state: address.state.trim(),
      postal_code: address.postal_code.trim()
    };
    try {
      const request = editingAddressId
        ? supabase.from('customer_addresses').update(values).eq('id', editingAddressId).eq('user_id', userId)
        : supabase.from('customer_addresses').insert({ ...values, user_id: userId });
      const { data: savedAddress, error } = await request.select(addressFields).single();
      if (error) throw error;

      if (address.is_default) {
        const { error: defaultError } = await supabase.rpc('set_customer_default_address', {
          p_address_id: savedAddress.id
        });
        if (defaultError) {
          setAddresses((current) => editingAddressId
            ? current.map((item) => item.id === savedAddress.id ? savedAddress : item)
            : [savedAddress, ...current]);
          setEditingAddressId(savedAddress.id);
          showMessage('error', `Your address was saved, but could not be made the default: ${defaultError.message}`);
          return;
        }
        savedAddress.is_default = true;
      } else if (editingAddressId) {
        savedAddress.is_default = addresses.find((item) => item.id === editingAddressId)?.is_default || false;
      }

      setAddresses((current) => editingAddressId
        ? current.map((item) => item.id === savedAddress.id ? savedAddress : (address.is_default ? { ...item, is_default: false } : item))
        : [savedAddress, ...current.map((item) => address.is_default ? { ...item, is_default: false } : item)]);
      setAddress(emptyAddress);
      setEditingAddressId('');
      setShowAddressForm(false);
      showMessage('success', editingAddressId ? 'Your address has been updated.' : 'Your delivery address has been added.');
    } catch (error) {
      showMessage('error', error.message || 'Could not save the address. Please try again.');
    } finally {
      setSavingAddress(false);
    }
  };

  const removeAddress = async (addressId) => {
    if (!supabase || addressActionId) return;
    setAddressActionId(addressId);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase
        .from('customer_addresses')
        .delete()
        .eq('id', addressId)
        .eq('user_id', userId);
      if (error) throw error;
      setAddresses((current) => current.filter((item) => item.id !== addressId));
      showMessage('success', 'The delivery address has been removed.');
    } catch (error) {
      showMessage('error', error.message || 'Could not remove the address. Please try again.');
    } finally {
      setAddressActionId('');
    }
  };

  const makeDefaultAddress = async (addressId) => {
    if (!supabase || addressActionId) return;
    setAddressActionId(addressId);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase.rpc('set_customer_default_address', {
        p_address_id: addressId
      });
      if (error) throw error;
      setAddresses((current) => current.map((item) => ({ ...item, is_default: item.id === addressId })));
      showMessage('success', 'Your default delivery address has been updated.');
    } catch (error) {
      showMessage('error', error.message || 'Could not update your default address.');
    } finally {
      setAddressActionId('');
    }
  };

  const removeWishlistItem = async (productId) => {
    if (!supabase || wishlistBusyId) return;
    setWishlistBusyId(productId);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase
        .from('customer_wishlist')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);
      if (error) throw error;
      setWishlist((current) => current.filter((id) => id !== productId));
      showMessage('success', 'The product has been removed from your wishlist.');
    } catch (error) {
      showMessage('error', error.message || 'Could not update your wishlist.');
    } finally {
      setWishlistBusyId('');
    }
  };

  const addWishlistItemToCart = (product) => {
    const seller = bestSeller(product);
    if (!seller || Number(seller.price) <= 0) {
      showMessage('error', 'This product has no available seller listing to add to your cart.');
      return;
    }
    const sellerId = String(seller.id || `${seller.shop}:${seller.location}`);
    const added = addCartItem({
      id: `${product.id}:${sellerId}`,
      product_id: product.id,
      seller_id: seller.id || null,
      name: product.name,
      description: product.description || '',
      category: product.categoryLabel || '',
      image: product.image,
      price: Number(seller.price),
      unit: getUnit(product.name),
      shop: seller.shop,
      location: seller.location,
      qty: 1
    });
    showMessage(added ? 'success' : 'error', added
      ? `${product.name} has been added to your cart.`
      : 'Could not save this item in browser storage. Check your storage settings and try again.');
  };

  const updatePassword = async (event) => {
    event.preventDefault();
    if (!supabase || savingPassword) return;
    if (passwords.password !== passwords.confirm) {
      showMessage('error', 'The password confirmation does not match.');
      return;
    }
    setSavingPassword(true);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase.auth.updateUser({ password: passwords.password });
      if (error) throw error;
      setPasswords({ password: '', confirm: '' });
      showMessage('success', 'Your password has been updated.');
    } catch (error) {
      showMessage('error', error.message || 'Could not update your password. Please try again.');
    } finally {
      setSavingPassword(false);
    }
  };

  const signOut = async () => {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    setStatus({ type: '', message: '' });
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      router.replace('/');
      router.refresh();
    } catch (error) {
      showMessage('error', error.message || 'Could not sign out. Please try again.');
      setSigningOut(false);
    }
  };

  return (
    <main className="hb-customer-dashboard">
      <div className="hb-dashboard-shell">
        <aside className="hb-dashboard-sidebar" aria-label="Customer dashboard">
          <Link className="hb-dashboard-brand" href="/">
            <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
            <span>Harvest <strong>Basket</strong></span>
          </Link>
          <div className="hb-dashboard-side-profile">
            <span className="hb-dashboard-avatar"><Icon name="user" /></span>
            <span><strong>{displayName}</strong><small>Customer account</small></span>
          </div>
          <nav className="hb-dashboard-nav" aria-label="Account sections">
            {navigation.map((item) => (
              <Link
                key={item.id}
                href={sectionHref(item.id)}
                className={section === item.id ? 'is-active' : ''}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => setStatus({ type: '', message: '' })}
              >
                <Icon name={item.icon} /> {item.label}
              </Link>
            ))}
            <button type="button" className="hb-dashboard-logout" onClick={signOut} disabled={signingOut}>
              <Icon name="close" /> {signingOut ? 'Logging outâ€¦' : 'Logout'}
            </button>
          </nav>
          <div className="hb-dashboard-sidebar-bottom">
            <Link href="/"><Icon name="arrow-right" /> Continue shopping</Link>
          </div>
        </aside>

        <div className="hb-dashboard-main">
          <header className="hb-dashboard-mobile-head">
            <Link className="hb-dashboard-brand" href="/">
              <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
              <span>Harvest <strong>Basket</strong></span>
            </Link>
            <button className="hb-dashboard-mobile-signout" type="button" onClick={signOut} disabled={signingOut}>
              {signingOut ? 'Logging outâ€¦' : 'Logout'}
            </button>
          </header>
          <nav className="hb-dashboard-mobile-nav" aria-label="Account sections">
            {navigation.map((item) => (
              <Link
                key={item.id}
                href={sectionHref(item.id)}
                className={section === item.id ? 'is-active' : ''}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => setStatus({ type: '', message: '' })}
              >
                <Icon name={item.icon} /><span>{item.label}</span>
              </Link>
            ))}
          </nav>
          <div className="hb-dashboard-content">
            <header className="hb-dashboard-page-heading">
              <div>
                <span className="hb-dashboard-overline">Customer dashboard</span>
                <h1>{section === 'overview' ? `Welcome, ${displayName}` : navigation.find((item) => item.id === section)?.label}</h1>
                <p>{section === 'overview'
                  ? 'Your Harvest Basket account, orders and saved foods in one place.'
                  : 'Manage your customer account and shopping details.'}</p>
              </div>
              <Link className="hb-dashboard-shop-link" href="/#browse-products"><Icon name="basket" /> Shop food</Link>
            </header>

            {status.message ? (
              <p className={`hb-auth-message is-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>
                {status.message}
              </p>
            ) : null}

            {section === 'overview' ? (
              <section className="hb-dashboard-section" aria-label="Account overview">
                <div className="hb-dashboard-stat-grid">
                  <article><span className="hb-dashboard-stat-icon"><Icon name="basket" /></span><span className="hb-dashboard-overline">Total orders</span><strong>{orderDataAvailable ? orders.length : 'â€”'}</strong></article>
                  <article><span className="hb-dashboard-stat-icon is-amber"><Icon name="clock" /></span><span className="hb-dashboard-overline">Pending</span><strong>{orderDataAvailable ? pendingOrders.length : 'â€”'}</strong></article>
                  <article><span className="hb-dashboard-stat-icon is-blue"><Icon name="check-circle" /></span><span className="hb-dashboard-overline">Completed</span><strong>{orderDataAvailable ? completedOrders.length : 'â€”'}</strong></article>
                  <article><span className="hb-dashboard-stat-icon is-pink"><Icon name="heart" /></span><span className="hb-dashboard-overline">Wishlist items</span><strong>{dataErrors.wishlist ? 'â€”' : wishlist.length}</strong></article>
                </div>
                {dataErrors.orders ? databaseUnavailable(dataErrors.orders, 'Order history is not available yet.') : null}
                {dataErrors.addresses ? databaseUnavailable(dataErrors.addresses, 'Delivery address storage is not available yet.') : null}
                {dataErrors.wishlist ? databaseUnavailable(dataErrors.wishlist, 'Your saved products are not available yet.') : null}
                <div className="hb-dashboard-overview-grid">
                  <section className="hb-dashboard-panel">
                    <div className="hb-dashboard-panel-heading"><div><span className="hb-dashboard-overline">Order history</span><h2>Recent purchases</h2></div><Link href="/account/orders">View all</Link></div>
                    {!orderDataAvailable ? null : recentItems.length ? (
                      <div className="hb-dashboard-recent-list">
                        {recentItems.map((item, index) => (
                          <article key={`${item.orderNumber}-${item.id || index}`}>
                            <span className="hb-dashboard-recent-icon"><Icon name="basket" /></span>
                            <span><strong>{item.product_name}</strong><small>{item.orderNumber} Â· {formatDateTime(item.createdAt) || 'Date unavailable'}</small></span>
                            <strong>{formatPrice(item.line_total)}</strong>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="hb-dashboard-empty compact"><span className="hb-dashboard-empty-icon"><Icon name="basket" /></span><h3>No purchases yet</h3><p>Your completed and pending orders will appear here.</p><Link href="/#browse-products">Find something for your basket <Icon name="arrow-right" /></Link></div>
                    )}
                  </section>
                  <section className="hb-dashboard-profile-card">
                    <span className="hb-dashboard-overline">Account summary</span>
                    <h2>{displayName}</h2>
                    <p><Icon name="user" /> {email || 'Email unavailable'}</p>
                    <p><Icon name="phone" /> {phone || 'Add a phone number to your profile'}</p>
                    <Link href="/account/profile">Edit profile <Icon name="arrow-right" /></Link>
                  </section>
                </div>
                <div className="hb-dashboard-continue">
                  <span className="hb-dashboard-continue-icon"><Icon name="leaf" /></span>
                  <div><strong>Find fresh food for your basket</strong><p>Compare available seller listings and prices across the catalogue.</p></div>
                  <Link href="/#browse-products">Continue shopping <Icon name="arrow-right" /></Link>
                </div>
              </section>
            ) : null}

            {section === 'profile' ? (
              <section className="hb-dashboard-panel hb-dashboard-form-panel" aria-labelledby="hb-profile-heading">
                <div className="hb-dashboard-panel-heading"><div><span className="hb-dashboard-overline">Personal information</span><h2 id="hb-profile-heading">My profile</h2><p>Keep the contact details for your account up to date.</p></div></div>
                <form className="hb-dashboard-form" onSubmit={saveProfile}>
                  <label>Email address<input type="email" value={email} readOnly /><small>Your sign-in email is managed securely by Supabase Authentication.</small></label>
                  <label>Full name<input autoComplete="name" minLength={2} maxLength={120} required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
                  <label>Phone number<input autoComplete="tel" inputMode="tel" type="tel" minLength={7} maxLength={25} pattern="[0-9+() .-]{7,25}" required value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
                  <button className="hb-dashboard-primary" type="submit" disabled={savingProfile}>{savingProfile ? 'Saving profileâ€¦' : 'Save changes'}</button>
                </form>
              </section>
            ) : null}

            {section === 'orders' ? (
              <section className="hb-dashboard-section" aria-label="My orders">
                {dataErrors.orders ? databaseUnavailable(dataErrors.orders, 'Order history is not available yet.') : orders.length ? (
                  <div className="hb-dashboard-order-list">{orders.map((order) => <OrderCard key={order.id} order={order} />)}</div>
                ) : (
                  <div className="hb-dashboard-empty"><span className="hb-dashboard-empty-icon"><Icon name="basket" /></span><h2>No orders yet</h2><p>When you place an order while signed in, it will appear here with its status and item details.</p><Link className="hb-dashboard-primary" href="/#browse-products">Browse food <Icon name="arrow-right" /></Link></div>
                )}
              </section>
            ) : null}

            {section === 'addresses' ? (
              <section className="hb-dashboard-section" aria-label="Delivery addresses">
                {dataErrors.addresses ? databaseUnavailable(dataErrors.addresses, 'Address management is not available yet.') : (
                  <>
                    <div className="hb-dashboard-panel-heading hb-dashboard-address-heading"><div><span className="hb-dashboard-overline">Saved locations</span><h2>Delivery addresses</h2><p>Your saved addresses are private to your customer account.</p></div><button className="hb-dashboard-primary" type="button" onClick={startNewAddress}><Icon name="plus" /> Add address</button></div>
                    {showAddressForm ? (
                      <form className="hb-dashboard-panel hb-dashboard-form hb-dashboard-address-form" onSubmit={saveAddress}>
                        <div className="hb-dashboard-panel-heading"><div><span className="hb-dashboard-overline">{editingAddressId ? 'Update your details' : 'New location'}</span><h2>{editingAddressId ? 'Edit address' : 'Add a delivery address'}</h2></div></div>
                        <div className="hb-dashboard-field-grid">
                          <label>Address label<input autoComplete="address-line1" maxLength={50} minLength={2} required value={address.label} onChange={(event) => setAddress((current) => ({ ...current, label: event.target.value }))} placeholder="Home, Work..." /></label>
                          <label>Recipient name<input autoComplete="name" maxLength={120} minLength={2} required value={address.recipient_name} onChange={(event) => setAddress((current) => ({ ...current, recipient_name: event.target.value }))} /></label>
                          <label>Phone number<input autoComplete="tel" inputMode="tel" type="tel" maxLength={25} minLength={7} pattern="[0-9+() .-]{7,25}" required value={address.phone} onChange={(event) => setAddress((current) => ({ ...current, phone: event.target.value }))} /></label>
                          <label>Street address<textarea autoComplete="street-address" maxLength={500} minLength={8} required rows={3} value={address.address_line} onChange={(event) => setAddress((current) => ({ ...current, address_line: event.target.value }))} /></label>
                          <label>City<input autoComplete="address-level2" maxLength={100} minLength={2} required value={address.city} onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))} /></label>
                          <label>State<input autoComplete="address-level1" maxLength={100} minLength={2} required value={address.state} onChange={(event) => setAddress((current) => ({ ...current, state: event.target.value }))} /></label>
                          <label>Postal code <span>(optional)</span><input autoComplete="postal-code" maxLength={20} value={address.postal_code} onChange={(event) => setAddress((current) => ({ ...current, postal_code: event.target.value }))} /></label>
                        </div>
                        <label className="hb-dashboard-checkbox"><input type="checkbox" checked={address.is_default || Boolean(editingAddressId && addresses.find((item) => item.id === editingAddressId)?.is_default)} onChange={(event) => setAddress((current) => ({ ...current, is_default: event.target.checked }))} /> Set as my default delivery address</label>
                        <div className="hb-dashboard-form-actions"><button className="hb-dashboard-primary" type="submit" disabled={savingAddress}>{savingAddress ? 'Saving addressâ€¦' : 'Save address'}</button><button className="hb-dashboard-secondary" type="button" onClick={() => { setShowAddressForm(false); setEditingAddressId(''); }}>Cancel</button></div>
                      </form>
                    ) : null}
                    {addresses.length ? (
                      <div className="hb-dashboard-address-grid">
                        {addresses.map((savedAddress) => (
                          <article className="hb-dashboard-address-card" key={savedAddress.id}>
                            <div className="hb-dashboard-address-card-head"><span className="hb-dashboard-address-icon"><Icon name={savedAddress.label.toLowerCase() === 'home' ? 'house' : 'map-pin'} /></span><span className="hb-dashboard-address-label">{savedAddress.label}</span>{savedAddress.is_default ? <span className="hb-dashboard-default-tag">Default</span> : null}</div>
                            <strong>{savedAddress.recipient_name}</strong><p>{savedAddress.address_line}<br />{savedAddress.city}, {savedAddress.state}{savedAddress.postal_code ? ` ${savedAddress.postal_code}` : ''}</p><small>{savedAddress.phone}</small>
                            <div className="hb-dashboard-address-actions">
                              <button type="button" onClick={() => editAddress(savedAddress)}>Edit</button>
                              {!savedAddress.is_default ? <button type="button" disabled={addressActionId === savedAddress.id} onClick={() => makeDefaultAddress(savedAddress.id)}>{addressActionId === savedAddress.id ? 'Updatingâ€¦' : 'Make default'}</button> : null}
                              <button className="is-danger" type="button" disabled={addressActionId === savedAddress.id} onClick={() => removeAddress(savedAddress.id)}>{addressActionId === savedAddress.id ? 'Removingâ€¦' : 'Delete'}</button>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : !showAddressForm ? (
                      <div className="hb-dashboard-empty"><span className="hb-dashboard-empty-icon"><Icon name="map-pin" /></span><h2>No saved addresses</h2><p>Add a delivery address to keep your customer details organised.</p><button className="hb-dashboard-primary" type="button" onClick={startNewAddress}><Icon name="plus" /> Add your first address</button></div>
                    ) : null}
                  </>
                )}
              </section>
            ) : null}

            {section === 'wishlist' ? (
              <section className="hb-dashboard-section" aria-label="Wishlist">
                {dataErrors.wishlist ? databaseUnavailable(dataErrors.wishlist, 'Wishlist management is not available yet.') : savedProducts.length ? (
                  <div className="hb-dashboard-wishlist-grid">
                    {savedProducts.map((product) => {
                      const seller = bestSeller(product);
                      return (
                        <article className="hb-dashboard-wishlist-card" key={product.id}>
                          <Link className="hb-dashboard-wishlist-image" href={`/product/${encodeURIComponent(product.id)}`}>
                            <Image src={product.image} alt={product.name} fill sizes="(max-width: 700px) 90vw, 260px" />
                          </Link>
                          <div className="hb-dashboard-wishlist-copy">
                            <span className="hb-dashboard-overline">{product.categoryLabel}</span>
                            <Link href={`/product/${encodeURIComponent(product.id)}`}><h3>{product.name}</h3></Link>
                            {seller ? <><strong>{formatPrice(seller.price)}</strong><small>{seller.shop} Â· {seller.location}</small></> : <small>No seller listing is currently available.</small>}
                            <button className="hb-dashboard-primary" type="button" disabled={!seller} onClick={() => addWishlistItemToCart(product)}><Icon name="cart" /> Add to cart</button>
                            <button className="hb-dashboard-remove" type="button" disabled={wishlistBusyId === product.id} onClick={() => removeWishlistItem(product.id)}>{wishlistBusyId === product.id ? 'Removingâ€¦' : 'Remove from wishlist'}</button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="hb-dashboard-empty"><span className="hb-dashboard-empty-icon"><Icon name="heart" /></span><h2>Your wishlist is empty</h2><p>Save favourite products from the marketplace and theyâ€™ll be waiting here when you return.</p><Link className="hb-dashboard-primary" href="/#browse-products">Explore products <Icon name="arrow-right" /></Link></div>
                )}
                {!dataErrors.wishlist && wishlist.length > savedProducts.length ? <p className="hb-dashboard-muted">Some saved products are no longer in the live catalogue. Remove them here after the catalogue is refreshed.</p> : null}
              </section>
            ) : null}

            {section === 'settings' ? (
              <section className="hb-dashboard-settings-grid" aria-label="Account settings">
                <div className="hb-dashboard-panel hb-dashboard-form-panel">
                  <div className="hb-dashboard-panel-heading"><div><span className="hb-dashboard-overline">Security</span><h2>Update your password</h2><p>Use a strong password you donâ€™t use on other sites.</p></div><span className="hb-dashboard-security-icon"><Icon name="lock" /></span></div>
                  <form className="hb-dashboard-form" onSubmit={updatePassword}>
                    <label>New password<input autoComplete="new-password" type="password" minLength={8} maxLength={72} required value={passwords.password} onChange={(event) => setPasswords((current) => ({ ...current, password: event.target.value }))} /><small>Use at least 8 characters.</small></label>
                    <label>Confirm new password<input autoComplete="new-password" type="password" minLength={8} maxLength={72} required value={passwords.confirm} onChange={(event) => setPasswords((current) => ({ ...current, confirm: event.target.value }))} /></label>
                    <button className="hb-dashboard-primary" type="submit" disabled={savingPassword}>{savingPassword ? 'Updating passwordâ€¦' : 'Update password'}</button>
                  </form>
                </div>
                <div className="hb-dashboard-panel hb-dashboard-security-summary">
                  <span className="hb-dashboard-security-icon"><Icon name="shield" /></span><span className="hb-dashboard-overline">Account security</span><h2>Your account is protected</h2><p>Your account is secured by Supabase Authentication. Your email and password are never stored in the Harvest Basket profile table.</p><div><span>Email address</span><strong>{email}</strong></div><Link href="/account/forgot-password">Forgot your password?</Link>
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}

