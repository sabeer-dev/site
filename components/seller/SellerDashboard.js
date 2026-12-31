'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';
import { formatDateTime, formatPrice } from '../../lib/format';
import { NIGERIAN_STATES, SELLER_CATEGORY_OPTIONS, isValidNigerianPhone, normalizeNigerianPhone } from '../../lib/nigeria';
import ConversationInbox from '../marketplace/ConversationInbox';
import SellerWallet from './SellerWallet';
import OrderTracking from '../marketplace/OrderTracking';
import { Icon } from '../Icons';

const TABS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'reports', label: 'Sales reports', icon: 'chart' },
  { id: 'products', label: 'Products', icon: 'package' },
  { id: 'orders', label: 'Orders', icon: 'cart' },
  { id: 'messages', label: 'Messages', icon: 'chat' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'store', label: 'Store profile', icon: 'building' },
  { id: 'wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'payments', label: 'Bank & payouts', icon: 'settings' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];

const VISUAL_BY_CATEGORY = {
  rice: 'rice',
  beans: 'beans',
  garri: 'noodles',
  yam: 'yam',
  maize: 'maize',
  'palm-oil': 'oil',
  'groundnut-oil': 'oil',
  tomatoes: 'tomato',
  onions: 'basket',
  pepper: 'pepper',
  vegetables: 'leaf',
  other: 'basket'
};

const ITEM_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'processing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'completed', label: 'Completed' }
];

function statusLabel(status) {
  if (status === 'active') return 'Approved';
  if (status === 'suspended') return 'Suspended';
  if (status === 'rejected') return 'Rejected';
  return 'Pending review';
}

function statusClass(status) {
  if (status === 'active') return 'is-active';
  if (status === 'suspended' || status === 'rejected') return 'is-suspended';
  return '';
}

const PAYMENT_LABELS = {
  unpaid: 'Awaiting payment',
  awaiting_seller: 'Awaiting seller quote',
  ready_to_pay: 'Ready to pay',
  pending_verification: 'Bank transfer submitted — awaiting admin verification',
  cod_pending: 'Cash on delivery — awaiting admin confirmation',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Payment failed'
};

function paymentStatusLabel(order) {
  const label = PAYMENT_LABELS[order.payment_status] || 'Awaiting payment';
  if (order.payment_status === 'paid' && order.payment_channel) {
    return `${label} (${order.payment_channel === 'bank_transfer' ? 'bank transfer' : 'Paystack'})`;
  }
  return label;
}

function statusMessage(status) {
  if (status === 'active') return 'Your store is approved. You can publish products and manage customer orders.';
  if (status === 'rejected') return 'Your seller application was not approved. Update your store profile and contact support if you need help.';
  if (status === 'suspended') return 'Your store is suspended. Products are hidden and order management is disabled. Please contact support.';
  return 'Your store is pending review. You can prepare product drafts now — they will be hidden until your store is approved.';
}

function isMissingUpgrade(error) {
  return Boolean(error && (
    ['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code)
    || /schema cache|does not exist|could not find the function/i.test(error.message || '')
  ));
}

function emptyProduct(categories) {
  return {
    sellerId: null,
    productId: '',
    name: '',
    categoryId: categories[0]?.id || '',
    description: '',
    image: '',
    price: '',
    stock: '',
    note: '',
    isActive: true
  };
}

function orderSellerSubtotal(order) {
  if (order.quote?.items_subtotal != null) return Number(order.quote.items_subtotal);
  return (order.items || []).reduce((sum, item) => sum + (Number(item.line_total) || 0), 0);
}

function orderSellerCommission(order) {
  const fromItems = (order.items || []).reduce((sum, item) => sum + (Number(item.seller_commission) || 0), 0);
  if (fromItems) return fromItems;
  return Number(order.quote?.commission || 0);
}

function orderSellerPayout(order) {
  const fromItems = (order.items || []).reduce((sum, item) => sum + (Number(item.seller_payout) || 0), 0);
  if (fromItems) return fromItems;
  if (order.quote?.payout != null) return Number(order.quote.payout);
  return Math.max(0, orderSellerSubtotal(order) - orderSellerCommission(order) + Number(order.quote?.delivery_fee || 0));
}

function NotificationList({ notifications, onMarkRead, onMarkAll }) {
  const unread = notifications.filter((item) => !item.read_at).length;
  return (
    <section className="hb-dashboard-panel">
      <div className="hb-dashboard-panel-heading">
        <div>
          <span className="hb-dashboard-overline">Notifications</span>
          <h2>Order and account updates</h2>
          <p>{unread ? `${unread} unread notification${unread === 1 ? '' : 's'}.` : 'You are up to date.'}</p>
        </div>
        {unread ? <button type="button" onClick={onMarkAll}>Mark all read</button> : null}
      </div>
      {notifications.length ? (
        <div className="hb-notification-list">
          {notifications.map((item) => (
            <article className={`hb-notification${item.read_at ? '' : ' is-unread'}`} key={item.id}>
              <span className="hb-notification-icon"><Icon name={item.type === 'order' ? 'package' : item.type === 'support' ? 'headset' : 'bell'} /></span>
              <div>
                <strong>{item.title}</strong>
                <p>{item.body}</p>
                <small>{formatDateTime(item.created_at) || ''}</small>
              </div>
              {!item.read_at ? (
                <button type="button" onClick={() => onMarkRead(item.id)} aria-label="Mark notification as read">
                  <Icon name="check" />
                </button>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="hb-dashboard-empty compact">
          <span className="hb-dashboard-empty-icon"><Icon name="bell" /></span>
          <h3>No notifications yet</h3>
          <p>Order and account updates will appear here.</p>
        </div>
      )}
    </section>
  );
}

export default function SellerDashboard({ email, profile }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tab, setTab] = useState('overview');
  const [profileData, setProfileData] = useState(profile || null);
  const [userId, setUserId] = useState(profile?.user_id || '');
  const [signingOut, setSigningOut] = useState(false);
  const [listings, setListings] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [dataStatus, setDataStatus] = useState({ loading: true, error: '', setupNeeded: false });
  const [notice, setNotice] = useState({ type: '', message: '' });
  const [editorOpen, setEditorOpen] = useState(false);
  const [productForm, setProductForm] = useState(emptyProduct([]));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [itemSavingId, setItemSavingId] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [banks, setBanks] = useState([]);
  const [bankAccount, setBankAccount] = useState({});
  const [bankForm, setBankForm] = useState({ bank_code: '', account_number: '' });
  const [bankSaving, setBankSaving] = useState(false);
  const [quoteDelivery, setQuoteDelivery] = useState({});
  const [quoteSavingId, setQuoteSavingId] = useState('');
  const [storeForm, setStoreForm] = useState({
    businessName: profile?.business_name || '',
    sellerFullName: profile?.seller_full_name || '',
    phone: profile?.phone || '',
    whatsapp: profile?.whatsapp || '',
    logoUrl: profile?.logo_url || '',
    state: profile?.state || '',
    city: profile?.city || '',
    marketAddress: profile?.market_address || '',
    foodCategories: Array.isArray(profile?.food_categories) ? profile.food_categories : [],
    businessDescription: profile?.business_description || ''
  });

  const status = profileData?.status || 'pending_verification';
  const storeName = profileData?.business_name || 'Your seller store';
  const canPublish = status === 'active';

  const loadData = async () => {
    if (!supabase) {
      setDataStatus({ loading: false, error: 'Supabase is not configured for this deployment.', setupNeeded: false });
      return;
    }
    setDataStatus({ loading: true, error: '', setupNeeded: false });

    const [listingResult, orderResult, categoryResult, notificationResult, userResult] = await Promise.all([
      supabase.rpc('get_seller_listings'),
      supabase.rpc('get_seller_orders'),
      supabase.from('categories').select('id, label').order('sort_order', { ascending: true }),
      supabase.from('notifications').select('id, type, title, body, read_at, created_at').order('created_at', { ascending: false }).limit(50),
      supabase.auth.getUser()
    ]);

    if (userResult.data?.user) setUserId(userResult.data.user.id);
    if (Array.isArray(categoryResult.data)) setCategories(categoryResult.data);
    if (Array.isArray(notificationResult.data)) setNotifications(notificationResult.data);

    Promise.all([
      fetch('/api/payments/banks', { cache: 'no-store' }).then((res) => res.json()).catch(() => ({})),
      fetch('/api/seller/bank', { cache: 'no-store' }).then((res) => res.json()).catch(() => ({}))
    ]).then(([bankList, account]) => {
      if (Array.isArray(bankList.banks)) setBanks(bankList.banks);
      if (account.bank && Object.keys(account.bank).length) {
        setBankAccount(account.bank);
        setBankForm({ bank_code: account.bank.bank_code || '', account_number: account.bank.account_number || '' });
      }
    }).catch(() => {});

    const upgradeError = [listingResult.error, orderResult.error].find(isMissingUpgrade);
    if (upgradeError) {
      setDataStatus({
        loading: false,
        error: 'Seller product and order tools are not enabled yet. Ask the site owner to run supabase/marketplace-upgrade.sql in Supabase.',
        setupNeeded: true
      });
      setListings([]);
      setOrders([]);
      return;
    }

    if (listingResult.error || orderResult.error) {
      setDataStatus({
        loading: false,
        error: (listingResult.error || orderResult.error).message || 'Could not load seller data.',
        setupNeeded: false
      });
      return;
    }

    setListings(Array.isArray(listingResult.data) ? listingResult.data : []);
    setOrders(Array.isArray(orderResult.data) ? orderResult.data : []);
    setDataStatus({ loading: false, error: '', setupNeeded: false });
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const activeListings = listings.filter((listing) => listing.is_active);
  const lowStock = listings.filter((listing) => Number(listing.stock_quantity) <= 5);
  const sellerSales = orders.reduce(
    (sum, order) => sum + (order.payment_status === 'paid' ? orderSellerSubtotal(order) : 0),
    0
  );
  const openItems = orders.reduce(
    (sum, order) => sum + (order.items || []).filter((item) => item.seller_status !== 'completed').length,
    0
  );
  const awaitingVerification = orders.filter((order) => order.payment_status === 'pending_verification').length;
  const failedPayments = orders.filter((order) => order.payment_status === 'failed').length;

  const salesReport = (() => {
    const paid = orders.filter((order) => order.payment_status === 'paid');
    const gross = paid.reduce((sum, order) => sum + orderSellerSubtotal(order), 0);
    const commission = paid.reduce((sum, order) => sum + orderSellerCommission(order), 0);
    const payout = paid.reduce((sum, order) => sum + orderSellerPayout(order), 0);
    const itemsSold = paid.reduce(
      (count, order) => count + (order.items || []).reduce((qty, item) => qty + (Number(item.quantity) || 0), 0),
      0
    );
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const day = new Date(today);
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      days.push({ key: day.toISOString().slice(0, 10), label: day.toLocaleDateString(undefined, { weekday: 'short' }), value: 0 });
    }
    const dayIndex = new Map(days.map((day, index) => [day.key, index]));
    paid.forEach((order) => {
      const index = dayIndex.get(String(order.created_at || '').slice(0, 10));
      if (index != null) days[index].value += orderSellerSubtotal(order);
    });
    const maxDay = Math.max(1, ...days.map((day) => day.value));
    const productMap = new Map();
    paid.forEach((order) => (order.items || []).forEach((item) => {
      const name = item.product_name || 'Item';
      const row = productMap.get(name) || { name, qty: 0, revenue: 0 };
      row.qty += Number(item.quantity) || 0;
      row.revenue += Number(item.line_total) || 0;
      productMap.set(name, row);
    }));
    const topProducts = [...productMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
    const statusMix = {};
    orders.forEach((order) => {
      const key = order.payment_status || 'unpaid';
      statusMix[key] = (statusMix[key] || 0) + 1;
    });
    return {
      paidCount: paid.length,
      totalOrders: orders.length,
      gross,
      commission,
      payout,
      itemsSold,
      average: paid.length ? Math.round(gross / paid.length) : 0,
      days,
      maxDay,
      topProducts,
      statusMix
    };
  })();

  const signOut = async () => {
    if (!supabase || signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  };

  const openNewProduct = () => {
    if (!canPublish && status !== 'pending_verification') {
      setNotice({ type: 'error', message: statusMessage(status) });
      return;
    }
    setNotice({ type: '', message: '' });
    setProductForm(emptyProduct(categories));
    setEditorOpen(true);
    setTab('products');
  };

  const openEditProduct = (listing) => {
    setNotice({ type: '', message: '' });
    setProductForm({
      sellerId: listing.seller_id,
      productId: listing.product_id,
      name: listing.name || '',
      categoryId: listing.category_id || categories[0]?.id || '',
      description: listing.description || '',
      image: listing.image || '',
      price: String(listing.price ?? ''),
      stock: String(listing.stock_quantity ?? ''),
      note: listing.note || '',
      isActive: Boolean(listing.is_active)
    });
    setEditorOpen(true);
  };

  const updateProduct = (event) => {
    const { name, value } = event.target;
    setProductForm((current) => ({ ...current, [name]: value }));
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !supabase) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotice({ type: 'error', message: 'Choose a JPG, PNG or WebP image.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', message: 'Choose an image smaller than 5 MB.' });
      return;
    }
    if (!userId) {
      setNotice({ type: 'error', message: 'Your account could not be identified. Reload the page and try again.' });
      return;
    }

    setUploading(true);
    setNotice({ type: '', message: '' });
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80);
      const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, file, { cacheControl: '31536000', upsert: false });
      if (error) throw error;
      const { data } = supabase.storage.from('product-images').getPublicUrl(path);
      if (!data?.publicUrl) throw new Error('The image was uploaded but its public URL could not be created.');
      setProductForm((current) => ({ ...current, image: data.publicUrl }));
      setNotice({ type: 'success', message: 'Image uploaded. Finish the product details and save.' });
    } catch (error) {
      setNotice({
        type: 'error',
        message: /bucket|not found|policy/i.test(error?.message || '')
          ? 'Image uploads are not enabled yet. Run the storage section of supabase/marketplace-upgrade.sql, or paste an image URL below.'
          : error?.message || 'The image could not be uploaded. You can paste an image URL instead.'
      });
    } finally {
      setUploading(false);
    }
  };

  const uploadBusinessLogo = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setNotice({ type: 'error', message: 'Choose a JPG, PNG or WebP logo.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice({ type: 'error', message: 'Choose a logo smaller than 5 MB.' });
      return;
    }
    if (!userId) {
      setNotice({ type: 'error', message: 'Your account could not be identified. Reload and try again.' });
      return;
    }
    setUploading(true);
    setNotice({ type: '', message: '' });
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80);
      const path = `seller-logos/${userId}/${crypto.randomUUID()}-${safeName}`;
      const { error } = await supabase.storage
        .from('product-images')
        .upload(path, file, { cacheControl: '31536000', upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('product-images').getPublicUrl(path);
      if (!data?.publicUrl) throw new Error('The logo was uploaded but its public URL could not be created.');
      setStoreForm((current) => ({ ...current, logoUrl: data.publicUrl }));
      setNotice({ type: 'success', message: 'Logo uploaded. Save your business profile to publish it.' });
    } catch (error) {
      setNotice({ type: 'error', message: error?.message || 'The logo could not be uploaded. Paste an image URL instead.' });
    } finally {
      setUploading(false);
    }
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    if (saving || !supabase) return;
    setNotice({ type: '', message: '' });

    const name = productForm.name.trim();
    const description = productForm.description.trim();
    const image = productForm.image.trim();
    const price = Number(productForm.price);
    const stock = Number(productForm.stock);
    if (name.length < 2) {
      setNotice({ type: 'error', message: 'Enter a product name.' });
      return;
    }
    if (!productForm.categoryId) {
      setNotice({ type: 'error', message: 'Choose a food category.' });
      return;
    }
    if (!image) {
      setNotice({ type: 'error', message: 'Upload a product photo or paste an image URL.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setNotice({ type: 'error', message: 'Enter a price greater than zero.' });
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setNotice({ type: 'error', message: 'Enter a stock quantity of zero or more.' });
      return;
    }

    setSaving(true);
    try {
      if (productForm.sellerId) {
        const { error } = await supabase.rpc('update_seller_listing', {
          p_seller_id: Number(productForm.sellerId),
          p_price: Math.round(price),
          p_stock_quantity: Math.round(stock),
          p_note: productForm.note.trim(),
          p_is_active: canPublish ? Boolean(productForm.isActive) : false,
          p_name: name,
          p_description: description,
          p_image: image
        });
        if (error) throw error;
        setNotice({ type: 'success', message: 'Product updated.' });
      } else {
        const { error } = await supabase.rpc('create_seller_product', {
          p_name: name,
          p_category_id: productForm.categoryId,
          p_description: description,
          p_image: image,
          p_visual: VISUAL_BY_CATEGORY[productForm.categoryId] || 'rice',
          p_price: Math.round(price),
          p_stock_quantity: Math.round(stock),
          p_note: productForm.note.trim()
        });
        if (error) throw error;
        setNotice({
          type: 'success',
          message: canPublish
            ? 'Product added and published.'
            : 'Product saved as a draft. It will stay hidden until your store is approved.'
        });
      }
      setEditorOpen(false);
      await loadData();
      setTab('products');
    } catch (error) {
      setNotice({
        type: 'error',
        message: isMissingUpgrade(error)
          ? 'Product tools are not enabled yet. Ask the site owner to run supabase/marketplace-upgrade.sql.'
          : error?.message || 'The product could not be saved.'
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleListing = async (listing) => {
    if (!supabase) return;
    if (!canPublish) {
      setNotice({ type: 'error', message: 'Your store must be approved before products can be published.' });
      return;
    }
    setItemSavingId(String(listing.seller_id));
    setNotice({ type: '', message: '' });
    try {
      const { error } = await supabase.rpc('update_seller_listing', {
        p_seller_id: Number(listing.seller_id),
        p_price: Number(listing.price),
        p_stock_quantity: Number(listing.stock_quantity),
        p_note: listing.note || '',
        p_is_active: !listing.is_active,
        p_name: listing.name || '',
        p_description: listing.description || '',
        p_image: listing.image || ''
      });
      if (error) throw error;
      await loadData();
      setNotice({ type: 'success', message: listing.is_active ? 'Product hidden from the marketplace.' : 'Product is now live.' });
    } catch (error) {
      setNotice({ type: 'error', message: error?.message || 'The product could not be updated.' });
    } finally {
      setItemSavingId('');
    }
  };

  const deleteListing = async (listing) => {
    if (!supabase) return;
    const confirmed = window.confirm(`Delete “${listing.name}”? Listings with existing orders are archived instead of deleted.`);
    if (!confirmed) return;
    setItemSavingId(String(listing.seller_id));
    setNotice({ type: '', message: '' });
    try {
      const { data, error } = await supabase.rpc('delete_seller_listing', { p_seller_id: Number(listing.seller_id) });
      if (error) throw error;
      await loadData();
      setNotice({
        type: 'success',
        message: data?.status === 'archived'
          ? 'This listing has order history, so it was archived instead of deleted.'
          : 'Product deleted.'
      });
    } catch (error) {
      setNotice({ type: 'error', message: error?.message || 'The product could not be deleted.' });
    } finally {
      setItemSavingId('');
    }
  };

  const updateItemStatus = async (itemId, nextStatus) => {
    if (!supabase) return;
    setItemSavingId(itemId);
    setNotice({ type: '', message: '' });
    try {
      const { error } = await supabase.rpc('seller_update_order_item_status', {
        p_item_id: itemId,
        p_status: nextStatus
      });
      if (error) throw error;
      setOrders((current) => current.map((order) => ({
        ...order,
        items: (order.items || []).map((item) => item.id === itemId ? { ...item, seller_status: nextStatus } : item)
      })));
      setNotice({ type: 'success', message: 'Order item status updated.' });
    } catch (error) {
      setNotice({ type: 'error', message: error?.message || 'The order item could not be updated.' });
    } finally {
      setItemSavingId('');
    }
  };

  const saveBankAccount = async (event) => {
    event.preventDefault();
    if (bankSaving) return;
    setBankSaving(true);
    setNotice({ type: '', message: '' });
    try {
      const response = await fetch('/api/seller/bank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bankForm)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save bank details.');
      setBankAccount(data.bank || {});
      setNotice({ type: 'success', message: 'Bank account verified with Paystack and payout subaccount ready.' });
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Bank verification failed.' });
    } finally {
      setBankSaving(false);
    }
  };

  const confirmOrderQuote = async (order, accept) => {
    if (!supabase || quoteSavingId === order.id) return;
    setQuoteSavingId(order.id);
    setNotice({ type: '', message: '' });
    try {
      if (!accept) {
        const reason = window.prompt('Why can’t you fulfil this order?', 'Items or delivery unavailable');
        if (reason === null) return;
        const { error } = await supabase.rpc('decline_seller_order_quote', {
          p_order_id: order.id,
          p_note: reason
        });
        if (error) throw error;
        setNotice({ type: 'success', message: 'Order declined and cancelled.' });
      } else {
        const deliveryInput = Number(quoteDelivery[order.id] ?? order.quote?.delivery_fee ?? 0);
        if (!Number.isFinite(deliveryInput) || deliveryInput < 0) {
          throw new Error('Enter a valid delivery fee.');
        }
        const { data, error } = await supabase.rpc('confirm_seller_order_quote', {
          p_order_id: order.id,
          p_delivery_fee: deliveryInput,
          p_note: ''
        });
        if (error) throw error;
        setNotice({
          type: 'success',
          message: data?.ready_to_pay
            ? 'Quote confirmed. The customer can now pay through Paystack.'
            : 'Your quote is confirmed. Waiting for other sellers.'
        });
      }
      await loadData();
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Could not update the order quote.' });
    } finally {
      setQuoteSavingId('');
    }
  };

  const toggleStoreCategory = (category) => {
    setStoreForm((current) => ({
      ...current,
      foodCategories: current.foodCategories.includes(category)
        ? current.foodCategories.filter((item) => item !== category)
        : [...current.foodCategories, category]
    }));
  };

  const saveStoreProfile = async (event) => {
    event.preventDefault();
    if (!supabase || profileSaving) return;
    setNotice({ type: '', message: '' });

    if (storeForm.businessName.trim().length < 2) {
      setNotice({ type: 'error', message: 'Enter your business or shop name.' });
      return;
    }
    if (!isValidNigerianPhone(storeForm.phone)) {
      setNotice({ type: 'error', message: 'Enter a valid Nigerian phone number, for example 0803 123 4567 or +234 803 123 4567.' });
      return;
    }
    if (!storeForm.state || storeForm.city.trim().length < 2) {
      setNotice({ type: 'error', message: 'Select your state and enter your city.' });
      return;
    }
    if (storeForm.marketAddress.trim().length < 8) {
      setNotice({ type: 'error', message: 'Enter your market or shop address.' });
      return;
    }
    if (!storeForm.foodCategories.length) {
      setNotice({ type: 'error', message: 'Select at least one food category.' });
      return;
    }

    setProfileSaving(true);
    try {
      const { data, error } = await supabase
        .from('seller_profiles')
        .update({
          business_name: storeForm.businessName.trim(),
          seller_full_name: storeForm.sellerFullName.trim(),
          phone: normalizeNigerianPhone(storeForm.phone),
          whatsapp: storeForm.whatsapp.trim() ? normalizeNigerianPhone(storeForm.whatsapp) : '',
          logo_url: storeForm.logoUrl.trim(),
          state: storeForm.state,
          city: storeForm.city.trim(),
          market_address: storeForm.marketAddress.trim(),
          food_categories: storeForm.foodCategories,
          business_description: storeForm.businessDescription.trim()
        })
        .eq('user_id', userId)
        .select('user_id, business_name, seller_full_name, phone, whatsapp, logo_url, email, state, city, market_address, food_categories, business_description, status')
        .maybeSingle();
      if (error) throw error;
      if (data) setProfileData(data);
      setNotice({ type: 'success', message: 'Store profile updated.' });
      router.refresh();
    } catch (error) {
      setNotice({ type: 'error', message: error?.message || 'Your store profile could not be updated.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const markNotification = async (id) => {
    if (!supabase) return;
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).eq('user_id', userId);
    if (!error) {
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
    }
  };

  const markAllNotifications = async () => {
    if (!supabase) return;
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);
    if (!error) {
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })));
    }
  };

  const handleTab = (nextTab) => {
    setTab(nextTab);
    setNotice({ type: '', message: '' });
  };

  return (
    <main className="hb-customer-dashboard hb-seller-dashboard">
      <div className="hb-dashboard-shell hb-seller-shell">
        <aside className="hb-dashboard-sidebar" aria-label="Seller dashboard">
          <Link className="hb-dashboard-brand" href="/">
            <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
            <span>Harvest <strong>Basket</strong></span>
          </Link>

          <div className="hb-dashboard-side-profile">
            <span className="hb-dashboard-avatar"><Icon name="building" /></span>
            <span>
              <strong>{storeName}</strong>
              <small>Seller account</small>
            </span>
          </div>

          <nav className="hb-dashboard-nav" aria-label="Seller sections">
            <span className="hb-dashboard-nav-label">Seller workspace</span>
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'is-active' : ''}
                onClick={() => handleTab(item.id)}
              >
                <Icon name={item.icon} /> {item.label}
                {item.id === 'notifications' && notifications.some((notification) => !notification.read_at) ? (
                  <span className="hb-dashboard-nav-badge">{notifications.filter((notification) => !notification.read_at).length}</span>
                ) : null}
              </button>
            ))}
            <button className="hb-dashboard-logout" type="button" onClick={signOut} disabled={signingOut}>
              <Icon name="logout" /> {signingOut ? 'Signing out…' : 'Logout'}
            </button>
          </nav>

          <div className="hb-dashboard-sidebar-bottom">
            <Link href="/"><Icon name="arrow-right" /> Back to marketplace</Link>
          </div>
        </aside>

        <div className="hb-dashboard-content">
          <header className="hb-dashboard-mobile-head">
            <Link className="hb-dashboard-brand" href="/">
              <span className="hb-dashboard-brand-mark"><Icon name="sprout" /></span>
              <span>Harvest <strong>Basket</strong></span>
            </Link>
            <button className="hb-dashboard-mobile-signout" type="button" onClick={signOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </header>

          <nav className="hb-dashboard-mobile-nav" aria-label="Seller sections">
            {TABS.map((item) => (
              <button key={item.id} type="button" className={tab === item.id ? 'is-active' : ''} onClick={() => handleTab(item.id)}>
                <Icon name={item.icon} /> {item.label}
              </button>
            ))}
          </nav>

          <section className="hb-dashboard-page-heading">
            <div>
              <span className="hb-dashboard-overline">Seller dashboard</span>
              <h1>{storeName}</h1>
              <p>{tab === 'overview' ? 'Track your store, products and customer orders in one place.' : TABS.find((item) => item.id === tab)?.label}</p>
            </div>
            <span className={`hb-seller-status ${statusClass(status)}`}>{statusLabel(status)}</span>
          </section>

          <div className={`hb-auth-message ${status === 'active' ? 'is-success' : 'is-error'} hb-seller-status-note`} role="status">
            {statusMessage(status)}
          </div>

          {dataStatus.setupNeeded ? (
            <div className="hb-dashboard-alert hb-seller-setup-alert">
              <strong>Seller tools need a one-time database update</strong>
              <span>{dataStatus.error}</span>
            </div>
          ) : null}

          {notice.message ? (
            <p className={`hb-auth-message is-${notice.type} hb-dashboard-notice`} role={notice.type === 'error' ? 'alert' : 'status'}>
              {notice.message}
            </p>
          ) : null}

          {tab === 'overview' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-stat-grid" aria-label="Seller summary">
                <article>
                  <span className="hb-dashboard-stat-icon"><Icon name="package" /></span>
                  <span className="hb-dashboard-overline">Live products</span>
                  <strong>{activeListings.length}</strong>
                </article>
                <article>
                  <span className="hb-dashboard-stat-icon is-blue"><Icon name="cart" /></span>
                  <span className="hb-dashboard-overline">Orders</span>
                  <strong>{orders.length}</strong>
                </article>
                <article>
                  <span className="hb-dashboard-stat-icon is-amber"><Icon name="tag" /></span>
                  <span className="hb-dashboard-overline">Item sales</span>
                  <strong className="hb-seller-stat-text">{formatPrice(sellerSales)}</strong>
                </article>
                <article>
                  <span className="hb-dashboard-stat-icon is-pink"><Icon name="warning" /></span>
                  <span className="hb-dashboard-overline">Open items</span>
                  <strong>{openItems}</strong>
                </article>
                <article>
                  <span className="hb-dashboard-stat-icon is-amber"><Icon name="clock" /></span>
                  <span className="hb-dashboard-overline">Verifying payments</span>
                  <strong>{awaitingVerification}</strong>
                </article>
                <article>
                  <span className="hb-dashboard-stat-icon is-pink"><Icon name="warning" /></span>
                  <span className="hb-dashboard-overline">Failed payments</span>
                  <strong>{failedPayments}</strong>
                </article>
              </section>

              <div className="hb-dashboard-main-grid hb-seller-main-grid">
                <section className="hb-dashboard-panel">
                  <div className="hb-dashboard-panel-heading">
                    <div>
                      <span className="hb-dashboard-overline">Recent orders</span>
                      <h2>Customer activity</h2>
                      <p>Only items from your store are shown.</p>
                    </div>
                    <button type="button" onClick={() => handleTab('orders')}>View all</button>
                  </div>
                  {orders.length ? (
                    <div className="hb-dashboard-recent-list">
                      {orders.slice(0, 5).map((order) => (
                        <article key={order.id}>
                          <span className="hb-dashboard-recent-icon"><Icon name="package" /></span>
                          <span>
                            <strong>{order.order_number}</strong>
                            <small>{order.customer_name} · {formatDateTime(order.created_at) || 'Date unavailable'}</small>
                          </span>
                          <strong>{formatPrice(orderSellerSubtotal(order))}</strong>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="hb-dashboard-empty compact">
                      <span className="hb-dashboard-empty-icon"><Icon name="cart" /></span>
                      <h3>No orders yet</h3>
                      <p>Orders for your products will appear here.</p>
                    </div>
                  )}
                </section>

                <section className="hb-dashboard-panel">
                  <div className="hb-dashboard-panel-heading">
                    <div>
                      <span className="hb-dashboard-overline">Store readiness</span>
                      <h2>Next steps</h2>
                    </div>
                  </div>
                  <div className="hb-seller-checklist">
                    <div className={status === 'active' ? 'is-done' : ''}>
                      <span><Icon name={status === 'active' ? 'check' : 'clock'} /></span>
                      <div><strong>Store approval</strong><small>{statusLabel(status)}</small></div>
                    </div>
                    <div className={profileData?.market_address ? 'is-done' : ''}>
                      <span><Icon name={profileData?.market_address ? 'check' : 'building'} /></span>
                      <div><strong>Store profile</strong><small>{profileData?.market_address ? 'Address saved' : 'Add your address'}</small></div>
                    </div>
                    <div className={listings.length ? 'is-done' : ''}>
                      <span><Icon name={listings.length ? 'check' : 'package'} /></span>
                      <div><strong>Product listings</strong><small>{listings.length ? `${listings.length} product${listings.length === 1 ? '' : 's'}` : 'Add your first product'}</small></div>
                    </div>
                    <div className={lowStock.length ? '' : 'is-done'}>
                      <span><Icon name={lowStock.length ? 'warning' : 'check'} /></span>
                      <div><strong>Stock levels</strong><small>{lowStock.length ? `${lowStock.length} low-stock listing${lowStock.length === 1 ? '' : 's'}` : 'Stock looks healthy'}</small></div>
                    </div>
                  </div>
                  <div className="hb-seller-quick-actions">
                    <button type="button" className="hb-btn hb-btn-primary" onClick={openNewProduct}><Icon name="plus" /> Add product</button>
                    <button type="button" className="hb-btn hb-btn-outline" onClick={() => handleTab('store')}><Icon name="building" /> Edit store</button>
                  </div>
                </section>
              </div>
            </div>
          ) : null}

          {tab === 'reports' ? (
            <div className="hb-dashboard-section hb-reports">
              <section className="hb-dashboard-stat-grid" aria-label="Sales report summary">
                <article><span className="hb-dashboard-overline">Paid orders</span><strong>{salesReport.paidCount}</strong><small>{salesReport.totalOrders} total orders</small></article>
                <article><span className="hb-dashboard-overline">Items sold</span><strong>{salesReport.itemsSold}</strong></article>
                <article><span className="hb-dashboard-overline">Gross sales</span><strong className="hb-seller-stat-text">{formatPrice(salesReport.gross)}</strong></article>
                <article><span className="hb-dashboard-overline">Avg order</span><strong className="hb-seller-stat-text">{formatPrice(salesReport.average)}</strong></article>
                <article><span className="hb-dashboard-overline">Commission</span><strong className="hb-seller-stat-text">{formatPrice(salesReport.commission)}</strong></article>
                <article><span className="hb-dashboard-overline">Your earnings</span><strong className="hb-seller-stat-text">{formatPrice(salesReport.payout)}</strong></article>
              </section>

              <div className="hb-reports-grid">
                <section className="hb-dashboard-panel">
                  <div className="hb-dashboard-panel-heading">
                    <div>
                      <span className="hb-dashboard-overline"><Icon name="chart" /> Last 7 days</span>
                      <h2>Sales trend</h2>
                    </div>
                  </div>
                  <div className="hb-reports-bars">
                    {salesReport.days.map((day) => (
                      <div className="hb-reports-bar-col" key={day.key} title={`${day.label}: ${formatPrice(day.value)}`}>
                        <div className="hb-reports-bar-track">
                          <div className="hb-reports-bar" style={{ height: `${Math.max(day.value ? 6 : 2, Math.round((day.value / salesReport.maxDay) * 150))}px` }} />
                        </div>
                        <span>{day.label}</span>
                        <small>{day.value ? formatPrice(day.value) : '—'}</small>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="hb-dashboard-panel">
                  <div className="hb-dashboard-panel-heading">
                    <div>
                      <span className="hb-dashboard-overline"><Icon name="tag" /> Best sellers</span>
                      <h2>Top products</h2>
                    </div>
                  </div>
                  {salesReport.topProducts.length ? (
                    <ul className="hb-reports-top">
                      {salesReport.topProducts.map((product) => (
                        <li key={product.name}>
                          <span className="hb-reports-top-name">{product.name}</span>
                          <span className="hb-reports-top-meta">{product.qty} sold · {formatPrice(product.revenue)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hb-dashboard-muted">No paid sales yet. Paid orders will appear here.</p>
                  )}
                </section>
              </div>

              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline"><Icon name="percent" /> Payments</span>
                    <h2>Order payment mix</h2>
                    <p>Payment status is set by Paystack verification or an administrator — sellers cannot change it.</p>
                  </div>
                </div>
                <div className="hb-reports-status">
                  {Object.keys(salesReport.statusMix).length ? Object.entries(salesReport.statusMix).map(([status, count]) => (
                    <span key={status} className={`hb-order-status is-${status}`}>{status.replace(/_/g, ' ')} · {count}</span>
                  )) : <p className="hb-dashboard-muted">No orders yet.</p>}
                </div>
              </section>
            </div>
          ) : null}

          {tab === 'products' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Catalogue</span>
                    <h2>Your products</h2>
                    <p>{listings.length} listing{listings.length === 1 ? '' : 's'} · {activeListings.length} live · {lowStock.length} low stock</p>
                  </div>
                  <button type="button" className="hb-btn hb-btn-primary" onClick={openNewProduct} disabled={dataStatus.setupNeeded}>
                    <Icon name="plus" /> Add product
                  </button>
                </div>

                {dataStatus.loading ? <p className="hb-dashboard-muted">Loading your products…</p> : null}
                {!dataStatus.loading && !listings.length ? (
                  <div className="hb-dashboard-empty">
                    <span className="hb-dashboard-empty-icon"><Icon name="package" /></span>
                    <h3>No products yet</h3>
                    <p>Add your first food product. It will be published once your store is approved.</p>
                    <button type="button" className="hb-btn hb-btn-primary" onClick={openNewProduct} disabled={dataStatus.setupNeeded}>Add product</button>
                  </div>
                ) : null}

                {listings.length ? (
                  <div className="hb-seller-product-grid">
                    {listings.map((listing) => (
                      <article className="hb-seller-product" key={listing.seller_id}>
                        <div className="hb-seller-product-media">
                          {listing.image ? <img src={listing.image} alt="" loading="lazy" /> : <span><Icon name="package" /></span>}
                          <span className={`hb-seller-product-badge${listing.is_active ? ' is-live' : ''}`}>
                            {listing.is_active ? 'Live' : 'Draft'}
                          </span>
                        </div>
                        <div className="hb-seller-product-body">
                          <span className="hb-dashboard-overline">{listing.category_label || 'Foodstuff'}</span>
                          <h3>{listing.name}</h3>
                          <div className="hb-seller-product-meta">
                            <strong>{formatPrice(listing.price)}</strong>
                            <span className={Number(listing.stock_quantity) <= 5 ? 'is-low' : ''}>{listing.stock_quantity} in stock</span>
                          </div>
                          {listing.note ? <p>{listing.note}</p> : null}
                          <div className="hb-seller-product-actions">
                            <button type="button" onClick={() => openEditProduct(listing)}><Icon name="settings" /> Edit</button>
                            <button type="button" onClick={() => toggleListing(listing)} disabled={itemSavingId === String(listing.seller_id)}>
                              <Icon name={listing.is_active ? 'eye-off' : 'eye'} /> {listing.is_active ? 'Hide' : 'Publish'}
                            </button>
                            <button type="button" className="is-danger" onClick={() => deleteListing(listing)} disabled={itemSavingId === String(listing.seller_id)}>
                              <Icon name="trash" /> Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}

          {tab === 'orders' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Fulfilment</span>
                    <h2>Customer orders</h2>
                    <p>Update the status of your items as you prepare them.</p>
                  </div>
                </div>

                {dataStatus.loading ? <p className="hb-dashboard-muted">Loading orders…</p> : null}
                {!dataStatus.loading && !orders.length ? (
                  <div className="hb-dashboard-empty">
                    <span className="hb-dashboard-empty-icon"><Icon name="cart" /></span>
                    <h3>No customer orders yet</h3>
                    <p>When a customer orders one of your products, the order will appear here.</p>
                  </div>
                ) : null}

                {orders.length ? (
                  <div className="hb-dashboard-order-list">
                    {orders.map((order) => (
                      <article className="hb-dashboard-order" key={order.id}>
                        <div className="hb-dashboard-order-head">
                          <div>
                            <strong>{order.order_number}</strong>
                            <small>{formatDateTime(order.created_at) || 'Date unavailable'}</small>
                          </div>
                          <span className={`hb-order-status is-${order.status}`}>{order.status}</span>
                        </div>

                        <div className="hb-seller-order-customer">
                          <span><Icon name="user" /> {order.customer_name}</span>
                          <a href={`tel:${order.customer_phone}`}><Icon name="phone" /> {order.customer_phone}</a>
                          <a href={`mailto:${order.customer_email}`}><Icon name="mail" /> {order.customer_email}</a>
                          <span><Icon name="map-pin" /> {order.delivery_address}</span>
                        </div>

                        <div className="hb-dashboard-order-items">
                          {(order.items || []).map((item) => (
                            <div className="hb-dashboard-order-item hb-seller-order-item" key={item.id}>
                              <span>
                                <strong>{item.product_name}</strong>
                                <small>{item.quantity} × {formatPrice(item.unit_price)}</small>
                              </span>
                              <span className="hb-seller-item-actions">
                                <strong>{formatPrice(item.line_total)}</strong>
                                <select
                                  value={item.seller_status || 'new'}
                                  onChange={(event) => updateItemStatus(item.id, event.target.value)}
                                  disabled={itemSavingId === item.id || status === 'suspended'}
                                  aria-label={`Fulfilment status for ${item.product_name}`}
                                >
                                  {ITEM_STATUSES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                                </select>
                              </span>
                            </div>
                          ))}
                        </div>

                        <details className="hb-dashboard-order-details">
                          <summary>Order tracking</summary>
                          <OrderTracking
                            orderId={order.id}
                            status={order.status}
                            paymentStatus={order.payment_status}
                            trackingNumber={order.tracking_number}
                            carrier={order.carrier}
                            refundRequestedAt={order.refund_requested_at}
                            refundReason={order.refund_reason}
                            showRefund={false}
                          />
                        </details>

                        {order.checkout_mode === 'buy_now' ? (
                          <div className="hb-seller-quote-form hb-seller-locked-note">
                            <span className="hb-dashboard-overline"><Icon name="lock" /> Instant Buy Now · amount locked</span>
                            <p>
                              Price and delivery fee were fixed when the customer generated the payment link, and payment is collected online.
                              You cannot change the payment amount or status — update the item preparation status above instead.
                            </p>
                          </div>
                        ) : null}

                        {order.checkout_mode !== 'buy_now' && (order.payment_status || '').match(/^(unpaid|awaiting_seller|ready_to_pay)$/) && !['cancelled', 'rejected', 'fulfilled', 'completed'].includes(order.status) ? (
                          <div className="hb-seller-quote-form">
                            <span className="hb-dashboard-overline">
                              Confirm availability, price & delivery before customer pays
                            </span>
                            <div className="hb-seller-quote-actions">
                              <label>
                                Delivery fee (₦)
                                <input
                                  type="number"
                                  min="0"
                                  max="1000000"
                                  step="1"
                                  value={quoteDelivery[order.id] ?? order.quote?.delivery_fee ?? 0}
                                  onChange={(event) => setQuoteDelivery((current) => ({ ...current, [order.id]: event.target.value }))}
                                />
                              </label>
                              <button
                                type="button"
                                className="hb-btn hb-btn-primary"
                                disabled={quoteSavingId === order.id || status === 'suspended'}
                                onClick={() => confirmOrderQuote(order, true)}
                              >
                                {order.quote?.status === 'confirmed' ? 'Update quote' : 'Confirm quote'}
                              </button>
                              <button
                                type="button"
                                className="hb-btn hb-btn-outline"
                                disabled={quoteSavingId === order.id || status === 'suspended'}
                                onClick={() => confirmOrderQuote(order, false)}
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ) : null}

                        <div className="hb-dashboard-order-total">
                          <span>Your item total</span>
                          <strong>{formatPrice(orderSellerSubtotal(order))}</strong>
                          <span>Commission deducted</span>
                          <strong>- {formatPrice(orderSellerCommission(order))}</strong>
                          <span>Delivery charge (yours)</span>
                          <strong>{formatPrice(order.quote?.delivery_fee || 0)}</strong>
                          <span>Amount to receive</span>
                          <strong>{formatPrice(orderSellerPayout(order))}</strong>
                          <span>Payment</span>
                          <strong className={`hb-order-status is-${order.payment_status || 'unpaid'}`}>{paymentStatusLabel(order)}</strong>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}

          {tab === 'messages' ? (
            <div className="hb-dashboard-section">
              <ConversationInbox mode="seller" userId={userId} />
            </div>
          ) : null}

          {tab === 'wallet' ? <SellerWallet userId={userId} /> : null}

          {tab === 'notifications' ? (
            <NotificationList
              notifications={notifications}
              onMarkRead={markNotification}
              onMarkAll={markAllNotifications}
            />
          ) : null}

          {tab === 'store' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel hb-dashboard-form-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Store profile</span>
                    <h2>Business details</h2>
                    <p>Customers see your store name and location on your product listings.</p>
                  </div>
                </div>

                <form className="hb-dashboard-form" onSubmit={saveStoreProfile} noValidate>
                  <div className="hb-seller-logo-field">
                    <span className="hb-seller-logo-preview">
                      {storeForm.logoUrl
                        ? <img src={storeForm.logoUrl} alt={`${storeForm.businessName || 'Business'} logo preview`} />
                        : <Icon name="building" />}
                    </span>
                    <div className="hb-seller-logo-controls">
                      <strong>Business logo</strong>
                      <small>JPG, PNG or WebP up to 5 MB, or paste an image URL. Shown on your public seller card.</small>
                      <div className="hb-seller-logo-actions">
                        <label className="hb-btn hb-btn-outline hb-btn-sm hb-seller-file-btn">
                          <Icon name="upload" /> {uploading ? 'Uploading…' : 'Upload logo'}
                          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadBusinessLogo(event.target.files?.[0])} disabled={uploading} />
                        </label>
                      </div>
                      <input name="logoUrl" type="url" maxLength={500} value={storeForm.logoUrl} onChange={(event) => setStoreForm((current) => ({ ...current, logoUrl: event.target.value }))} placeholder="https://…/logo.png" aria-label="Business logo image URL" />
                    </div>
                  </div>
                  <label>
                    Business or shop name
                    <input name="businessName" maxLength={160} required value={storeForm.businessName} onChange={(event) => setStoreForm((current) => ({ ...current, businessName: event.target.value }))} />
                  </label>
                  <label>
                    Seller full name
                    <input name="sellerFullName" maxLength={120} required value={storeForm.sellerFullName} onChange={(event) => setStoreForm((current) => ({ ...current, sellerFullName: event.target.value }))} />
                  </label>
                  <div className="hb-seller-form-grid">
                    <label>
                      Phone number
                      <input name="phone" type="tel" inputMode="tel" required value={storeForm.phone} onChange={(event) => setStoreForm((current) => ({ ...current, phone: event.target.value }))} placeholder="0803 123 4567" />
                    </label>
                    <label>
                      Account email
                      <input value={profileData?.email || email || ''} readOnly />
                      <small>Contact support to change your sign-in email.</small>
                    </label>
                    <label>
                      WhatsApp number
                      <input name="whatsapp" type="tel" inputMode="tel" value={storeForm.whatsapp} onChange={(event) => setStoreForm((current) => ({ ...current, whatsapp: event.target.value }))} placeholder="0803 123 4567" />
                      <small>Shown to customers on your product and order pages.</small>
                    </label>
                    <label>
                      State
                      <select name="state" required value={storeForm.state} onChange={(event) => setStoreForm((current) => ({ ...current, state: event.target.value }))}>
                        <option value="">Select a state</option>
                        {NIGERIAN_STATES.map((state) => <option key={state} value={state}>{state}</option>)}
                      </select>
                    </label>
                    <label>
                      City
                      <input name="city" maxLength={100} required value={storeForm.city} onChange={(event) => setStoreForm((current) => ({ ...current, city: event.target.value }))} />
                    </label>
                  </div>
                  <label>
                    Market or shop address
                    <input name="marketAddress" maxLength={300} required value={storeForm.marketAddress} onChange={(event) => setStoreForm((current) => ({ ...current, marketAddress: event.target.value }))} />
                  </label>
                  <fieldset className="hb-setup-fieldset">
                    <legend>Food categories sold</legend>
                    <div className="hb-setup-categories">
                      {SELLER_CATEGORY_OPTIONS.map((category) => {
                        const checked = storeForm.foodCategories.includes(category);
                        return (
                          <label key={category} className={`hb-setup-category${checked ? ' is-selected' : ''}`}>
                            <input type="checkbox" checked={checked} onChange={() => toggleStoreCategory(category)} />
                            <span>{category}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <label>
                    Short business description
                    <textarea name="businessDescription" rows={4} maxLength={1000} value={storeForm.businessDescription} onChange={(event) => setStoreForm((current) => ({ ...current, businessDescription: event.target.value }))} />
                    <small>{storeForm.businessDescription.length}/1000 characters</small>
                  </label>
                  <div className="hb-dashboard-form-actions">
                    <button className="hb-btn hb-btn-primary" type="submit" disabled={profileSaving}>
                      {profileSaving ? 'Saving…' : 'Save store profile'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          ) : null}

          {tab === 'payments' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel hb-dashboard-form-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline"><Icon name="lock" /> Paystack payouts</span>
                    <h2>Your settlement bank account</h2>
                    <p>Customers never see these details. We verify your account name with Paystack and create your split-payment subaccount.</p>
                  </div>
                </div>

                {bankAccount.paystack_subaccount_code ? (
                  <div className="hb-seller-bank-summary">
                    <span><Icon name="check" /> Verified: <strong>{bankAccount.account_name}</strong> · {bankAccount.bank_name} · {bankAccount.account_number}</span>
                    <small>Paystack subaccount: {bankAccount.paystack_subaccount_code}</small>
                  </div>
                ) : null}

                <form className="hb-dashboard-form" onSubmit={saveBankAccount}>
                  <label>
                    Bank
                    <select
                      required
                      value={bankForm.bank_code}
                      onChange={(event) => setBankForm((current) => ({ ...current, bank_code: event.target.value }))}
                    >
                      <option value="">Select your bank</option>
                      {banks.map((bank) => <option key={bank.code} value={bank.code}>{bank.name}</option>)}
                    </select>
                  </label>
                  <label>
                    10-digit account number
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      required
                      value={bankForm.account_number}
                      onChange={(event) => setBankForm((current) => ({ ...current, account_number: event.target.value.replace(/\D/g, '').slice(0, 10) }))}
                    />
                  </label>
                  <button className="hb-btn hb-btn-primary" type="submit" disabled={bankSaving}>
                    {bankSaving ? 'Verifying with Paystack…' : 'Verify account & save payout details'}
                  </button>
                  <p className="hb-dashboard-muted">
                    Only you can edit your bank details. Changes are recorded in the platform audit log.
                  </p>
                </form>
              </section>
            </div>
          ) : null}

          {tab === 'settings' ? (
            <div className="hb-dashboard-section">
              <section className="hb-dashboard-panel">
                <div className="hb-dashboard-panel-heading">
                  <div>
                    <span className="hb-dashboard-overline">Account</span>
                    <h2>Seller settings</h2>
                  </div>
                </div>
                <div className="hb-seller-details">
                  <div><span>Account email</span><strong>{profileData?.email || email || '—'}</strong></div>
                  <div><span>Account type</span><strong>Seller</strong></div>
                  <div><span>Store status</span><strong>{statusLabel(status)}</strong></div>
                  <div><span>Account ID</span><strong className="hb-mono">{userId || '—'}</strong></div>
                </div>
                <div className="hb-seller-settings-actions">
                  <Link className="hb-btn hb-btn-outline" href="/account/forgot-password"><Icon name="lock" /> Change password</Link>
                  <Link className="hb-btn hb-btn-outline" href="/contact"><Icon name="headset" /> Contact support</Link>
                  <button className="hb-btn hb-btn-outline is-danger" type="button" onClick={signOut} disabled={signingOut}>
                    <Icon name="logout" /> {signingOut ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
              </section>
            </div>
          ) : null}

          {editorOpen ? (
            <div className="hb-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditorOpen(false); }}>
              <section className="hb-modal hb-seller-product-modal" role="dialog" aria-modal="true" aria-labelledby="hb-product-editor-title">
                <div className="hb-modal-head">
                  <div>
                    <span className="hb-dashboard-overline">Catalogue</span>
                    <h2 id="hb-product-editor-title">{productForm.sellerId ? 'Edit product' : 'Add a product'}</h2>
                  </div>
                  <button type="button" onClick={() => setEditorOpen(false)} aria-label="Close product editor"><Icon name="close" /></button>
                </div>

                <form className="hb-dashboard-form" onSubmit={saveProduct} noValidate>
                  <label>
                    Product name
                    <input name="name" maxLength={160} required value={productForm.name} onChange={updateProduct} placeholder="e.g. Long grain rice 10kg" />
                  </label>
                  <label>
                    Food category
                    <select name="categoryId" required value={productForm.categoryId} onChange={updateProduct}>
                      <option value="">Select a category</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                    </select>
                  </label>
                  <label>
                    Description
                    <textarea name="description" rows={4} maxLength={2000} value={productForm.description} onChange={updateProduct} placeholder="Describe the product, size and quality." />
                  </label>
                  <div className="hb-seller-image-field">
                    <span className="hb-seller-image-preview">
                      {productForm.image ? <img src={productForm.image} alt="Product preview" /> : <Icon name="upload" />}
                    </span>
                    <div>
                      <strong>Product photo</strong>
                      <small>Upload a JPG, PNG or WebP image up to 5 MB, or paste an image URL.</small>
                      <div className="hb-seller-image-actions">
                        <label className="hb-btn hb-btn-outline hb-seller-file-btn">
                          <Icon name="upload" /> {uploading ? 'Uploading…' : 'Upload image'}
                          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} disabled={uploading} />
                        </label>
                      </div>
                    </div>
                  </div>
                  <label>
                    Image URL
                    <input name="image" type="url" maxLength={1000} required value={productForm.image} onChange={updateProduct} placeholder="https://..." />
                  </label>
                  <div className="hb-seller-form-grid">
                    <label>
                      Price (₦)
                      <input name="price" type="number" min="1" max="100000000" step="1" required value={productForm.price} onChange={updateProduct} />
                    </label>
                    <label>
                      Stock quantity
                      <input name="stock" type="number" min="0" max="1000000" step="1" required value={productForm.stock} onChange={updateProduct} />
                    </label>
                  </div>
                  <label>
                    Listing note <span>Optional</span>
                    <input name="note" maxLength={300} value={productForm.note} onChange={updateProduct} placeholder="e.g. Sold per bag" />
                  </label>
                  {productForm.sellerId ? (
                    <label className="hb-auth-check">
                      <input
                        type="checkbox"
                        checked={productForm.isActive}
                        onChange={(event) => setProductForm((current) => ({ ...current, isActive: event.target.checked }))}
                        disabled={!canPublish}
                      />
                      <span>Publish this product now{canPublish ? '' : ' (available after approval)'}</span>
                    </label>
                  ) : (
                    <p className="hb-seller-form-hint">
                      <Icon name="info" /> {canPublish ? 'This product will be published immediately.' : 'This product will be saved as a draft until your store is approved.'}
                    </p>
                  )}

                  {notice.message ? (
                    <p className={`hb-auth-message is-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.message}</p>
                  ) : null}

                  <div className="hb-dashboard-form-actions">
                    <button className="hb-btn hb-btn-primary" type="submit" disabled={saving || uploading}>
                      {saving ? 'Saving…' : productForm.sellerId ? 'Save changes' : 'Add product'}
                    </button>
                    <button className="hb-btn hb-btn-outline" type="button" onClick={() => setEditorOpen(false)}>Cancel</button>
                  </div>
                </form>
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
