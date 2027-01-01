'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './Icons';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { formatDateTime, formatPrice, lowestPrice } from '../lib/format';
import AdminAnalyticsPro from './admin/AdminAnalyticsPro';

const visuals = [
  'rice', 'beans', 'maize', 'tomato', 'yam', 'pepper', 'banana',
  'oil', 'spice', 'noodles', 'bread', 'milk', 'meat', 'fish', 'egg', 'drink'
];

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'analytics', label: 'Analytics & reports', icon: 'chart' },
  { id: 'sellers', label: 'Sellers', icon: 'building' },
  { id: 'buyers', label: 'Buyers', icon: 'user' },
  { id: 'orders', label: 'Orders', icon: 'cart' },
  { id: 'catalogue', label: 'Catalogue', icon: 'basket' },
  { id: 'feedback', label: 'Reviews & support', icon: 'headset' },
  { id: 'settings', label: 'Site settings', icon: 'settings' }
];

const SETTING_FIELDS = [
  { key: 'contact_email', label: 'Support email', placeholder: 'support@example.com', type: 'email' },
  { key: 'contact_phone', label: 'Support phone', placeholder: '0803 123 4567', type: 'tel' },
  { key: 'whatsapp_number', label: 'WhatsApp number', placeholder: '2348031234567', type: 'tel' },
  { key: 'support_hours', label: 'Support hours', placeholder: 'Mon–Sat, 9am–5pm' },
  { key: 'business_address', label: 'Business address', placeholder: 'Market, city, state' },
  { key: 'instagram_url', label: 'Instagram URL', placeholder: 'https://instagram.com/...', type: 'url' },
  { key: 'facebook_url', label: 'Facebook URL', placeholder: 'https://facebook.com/...', type: 'url' },
  { key: 'x_url', label: 'X (Twitter) URL', placeholder: 'https://x.com/...', type: 'url' }
];

const SELLER_STATUSES = [
  { value: 'pending_verification', label: 'Pending review' },
  { value: 'active', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' }
];

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'rejected'];

function normalizeOrderStatus(status) {
  return status === 'fulfilled' ? 'completed' : status;
}

function whatsappLink(phone, message) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  const international = digits.startsWith('0')
    ? `234${digits.slice(1)}`
    : digits.startsWith('234')
      ? digits
      : digits.length === 10
        ? `234${digits}`
        : digits;
  return `https://wa.me/${international}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

const emptySeller = () => ({ id: null, shop: '', location: '', note: '', price: '' });

function blankForm(categories) {
  return {
    id: null,
    name: '',
    category_id: categories[0]?.id || '',
    visual: 'rice',
    shop: '',
    location: '',
    was: '',
    image: '',
    tags: '',
    sellers: [emptySeller()]
  };
}

function formFromProduct(product) {
  return {
    id: product.id,
    name: product.name || '',
    category_id: product.category_id || '',
    visual: product.visual || 'rice',
    shop: product.shop || '',
    location: product.location || '',
    was: product.was || '',
    image: product.image || '',
    tags: (product.tags || []).join(', '),
    sellers: product.sellers.length
      ? product.sellers.map((seller) => ({
          id: seller.id,
          shop: seller.shop || '',
          location: seller.location || '',
          note: seller.note || '',
          price: seller.price || ''
        }))
      : [emptySeller()]
  };
}

function cleanSellers(rows) {
  return rows
    .map((row) => ({
      id: row.id || null,
      shop: (row.shop || '').trim(),
      location: (row.location || '').trim(),
      note: (row.note || '').trim(),
      price: Number(row.price)
    }))
    .filter((row) => row.shop && row.location && Number.isFinite(row.price) && row.price > 0);
}

function sellersForState(productId, rows) {
  return rows.map((row, index) => ({
    id: row.id || `temp-${index}`,
    product_id: productId,
    shop: row.shop,
    location: row.location,
    note: row.note,
    price: row.price,
    sort_order: index + 1
  }));
}

function isMissingUpgrade(error) {
  return Boolean(error && (
    ['PGRST202', 'PGRST205', '42883', '42P01'].includes(error.code)
    || /schema cache|does not exist|could not find the function/i.test(error.message || '')
  ));
}

function sellerStatusLabel(status) {
  return SELLER_STATUSES.find((item) => item.value === status)?.label || 'Pending review';
}

function statusClass(status) {
  if (['active', 'approved', 'fulfilled', 'completed', 'delivered'].includes(status)) return 'is-success';
  if (['suspended', 'rejected', 'cancelled'].includes(status)) return 'is-danger';
  if (['pending', 'pending_verification', 'confirmed', 'processing', 'shipped'].includes(status)) return 'is-pending';
  return '';
}

function categorySlug(label) {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
}

export default function AdminDashboard({ userEmail, categories, initialProducts, testimonialCount }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tab, setTab] = useState('overview');
  const [navOpen, setNavOpen] = useState(false);
  const [orderQuery, setOrderQuery] = useState('');
  const [products, setProducts] = useState(initialProducts);
  const [categoryList, setCategoryList] = useState(categories || []);
  const [form, setForm] = useState(() => blankForm(categories));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [listQuery, setListQuery] = useState('');
  const [categoryForm, setCategoryForm] = useState({ id: '', label: '', sort_order: '', icon: 'basket', description: '' });
  const [categorySaving, setCategorySaving] = useState(false);
  const [ops, setOps] = useState({
    sellers: [],
    customers: [],
    orders: [],
    feedback: [],
    submissions: [],
    settings: {},
    loading: true,
    error: '',
    setupNeeded: false
  });
  const [settingsForm, setSettingsForm] = useState({});
  const [opsBusyId, setOpsBusyId] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState({});
  const [feedbackFilter, setFeedbackFilter] = useState('all');
  const [settingsSaving, setSettingsSaving] = useState(false);

  const sellerCount = products.reduce((total, product) => total + product.sellers.length, 0);
  const editing = Boolean(form.id);

  const loadOperations = async () => {
    if (!supabase) return;
    setOps((current) => ({ ...current, loading: true, error: '', setupNeeded: false }));
    const [sellerResult, customerResult, orderResult, feedbackResult, settingsResult] = await Promise.all([
      supabase.rpc('admin_list_sellers'),
      supabase.rpc('admin_list_customers'),
      supabase.rpc('admin_list_orders'),
      supabase.rpc('admin_list_feedback'),
      supabase.rpc('admin_get_settings')
    ]);

    const missing = [sellerResult.error, customerResult.error, orderResult.error, feedbackResult.error, settingsResult.error].find(isMissingUpgrade);
    if (missing) {
      setOps({
        sellers: [], customers: [], orders: [], feedback: [], submissions: [], settings: {},
        loading: false,
        error: 'Seller, buyer, order and support tools are not enabled yet. Run supabase/marketplace-upgrade.sql in Supabase, then reload this page.',
        setupNeeded: true
      });
      return;
    }

    const failure = [sellerResult.error, customerResult.error, orderResult.error, feedbackResult.error, settingsResult.error].find(Boolean);
    if (failure) {
      setOps((current) => ({ ...current, loading: false, error: failure.message || 'Operations data could not be loaded.' }));
      return;
    }

    let submissions = [];
    try {
      const submissionResponse = await fetch('/api/admin/bank-transfer', { cache: 'no-store' });
      if (submissionResponse.ok) {
        const submissionData = await submissionResponse.json();
        submissions = Array.isArray(submissionData.submissions) ? submissionData.submissions : [];
      }
    } catch {
      // Payment proof panel is optional in the admin dashboard; full history remains on /admin/payments.
    }

    const nextSettings = settingsResult.data && typeof settingsResult.data === 'object' ? settingsResult.data : {};
    setOps({
      sellers: Array.isArray(sellerResult.data) ? sellerResult.data : [],
      customers: Array.isArray(customerResult.data) ? customerResult.data : [],
      orders: Array.isArray(orderResult.data) ? orderResult.data : [],
      feedback: Array.isArray(feedbackResult.data) ? feedbackResult.data : [],
      submissions,
      settings: nextSettings,
      loading: false,
      error: '',
      setupNeeded: false
    });
    setSettingsForm((current) => {
      const next = {};
      for (const field of SETTING_FIELDS) next[field.key] = current[field.key] ?? nextSettings[field.key] ?? '';
      return next;
    });
  };

  useEffect(() => {
    loadOperations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  const categoryLabel = (id) => categoryList.find((category) => category.id === id)?.label || id;

  const filteredProducts = useMemo(() => {
    const needle = listQuery.trim().toLowerCase();
    if (!needle) return products;
    return products.filter((product) => [
      product.name,
      categoryLabel(product.category_id),
      product.shop,
      product.location,
      ...(product.tags || [])
    ].join(' ').toLowerCase().includes(needle));
  }, [products, listQuery, categoryList]);

  const filteredFeedback = useMemo(() => {
    if (feedbackFilter === 'all') return ops.feedback;
    return ops.feedback.filter((item) => item.feedback_type === feedbackFilter);
  }, [ops.feedback, feedbackFilter]);

  const setField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const setSellerField = (index, name, value) => {
    setForm((current) => ({
      ...current,
      sellers: current.sellers.map((seller, sellerIndex) =>
        sellerIndex === index ? { ...seller, [name]: value } : seller
      )
    }));
  };

  const addSeller = () => {
    setForm((current) => ({ ...current, sellers: [...current.sellers, emptySeller()] }));
  };

  const removeSeller = (index) => {
    setForm((current) => ({
      ...current,
      sellers: current.sellers.filter((_, sellerIndex) => sellerIndex !== index)
    }));
  };

  const resetForm = () => setForm(blankForm(categoryList));

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setNavOpen(false);
    setMessage('');
    setError('');
  };

  const replaceSellers = async (productId, rows, originalSellers) => {
    const keptIds = new Set(rows.filter((row) => row.id).map((row) => row.id));
    const removedIds = originalSellers
      .filter((seller) => !keptIds.has(seller.id))
      .map((seller) => seller.id);

    if (removedIds.length) {
      const { error: deleteError } = await supabase.from('sellers').delete().in('id', removedIds);
      if (deleteError) throw deleteError;
    }

    let order = 1;
    for (const row of rows.filter((item) => item.id)) {
      const { error: updateError } = await supabase
        .from('sellers')
        .update({
          shop: row.shop,
          location: row.location,
          note: row.note,
          price: row.price,
          sort_order: order
        })
        .eq('id', row.id);
      if (updateError) throw updateError;
      order += 1;
    }

    const inserts = rows
      .filter((row) => !row.id)
      .map((row) => ({
        product_id: productId,
        shop: row.shop,
        location: row.location,
        note: row.note,
        price: row.price,
        sort_order: order++
      }));

    if (inserts.length) {
      const { error: insertError } = await supabase.from('sellers').insert(inserts);
      if (insertError) throw insertError;
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const rows = cleanSellers(form.sellers);
    if (!form.name.trim() || !form.category_id || rows.length === 0) {
      setError('Add a product name, category and at least one complete seller row.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      category_id: form.category_id,
      visual: form.visual,
      shop: rows[0].shop,
      location: rows[0].location,
      was: Number(form.was) || 0,
      image: form.image.trim(),
      tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
    };

    setSaving(true);

    try {
      if (editing) {
        const { data: product, error: updateError } = await supabase
          .from('products')
          .update(payload)
          .eq('id', form.id)
          .select()
          .single();
        if (updateError) throw updateError;

        const original = products.find((productItem) => productItem.id === form.id);
        await replaceSellers(form.id, rows, original?.sellers || []);

        setProducts((current) =>
          current.map((productItem) =>
            productItem.id === form.id
              ? { ...product, sellers: sellersForState(form.id, rows) }
              : productItem
          )
        );
        setMessage('Product updated successfully.');
      } else {
        const { data: product, error: insertError } = await supabase
          .from('products')
          .insert({ ...payload, sort_order: products.length + 1 })
          .select()
          .single();
        if (insertError) throw insertError;

        await replaceSellers(product.id, rows, []);

        setProducts((current) => [
          ...current,
          { ...product, sellers: sellersForState(product.id, rows) }
        ]);
        setMessage('Product added successfully.');
      }

      resetForm();
      router.refresh();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the product. Check your Supabase permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (product) => {
    setForm(formFromProduct(product));
    setError('');
    setMessage('');
    document.getElementById('admin-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}" and its seller rows?`)) return;
    setError('');
    setMessage('');

    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setProducts((current) => current.filter((item) => item.id !== product.id));
    if (editing && form.id === product.id) resetForm();
    setMessage('Product deleted.');
    router.refresh();
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  };

  const editCategory = (category) => {
    setCategoryForm({
      id: category.id,
      label: category.label || '',
      sort_order: String(category.sort_order ?? ''),
      icon: category.icon || 'basket',
      description: category.description || ''
    });
    document.getElementById('admin-category-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    if (!supabase || categorySaving) return;
    setError('');
    setMessage('');
    const label = categoryForm.label.trim();
    if (label.length < 2) {
      setError('Enter a category name with at least 2 characters.');
      return;
    }
    const id = categoryForm.id || categorySlug(label);
    if (id.length < 2) {
      setError('Enter a category name that can be used as an identifier.');
      return;
    }
    if (!categoryForm.id && categoryList.some((category) => category.id === id)) {
      setError('A category with that name already exists. Edit the existing category instead.');
      return;
    }

    setCategorySaving(true);
    try {
      if (categoryForm.id) {
        const { error: updateError } = await supabase
          .from('categories')
          .update({
            label,
            icon: categoryForm.icon || 'basket',
            description: categoryForm.description.trim(),
            sort_order: Number(categoryForm.sort_order) || 0
          })
          .eq('id', categoryForm.id);
        if (updateError) throw updateError;
        setCategoryList((current) => current.map((category) => category.id === categoryForm.id
          ? { ...category, label, icon: categoryForm.icon || 'basket', description: categoryForm.description.trim(), sort_order: Number(categoryForm.sort_order) || 0 }
          : category));
        setMessage('Category updated.');
      } else {
        const nextOrder = Number(categoryForm.sort_order) || categoryList.length + 1;
        const { data, error: insertError } = await supabase
          .from('categories')
          .insert({
            id,
            label,
            icon: categoryForm.icon || 'basket',
            description: categoryForm.description.trim(),
            sort_order: nextOrder
          })
          .select()
          .single();
        if (insertError) throw insertError;
        setCategoryList((current) => [...current, data]);
        setMessage('Category added.');
      }
      setCategoryForm({ id: '', label: '', sort_order: '', icon: 'basket', description: '' });
      router.refresh();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the category.');
    } finally {
      setCategorySaving(false);
    }
  };

  const deleteCategory = async (category) => {
    if (!supabase) return;
    const count = products.filter((product) => product.category_id === category.id).length;
    if (count > 0) {
      setError(`"${category.label}" is used by ${count} product${count === 1 ? '' : 's'}. Move those products to another category before deleting it.`);
      return;
    }
    if (!window.confirm(`Delete the category "${category.label}"?`)) return;
    setError('');
    setMessage('');
    const { error: deleteError } = await supabase.from('categories').delete().eq('id', category.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    setCategoryList((current) => current.filter((item) => item.id !== category.id));
    if (form.category_id === category.id) setForm((current) => ({ ...current, category_id: '' }));
    setMessage('Category deleted.');
    router.refresh();
  };

  const updateSellerStatus = async (seller, nextStatus) => {
    if (!supabase || opsBusyId) return;
    setOpsBusyId(`seller:${seller.user_id}`);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await supabase.rpc('admin_set_seller_status', {
        p_user_id: seller.user_id,
        p_status: nextStatus
      });
      if (updateError) throw updateError;
      setOps((current) => ({
        ...current,
        sellers: current.sellers.map((item) => item.user_id === seller.user_id ? { ...item, status: nextStatus } : item)
      }));
      setMessage(`Seller status updated to ${sellerStatusLabel(nextStatus)}.`);
    } catch (updateError) {
      setError(updateError.message || 'The seller status could not be updated.');
    } finally {
      setOpsBusyId('');
    }
  };

  const updateCustomerStatus = async (customer, nextStatus) => {
    if (!supabase || opsBusyId) return;
    const reason = nextStatus === 'active'
      ? ''
      : (window.prompt(`Reason to ${nextStatus} this customer (optional):`, customer.restriction_reason || '') || '');
    setOpsBusyId(`customer:${customer.user_id}`);
    setError('');
    setMessage('');
    try {
      const { error: rpcError } = await supabase.rpc('admin_set_customer_status', {
        p_user_id: customer.user_id,
        p_status: nextStatus,
        p_reason: reason
      });
      if (rpcError) throw rpcError;
      setOps((current) => ({
        ...current,
        customers: current.customers.map((item) => item.user_id === customer.user_id
          ? { ...item, status: nextStatus, restriction_reason: reason }
          : item)
      }));
      setMessage(`Customer ${nextStatus === 'active' ? 'reactivated' : `set to ${nextStatus}`}.`);
    } catch (updateError) {
      setError(updateError.message || 'Could not update customer status.');
    } finally {
      setOpsBusyId('');
    }
  };

  const updateProductModeration = async (product, nextStatus) => {
    if (!supabase || opsBusyId) return;
    const note = nextStatus === 'approved'
      ? ''
      : (window.prompt(`Moderation note for “${product.name}” (optional):`, product.moderation_note || '') || '');
    setOpsBusyId(`product:${product.id}`);
    setError('');
    setMessage('');
    try {
      const { error: rpcError } = await supabase.rpc('admin_set_product_moderation', {
        p_product_id: product.id,
        p_status: nextStatus,
        p_note: note
      });
      if (rpcError) throw rpcError;
      setProducts((current) => current.map((item) => (
        item.id === product.id ? { ...item, moderation_status: nextStatus, moderation_note: note } : item
      )));
      setMessage(`Product marked ${nextStatus}.`);
    } catch (updateError) {
      setError(updateError.message || 'Could not update product moderation.');
    } finally {
      setOpsBusyId('');
    }
  };

  const updateOrderStatus = async (order, nextStatus) => {
    if (!supabase || opsBusyId) return;
    setOpsBusyId(`order:${order.id}`);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await supabase.rpc('admin_set_order_status', {
        p_order_id: order.id,
        p_status: nextStatus
      });
      if (updateError) throw updateError;
      setOps((current) => ({
        ...current,
        orders: current.orders.map((item) => item.id === order.id ? { ...item, status: nextStatus } : item)
      }));
      setMessage(`Order ${order.order_number} updated to ${nextStatus}.`);
    } catch (updateError) {
      setError(updateError.message || 'The order status could not be updated.');
    } finally {
      setOpsBusyId('');
    }
  };

  const reviewSubmission = async (submission, action) => {
    if (opsBusyId) return;
    setError('');
    setMessage('');
    let note = '';
    if (action === 'reject') {
      const answer = window.prompt(`Reason for rejecting transfer ${submission.transfer_reference || submission.id}?`, 'Transfer not found in bank records');
      if (answer === null) return;
      note = answer.trim();
      if (!note) {
        setError('A rejection reason is required.');
        return;
      }
    } else {
      const answer = window.prompt(`Confirm receipt of ${formatPrice(submission.amount)} for ${submission.order_number} against bank records? (optional note)`, 'Verified against bank statement');
      if (answer === null) return;
      note = answer.trim();
    }
    setOpsBusyId(`submission:${submission.id}`);
    try {
      const response = await fetch('/api/admin/bank-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submission_id: submission.id, action, note })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not review this bank transfer.');
      await loadOperations();
      setMessage(action === 'verify'
        ? `Transfer for ${submission.order_number} verified. The order is now marked paid and sellers were notified.`
        : `Transfer for ${submission.order_number} rejected. The customer was notified.`);
    } catch (submissionError) {
      setError(submissionError.message || 'Could not review this bank transfer.');
    } finally {
      setOpsBusyId('');
    }
  };

  const saveOrderTracking = async (order) => {
    if (!supabase || opsBusyId) return;
    const draft = trackingDrafts[order.id] || {};
    setOpsBusyId(`tracking:${order.id}`);
    setError('');
    setMessage('');
    try {
      const { error: trackingError } = await supabase.rpc('admin_set_order_tracking', {
        p_order_id: order.id,
        p_tracking_number: draft.tracking_number ?? order.tracking_number ?? '',
        p_carrier: draft.carrier ?? order.carrier ?? '',
        p_note: draft.note ?? ''
      });
      if (trackingError) throw trackingError;
      setOps((current) => ({
        ...current,
        orders: current.orders.map((item) => item.id === order.id
          ? { ...item, tracking_number: draft.tracking_number ?? '', carrier: draft.carrier ?? '' }
          : item)
      }));
      setTrackingDrafts((current) => ({ ...current, [order.id]: { note: '' } }));
      setMessage(`Tracking details saved for ${order.order_number}.`);
    } catch (trackingError) {
      setError(trackingError.message || 'Tracking details could not be saved.');
    } finally {
      setOpsBusyId('');
    }
  };

  const resolveOrderRefund = async (order, action) => {
    if (!supabase || opsBusyId) return;
    const note = action === 'reject'
      ? window.prompt(`Reason for declining the refund request on ${order.order_number}?`, '')
      : window.prompt(`Optional note for approving the refund on ${order.order_number}?`, 'Refunded to customer');
    if (note === null) return;
    if (action === 'reject' && !note.trim()) {
      setError('A reason is required when declining a refund request.');
      return;
    }
    setOpsBusyId(`refund:${order.id}`);
    setError('');
    setMessage('');
    try {
      const { error: refundError } = await supabase.rpc('admin_resolve_refund_request', {
        p_order_id: order.id,
        p_action: action,
        p_note: note.trim()
      });
      if (refundError) throw refundError;
      await loadOperations();
      setMessage(action === 'approve'
        ? `Refund approved for ${order.order_number}.`
        : `Refund request declined for ${order.order_number}.`);
    } catch (refundError) {
      setError(refundError.message || 'Refund request could not be resolved.');
    } finally {
      setOpsBusyId('');
    }
  };

  const updateFeedbackStatus = async (item, nextStatus) => {
    if (!supabase || opsBusyId) return;
    setOpsBusyId(`feedback:${item.id}`);
    setError('');
    setMessage('');
    try {
      const { error: updateError } = await supabase.rpc('admin_set_feedback_status', {
        p_id: item.id,
        p_status: nextStatus
      });
      if (updateError) throw updateError;
      setOps((current) => ({
        ...current,
        feedback: current.feedback.map((entry) => entry.id === item.id ? { ...entry, status: nextStatus } : entry)
      }));
      setMessage(nextStatus === 'approved' ? 'Feedback approved and ready to appear publicly.' : 'Feedback status updated.');
    } catch (updateError) {
      setError(updateError.message || 'The feedback status could not be updated.');
    } finally {
      setOpsBusyId('');
    }
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    if (!supabase || settingsSaving) return;
    setError('');
    setMessage('');
    setSettingsSaving(true);
    try {
      const results = await Promise.all(SETTING_FIELDS.map((field) => (
        supabase.rpc('admin_set_setting', {
          p_key: field.key,
          p_value: String(settingsForm[field.key] || '').trim()
        })
      )));
      const failed = results.find((result) => result.error);
      if (failed) throw failed.error;
      setOps((current) => ({ ...current, settings: { ...settingsForm } }));
      setMessage('Site settings saved. Public pages will use the new values on their next load.');
      router.refresh();
    } catch (saveError) {
      setError(saveError.message || 'The settings could not be saved.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const pendingSellers = ops.sellers.filter((seller) => seller.status === 'pending_verification').length;
  const activeSellers = ops.sellers.filter((seller) => seller.status === 'active').length;
  const openOrders = ops.orders.filter((order) => ['pending', 'confirmed'].includes(order.status)).length;
  const pendingFeedback = ops.feedback.filter((item) => item.status === 'pending').length;

  return (
    <main className="admin-page">
      <div className={`admin-shell${navOpen ? ' nav-open' : ''}`}>
        <button type="button" className="admin-nav-backdrop" aria-label="Close navigation menu" onClick={() => setNavOpen(false)} />
        <aside className="admin-sidebar" aria-label="Admin navigation">
          <div className="admin-sidebar-brand">
            <span className="brand-mark"><Icon name="logo" /></span>
            <div><strong>Harvest Basket</strong><small>Admin workspace</small></div>
          </div>
          <nav className="admin-nav">
            {ADMIN_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'active' : ''}
                onClick={() => switchTab(item.id)}
              >
                <Icon name={item.icon} /> {item.label}
                {item.id === 'sellers' && pendingSellers ? <span className="admin-nav-badge">{pendingSellers}</span> : null}
                {item.id === 'feedback' && pendingFeedback ? <span className="admin-nav-badge">{pendingFeedback}</span> : null}
              </button>
            ))}
            <a href="/"><Icon name="house" /> View public site</a>
          </nav>
          <div className="admin-sidebar-foot">
            <span className="admin-avatar">{userEmail.slice(0, 1).toUpperCase()}</span>
            <div><strong>Administrator</strong><small>{userEmail}</small></div>
          </div>
        </aside>
        <div className="admin-main">
          <header className="admin-topbar">
            <button type="button" className="admin-nav-toggle" aria-label="Open navigation menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
              <Icon name="menu" />
            </button>
            <div>
              <span className="admin-breadcrumb">Workspace / {ADMIN_TABS.find((item) => item.id === tab)?.label}</span>
              <h1>{tab === 'overview' ? 'Manage Harvest Basket' : ADMIN_TABS.find((item) => item.id === tab)?.label}</h1>
              <p>
                {tab === 'overview' ? 'Real marketplace activity from your catalogue, sellers, buyers and orders.' : null}
                {tab === 'analytics' ? 'Live revenue, sales trends, top performers, reports, announcements and audit activity.' : null}
                {tab === 'sellers' ? 'Review seller applications and manage store access.' : null}
                {tab === 'buyers' ? 'Customer accounts and their order activity.' : null}
                {tab === 'orders' ? 'Review and update the status of customer orders.' : null}
                {tab === 'catalogue' ? 'Add, edit and organise the food catalogue. Changes save directly to Supabase.' : null}
                {tab === 'feedback' ? 'Moderate reviews and respond to support messages.' : null}
                {tab === 'settings' ? 'Configure the public support details used across the site.' : null}
              </p>
            </div>
            <div className="admin-topbar-actions">
              <a className="btn btn-secondary btn-sm" href="/admin/payment-links">Payment links <Icon name="link" /></a>
              <a className="btn btn-secondary btn-sm" href="/admin/payments">Payments &amp; earnings <Icon name="arrow-right" /></a>
              <a className="btn btn-secondary btn-sm" href="/admin/withdrawals">Withdrawals <Icon name="arrow-right" /></a>
              <a className="btn btn-secondary btn-sm" href="/admin/messages">Support inbox <Icon name="arrow-right" /></a>
              <a className="btn btn-secondary btn-sm" href="/">View site <Icon name="arrow-right" /></a>
              <button className="btn btn-primary btn-sm" type="button" onClick={handleSignOut}>Sign out <Icon name="arrow-right" /></button>
            </div>
          </header>

          {ops.setupNeeded ? (
            <div className="admin-error" role="alert"><Icon name="info" /> {ops.error}</div>
          ) : null}
          {message ? <p className="admin-success" role="status"><Icon name="check-circle" /> {message}</p> : null}
          {error ? <p className="admin-error" role="alert"><Icon name="info" /> {error}</p> : null}

          {tab === 'analytics' ? <AdminAnalyticsPro /> : null}

          {tab === 'overview' ? (
            <>
              <section className="admin-overview" aria-label="Marketplace overview">
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="basket" /></span><div><strong>{products.length}</strong><span>Products</span></div></article>
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="building" /></span><div><strong>{ops.sellers.length}</strong><span>Sellers</span></div></article>
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="user" /></span><div><strong>{ops.customers.length}</strong><span>Buyers</span></div></article>
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="cart" /></span><div><strong>{ops.orders.length}</strong><span>Orders</span></div></article>
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="clock" /></span><div><strong>{openOrders}</strong><span>Open orders</span></div></article>
                <article className="admin-stat-card"><span className="admin-stat-icon"><Icon name="warning" /></span><div><strong>{pendingSellers}</strong><span>Seller reviews</span></div></article>
              </section>

              {ops.loading ? <p className="admin-empty-note">Loading marketplace activity…</p> : null}

              <div className="admin-ops-grid">
                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div><span className="admin-panel-kicker">Recent orders</span><h2>Latest customer activity</h2></div>
                    <button className="text-btn" type="button" onClick={() => switchTab('orders')}>View all</button>
                  </div>
                  {ops.orders.length ? (
                    <div className="admin-recent-list">
                      {ops.orders.slice(0, 5).map((order) => (
                        <article key={order.id}>
                          <span className="admin-ops-avatar small"><Icon name="basket" /></span>
                          <span>
                            <strong>{order.order_number}</strong>
                            <small>{order.customer_name} · {formatDateTime(order.created_at) || 'Date unavailable'}</small>
                          </span>
                          <span className={`admin-status ${statusClass(order.status)}`}>{order.status}</span>
                          <strong>{formatPrice(order.total_amount)}</strong>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="admin-empty compact"><Icon name="cart" /><h3>No orders yet</h3><p>Customer orders will appear here.</p></div>
                  )}
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div><span className="admin-panel-kicker">Seller approvals</span><h2>Applications to review</h2></div>
                    <button className="text-btn" type="button" onClick={() => switchTab('sellers')}>Manage sellers</button>
                  </div>
                  {ops.sellers.filter((seller) => seller.status === 'pending_verification').slice(0, 5).length ? (
                    <div className="admin-recent-list">
                      {ops.sellers.filter((seller) => seller.status === 'pending_verification').slice(0, 5).map((seller) => (
                        <article key={seller.user_id}>
                          <span className="admin-ops-avatar small"><Icon name="building" /></span>
                          <span>
                            <strong>{seller.business_name}</strong>
                            <small>{seller.city}, {seller.state} · {seller.product_count} product{seller.product_count === 1 ? '' : 's'}</small>
                          </span>
                          <span className="admin-status is-pending">Pending</span>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="admin-empty compact"><Icon name="check-circle" /><h3>No pending reviews</h3><p>New seller applications will appear here.</p></div>
                  )}
                  <div className="admin-mini-stats">
                    <span><strong>{activeSellers}</strong> approved sellers</span>
                    <span><strong>{sellerCount}</strong> catalogue seller rows</span>
                    <span><strong>{categoryList.length}</strong> categories</span>
                  </div>
                </section>
              </div>
            </>
          ) : null}

          {tab === 'sellers' ? (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><span className="admin-panel-kicker">Seller accounts</span><h2>Seller applications and stores</h2></div>
                <span className="admin-count-pill">{ops.sellers.length} total</span>
              </div>
              {ops.loading ? <p className="admin-empty-note">Loading sellers…</p> : null}
              {!ops.loading && !ops.sellers.length ? <div className="admin-empty"><Icon name="building" /><h3>No seller accounts yet</h3><p>Seller registrations will appear here for review.</p></div> : null}
              <div className="admin-ops-list">
                {ops.sellers.map((seller) => (
                  <article className="admin-ops-card" key={seller.user_id}>
                    <div className="admin-ops-main">
                      <span className="admin-ops-avatar"><Icon name="building" /></span>
                      <div>
                        <strong>{seller.business_name}</strong>
                        <span>{seller.seller_full_name} · {seller.city}, {seller.state}</span>
                        <small>{seller.email} · {seller.phone}</small>
                        <small>{seller.market_address}</small>
                        <p>{(seller.food_categories || []).join(', ') || 'No categories selected'}</p>
                      </div>
                    </div>
                    <div className="admin-ops-meta">
                      <span className="admin-meta-block"><small>Products</small><strong>{seller.product_count}</strong></span>
                      <span className={`admin-status ${statusClass(seller.status)}`}>{sellerStatusLabel(seller.status)}</span>
                      <label className="admin-status-select">
                        <span>Status</span>
                        <select
                          value={seller.status}
                          disabled={opsBusyId === `seller:${seller.user_id}`}
                          onChange={(event) => updateSellerStatus(seller, event.target.value)}
                        >
                          {SELLER_STATUSES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      </label>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {tab === 'buyers' ? (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><span className="admin-panel-kicker">Customer accounts</span><h2>Buyers</h2></div>
                <span className="admin-count-pill">{ops.customers.length} total</span>
              </div>
              {ops.loading ? <p className="admin-empty-note">Loading buyers…</p> : null}
              {!ops.loading && !ops.customers.length ? <div className="admin-empty"><Icon name="user" /><h3>No customer profiles yet</h3><p>Customers appear here after completing account setup.</p></div> : null}
              <div className="admin-ops-list">
                {ops.customers.map((customer) => (
                  <article className="admin-ops-card" key={customer.user_id}>
                    <div className="admin-ops-main">
                      <span className="admin-ops-avatar"><Icon name="user" /></span>
                      <div>
                        <strong>{customer.full_name || 'Unnamed customer'}</strong>
                        <span>{customer.email || 'Email unavailable'}</span>
                        <small>{customer.phone || 'No phone number'}</small>
                        <small>Joined {formatDateTime(customer.created_at) || 'date unavailable'}</small>
                      </div>
                    </div>
                    <div className="admin-ops-meta">
                      <span className="admin-meta-block"><small>Orders</small><strong>{customer.order_count}</strong></span>
                      <span className={`admin-status ${customer.status === 'active' || !customer.status ? 'is-success' : 'is-danger'}`}>
                        {customer.status || 'active'}
                      </span>
                      <label className="admin-status-select">
                        <span className="sr-only">Customer status for {customer.full_name || customer.email}</span>
                        <select
                          value={customer.status || 'active'}
                          disabled={opsBusyId === `customer:${customer.user_id}`}
                          onChange={(event) => updateCustomerStatus(customer, event.target.value)}
                        >
                          <option value="active">Active</option>
                          <option value="restricted">Restrict</option>
                          <option value="suspended">Suspend</option>
                        </select>
                      </label>
                      {customer.restriction_reason ? <small className="admin-restrict-reason">{customer.restriction_reason}</small> : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {tab === 'orders' ? (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><span className="admin-panel-kicker">Fulfilment</span><h2>Customer orders</h2></div>
                <div className="hb-admin-inline-actions">
                  <span className="admin-count-pill">{ops.orders.length} total</span>
                  <a className="hb-btn hb-btn-outline hb-btn-sm" href="/admin/payments">Payment settings &amp; history</a>
                </div>
              </div>
              <div className="admin-list-tools admin-order-search">
                <Icon name="search" />
                <label className="sr-only" htmlFor="admin-order-search">Search orders</label>
                <input
                  id="admin-order-search"
                  type="search"
                  placeholder="Search order number, customer, email, phone or status..."
                  value={orderQuery}
                  onChange={(event) => setOrderQuery(event.target.value)}
                />
                <span>{orderQuery.trim() ? `${ops.orders.filter((o) => [o.order_number, o.customer_name, o.customer_email, o.customer_phone, o.status, o.payment_status].some((v) => String(v || '').toLowerCase().includes(orderQuery.trim().toLowerCase()))).length} shown` : `${ops.orders.length} total`}</span>
              </div>
              {ops.loading ? <p className="admin-empty-note">Loading orders…</p> : null}
              {!ops.loading && !ops.orders.length ? <div className="admin-empty"><Icon name="cart" /><h3>No orders yet</h3><p>Customer order requests will appear here.</p></div> : null}
              {!ops.loading && ops.orders.length && orderQuery.trim() && ![].concat(ops.orders).some((o) => [o.order_number, o.customer_name, o.customer_email, o.customer_phone, o.status, o.payment_status].some((v) => String(v || '').toLowerCase().includes(orderQuery.trim().toLowerCase()))) ? (
                <div className="admin-empty"><Icon name="search" /><h3>No matching orders</h3><p>Try a different order number, customer or status.</p></div>
              ) : null}
              <div className="admin-ops-list">
                {ops.orders.filter((order) => {
                  const q = orderQuery.trim().toLowerCase();
                  if (!q) return true;
                  return [order.order_number, order.customer_name, order.customer_email, order.customer_phone, order.status, order.payment_status]
                    .some((value) => String(value || '').toLowerCase().includes(q));
                }).map((order) => {
                  const orderSubmissions = (ops.submissions || []).filter((submission) => submission.order_id === order.id);
                  const customerWhatsApp = whatsappLink(
                    order.customer_whatsapp || order.customer_phone,
                    `Hello ${order.customer_name}, this is Harvest Basket about your order ${order.order_number}.`
                  );
                  return (
                  <article className="admin-ops-card is-column" key={order.id}>
                    <div className="admin-order-head">
                      <div>
                        <strong>{order.order_number}</strong>
                        <small>{formatDateTime(order.created_at) || 'Date unavailable'}</small>
                      </div>
                      <div className="admin-order-status">
                        <span className={`admin-status ${statusClass(order.status)}`}>{normalizeOrderStatus(order.status)}</span>
                        <span className={`admin-status ${statusClass(order.payment_status)}`}>{order.payment_status || 'unpaid'}</span>
                        <select
                          value={normalizeOrderStatus(order.status)}
                          disabled={opsBusyId === `order:${order.id}`}
                          onChange={(event) => updateOrderStatus(order, event.target.value)}
                          aria-label={`Update status for order ${order.order_number}`}
                        >
                          {ORDER_STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="admin-order-customer">
                      <span><Icon name="user" /> {order.customer_name}</span>
                      <a href={`tel:${order.customer_phone}`}><Icon name="phone" /> {order.customer_phone}</a>
                      <a href={`mailto:${order.customer_email}`}><Icon name="mail" /> {order.customer_email}</a>
                      {order.customer_whatsapp ? <span><Icon name="chat" /> WhatsApp: {order.customer_whatsapp}</span> : null}
                      {customerWhatsApp ? (
                        <a className="hb-admin-wa-link" href={customerWhatsApp} target="_blank" rel="noopener noreferrer">
                          <Icon name="chat" /> Contact customer on WhatsApp
                        </a>
                      ) : null}
                      <span><Icon name="map-pin" /> {order.delivery_address}</span>
                      {order.delivery_city || order.delivery_state ? (
                        <span><Icon name="map-pin" /> {[order.delivery_city, order.delivery_state].filter(Boolean).join(', ')}</span>
                      ) : null}
                    </div>
                    <div className="admin-order-items">
                      {(order.items || []).map((item, index) => (
                        <div key={`${order.id}-${index}`}>
                          <span>{item.product_name}<small>{item.seller_name} · {item.quantity} × {formatPrice(item.unit_price)}</small></span>
                          <strong>{formatPrice(item.line_total)}</strong>
                        </div>
                      ))}
                    </div>
                    <div className="admin-order-total"><span>Order total</span><strong>{formatPrice(order.total_amount)}</strong></div>
                    {orderSubmissions.length ? (
                      <div className="hb-admin-order-proof">
                        <strong>Payment submissions &amp; receipts</strong>
                        {orderSubmissions.map((submission) => (
                          <div className="hb-admin-proof-row" key={submission.id}>
                            <span>
                              Transfer ref: <code>{submission.transfer_reference || '—'}</code>
                              {' · '}{formatPrice(submission.amount)}
                              {' · '}<span className={`admin-status ${statusClass(submission.status)}`}>{submission.status}</span>
                              {submission.review_note ? ` · ${submission.review_note}` : ''}
                            </span>
                            {submission.receipt_url ? (
                              <a href={submission.receipt_url} target="_blank" rel="noopener noreferrer">View receipt</a>
                            ) : <small>No receipt uploaded</small>}
                            {submission.status === 'submitted' ? (
                              <div className="hb-admin-inline-actions">
                                <button
                                  type="button"
                                  className="hb-btn hb-btn-primary hb-btn-sm"
                                  disabled={opsBusyId === `submission:${submission.id}`}
                                  onClick={() => reviewSubmission(submission, 'verify')}
                                >Verify paid</button>
                                <button
                                  type="button"
                                  className="hb-text-btn"
                                  disabled={opsBusyId === `submission:${submission.id}`}
                                  onClick={() => reviewSubmission(submission, 'reject')}
                                >Reject</button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {order.refund_requested_at ? (
                      <div className="hb-refund-request">
                        <strong>Refund requested ({formatDateTime(order.refund_requested_at)})</strong>
                        <p>{order.refund_reason}</p>
                        <div className="hb-admin-inline-actions">
                          <button
                            type="button"
                            className="hb-btn hb-btn-primary hb-btn-sm"
                            disabled={Boolean(opsBusyId)}
                            onClick={() => resolveOrderRefund(order, 'approve')}
                          >Approve refund</button>
                          <button
                            type="button"
                            className="hb-text-btn"
                            disabled={Boolean(opsBusyId)}
                            onClick={() => resolveOrderRefund(order, 'reject')}
                          >Decline request</button>
                        </div>
                      </div>
                    ) : null}
                    <div className="hb-order-tracking-editor">
                      <label>
                        Carrier
                        <input
                          value={trackingDrafts[order.id]?.carrier ?? order.carrier ?? ''}
                          disabled={opsBusyId === `tracking:${order.id}`}
                          onChange={(event) => setTrackingDrafts((current) => ({ ...current, [order.id]: { ...(current[order.id] || {}), carrier: event.target.value } }))}
                          placeholder="e.g. GIG Logistics"
                        />
                      </label>
                      <label>
                        Tracking number
                        <input
                          value={trackingDrafts[order.id]?.tracking_number ?? order.tracking_number ?? ''}
                          disabled={opsBusyId === `tracking:${order.id}`}
                          onChange={(event) => setTrackingDrafts((current) => ({ ...current, [order.id]: { ...(current[order.id] || {}), tracking_number: event.target.value } }))}
                          placeholder="Tracking reference"
                        />
                      </label>
                      <label>
                        Note
                        <input
                          value={trackingDrafts[order.id]?.note ?? ''}
                          disabled={opsBusyId === `tracking:${order.id}`}
                          onChange={(event) => setTrackingDrafts((current) => ({ ...current, [order.id]: { ...(current[order.id] || {}), note: event.target.value } }))}
                          placeholder="Optional dispatch note"
                        />
                      </label>
                      <button
                        type="button"
                        className="hb-btn hb-btn-outline hb-btn-sm"
                        disabled={opsBusyId === `tracking:${order.id}`}
                        onClick={() => saveOrderTracking(order)}
                      >{opsBusyId === `tracking:${order.id}` ? 'Saving…' : 'Save tracking'}</button>
                    </div>
                  </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {tab === 'catalogue' ? (
            <>
              <div className="admin-grid">
                <section className="admin-panel" id="admin-editor">
                  <div className="admin-panel-head">
                    <div><span className="admin-panel-kicker">Catalogue editor</span><h2>{editing ? `Editing: ${form.name}` : 'Add a new food item'}</h2></div>
                    {editing ? <button className="text-btn" type="button" onClick={resetForm}>Cancel edit</button> : null}
                  </div>
                  <form className="admin-form" onSubmit={handleSubmit}>
                    <div className="admin-field-grid">
                      <div className="admin-field full"><label htmlFor="product-name">Product name</label><input id="product-name" required value={form.name} onChange={(e) => setField('name', e.target.value)} /></div>
                      <div className="admin-field"><label htmlFor="product-category">Category</label><select id="product-category" value={form.category_id} onChange={(e) => setField('category_id', e.target.value)}>{categoryList.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>
                      <div className="admin-field"><label htmlFor="product-visual">Fallback icon</label><select id="product-visual" value={form.visual} onChange={(e) => setField('visual', e.target.value)}>{visuals.map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
                      <div className="admin-field"><label htmlFor="product-was">Previous / was price (₦)</label><input id="product-was" type="number" min="0" value={form.was} onChange={(e) => setField('was', e.target.value)} /></div>
                      <div className="admin-field"><label htmlFor="product-image">Image path</label><input id="product-image" placeholder="/assets/products/rice.jpg" value={form.image} onChange={(e) => setField('image', e.target.value)} /></div>
                      <div className="admin-field full"><label htmlFor="product-tags">Search tags (comma separated)</label><input id="product-tags" value={form.tags} onChange={(e) => setField('tags', e.target.value)} /></div>
                    </div>
                    <div className="admin-sellers">
                      <div className="admin-panel-head compact"><div><span className="admin-panel-kicker">Price rows</span><h3>Seller offers</h3></div><button className="text-btn" type="button" onClick={addSeller}>Add seller</button></div>
                      {form.sellers.map((seller, index) => (
                        <div className="admin-seller-row" key={seller.id || `new-${index}`}>
                          <input aria-label={`Seller ${index + 1} shop`} placeholder="Shop name" value={seller.shop} onChange={(e) => setSellerField(index, 'shop', e.target.value)} />
                          <input aria-label={`Seller ${index + 1} location`} placeholder="Location" value={seller.location} onChange={(e) => setSellerField(index, 'location', e.target.value)} />
                          <input aria-label={`Seller ${index + 1} note`} placeholder="Note" value={seller.note} onChange={(e) => setSellerField(index, 'note', e.target.value)} />
                          <input aria-label={`Seller ${index + 1} price`} type="number" min="1" placeholder="Price" value={seller.price} onChange={(e) => setSellerField(index, 'price', e.target.value)} />
                          <button className="icon-btn" type="button" aria-label={`Remove seller ${index + 1}`} disabled={form.sellers.length === 1} onClick={() => removeSeller(index)}><Icon name="close" /></button>
                        </div>
                      ))}
                    </div>
                    <div className="admin-form-actions">
                      <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving...' : editing ? 'Update product' : 'Add product'} <Icon name="arrow-right" /></button>
                      {editing ? <button className="btn btn-secondary" type="button" onClick={resetForm}>Cancel</button> : null}
                    </div>
                  </form>
                </section>
                <section className="admin-panel" id="admin-products">
                  <div className="admin-panel-head">
                    <div><span className="admin-panel-kicker">Catalogue</span><h2>Products</h2></div>
                    <button className="btn btn-primary btn-sm" type="button" onClick={() => { resetForm(); document.getElementById('admin-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Add product</button>
                  </div>
                  <div className="admin-list-tools">
                    <Icon name="search" />
                    <label className="sr-only" htmlFor="admin-product-search">Search products</label>
                    <input id="admin-product-search" type="search" placeholder="Search name, category, seller..." value={listQuery} onChange={(e) => setListQuery(e.target.value)} />
                    <span>{filteredProducts.length} shown</span>
                  </div>
                  <div className="admin-list">
                    {filteredProducts.length === 0 ? (
                      <div className="admin-empty"><Icon name="basket" /><h3>{listQuery ? 'No matching products' : 'No products yet'}</h3><p>{listQuery ? 'Try another search term.' : 'Add your first food item using the editor.'}</p></div>
                    ) : null}
                    {filteredProducts.map((product) => (
                      <article className="admin-item" key={product.id}>
                        <div className="admin-item-thumb">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <Icon name={product.visual || 'rice'} />}</div>
                        <div className="admin-item-main"><strong>{product.name}</strong><span>{categoryLabel(product.category_id)} · {product.sellers.length} sellers · {product.location}</span></div>
                        <div className="admin-item-price">{product.sellers.length ? formatPrice(lowestPrice(product)) : 'No sellers'}</div>
                        <div className="admin-item-actions">
                          <label className="admin-status-select admin-moderate-select" title="Moderation status">
                            <span className={`admin-status ${(product.moderation_status || 'approved') === 'approved' ? 'is-success' : (product.moderation_status === 'pending' ? 'is-pending' : 'is-danger')}`}>{product.moderation_status || 'approved'}</span>
                            <select
                              value={product.moderation_status || 'approved'}
                              disabled={opsBusyId === `product:${product.id}`}
                              onChange={(event) => updateProductModeration(product, event.target.value)}
                              aria-label={`Moderate ${product.name}`}
                            >
                              <option value="approved">Approve</option>
                              <option value="pending">Pending</option>
                              <option value="rejected">Reject</option>
                              <option value="removed">Remove</option>
                            </select>
                          </label>
                          <button className="text-btn" type="button" onClick={() => handleEdit(product)}>Edit</button>
                          <button className="text-btn danger" type="button" onClick={() => handleDelete(product)}>Delete</button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              </div>

              <section className="admin-panel admin-category-panel" id="admin-category-editor">
                <div className="admin-panel-head">
                  <div><span className="admin-panel-kicker">Categories</span><h2>Food categories</h2></div>
                  <span className="admin-count-pill">{categoryList.length} categories</span>
                </div>
                <div className="admin-category-layout">
                  <form className="admin-form admin-category-form" onSubmit={saveCategory}>
                    <div className="admin-field"><label htmlFor="category-label">Category name</label><input id="category-label" required maxLength={60} value={categoryForm.label} onChange={(e) => setCategoryForm((current) => ({ ...current, label: e.target.value }))} placeholder="e.g. Fresh vegetables" /></div>
                    <div className="admin-field"><label htmlFor="category-order">Sort order</label><input id="category-order" type="number" min="0" value={categoryForm.sort_order} onChange={(e) => setCategoryForm((current) => ({ ...current, sort_order: e.target.value }))} /></div>
                    <div className="admin-field full"><label htmlFor="category-description">Description</label><textarea id="category-description" rows={3} maxLength={300} value={categoryForm.description} onChange={(e) => setCategoryForm((current) => ({ ...current, description: e.target.value }))} /></div>
                    <div className="admin-form-actions">
                      <button className="btn btn-primary" type="submit" disabled={categorySaving}>{categorySaving ? 'Saving…' : categoryForm.id ? 'Update category' : 'Add category'}</button>
                      {categoryForm.id ? <button className="btn btn-secondary" type="button" onClick={() => setCategoryForm({ id: '', label: '', sort_order: '', icon: 'basket', description: '' })}>Cancel</button> : null}
                    </div>
                  </form>
                  <div className="admin-category-list">
                    {categoryList.map((category) => (
                      <article key={category.id}>
                        <span className="admin-ops-avatar small"><Icon name={category.icon || 'basket'} /></span>
                        <div><strong>{category.label}</strong><small>{category.id} · {products.filter((product) => product.category_id === category.id).length} products</small></div>
                        <div className="admin-category-actions">
                          <button className="text-btn" type="button" onClick={() => editCategory(category)}>Edit</button>
                          <button className="text-btn danger" type="button" onClick={() => deleteCategory(category)}>Delete</button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </section>
            </>
          ) : null}

          {tab === 'feedback' ? (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><span className="admin-panel-kicker">Moderation</span><h2>Reviews and support messages</h2></div>
                <div className="admin-filter-chips">
                  {['all', 'review', 'price_report', 'support'].map((type) => (
                    <button key={type} type="button" className={feedbackFilter === type ? 'is-active' : ''} onClick={() => setFeedbackFilter(type)}>
                      {type === 'all' ? 'All' : type === 'support' ? 'Support' : type === 'review' ? 'Reviews' : 'Price reports'}
                    </button>
                  ))}
                </div>
              </div>
              {ops.loading ? <p className="admin-empty-note">Loading feedback…</p> : null}
              {!ops.loading && !filteredFeedback.length ? <div className="admin-empty"><Icon name="headset" /><h3>No feedback in this view</h3><p>New reviews and support messages will appear here.</p></div> : null}
              <div className="admin-feedback-list">
                {filteredFeedback.map((item) => (
                  <article className="admin-feedback-card" key={item.id}>
                    <div className="admin-feedback-head">
                      <div>
                        <strong>{item.display_name || 'Anonymous'}</strong>
                        <small>{item.contact_email || 'No contact email'} · {formatDateTime(item.created_at) || 'Date unavailable'}</small>
                      </div>
                      <div className="admin-feedback-tags">
                        <span className="admin-status is-pending">{item.feedback_type === 'support' ? 'Support' : item.feedback_type === 'review' ? 'Review' : 'Price report'}</span>
                        <span className={`admin-status ${statusClass(item.status)}`}>{item.status}</span>
                      </div>
                    </div>
                    {item.rating ? <span className="admin-feedback-rating">Rating: {item.rating}/5</span> : null}
                    <p>{item.message}</p>
                    <div className="admin-feedback-actions">
                      <button className="text-btn" type="button" disabled={opsBusyId === `feedback:${item.id}`} onClick={() => updateFeedbackStatus(item, 'approved')}>Approve</button>
                      <button className="text-btn danger" type="button" disabled={opsBusyId === `feedback:${item.id}`} onClick={() => updateFeedbackStatus(item, 'rejected')}>Reject</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {tab === 'settings' ? (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <div><span className="admin-panel-kicker">Public information</span><h2>Support and social settings</h2></div>
              </div>
              <p className="admin-settings-note">These values appear on the public contact page and footer when configured. Leave a field empty to hide it.</p>
              <form className="admin-form admin-settings-form" onSubmit={saveSettings}>
                <div className="admin-field-grid">
                  {SETTING_FIELDS.map((field) => (
                    <div className="admin-field" key={field.key}>
                      <label htmlFor={`setting-${field.key}`}>{field.label}</label>
                      <input
                        id={`setting-${field.key}`}
                        type={field.type || 'text'}
                        maxLength={field.key === 'business_address' ? 500 : 500}
                        value={settingsForm[field.key] || ''}
                        onChange={(e) => setSettingsForm((current) => ({ ...current, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                      />
                    </div>
                  ))}
                </div>
                <div className="admin-form-actions">
                  <button className="btn btn-primary" type="submit" disabled={settingsSaving}>{settingsSaving ? 'Saving…' : 'Save settings'}</button>
                </div>
              </form>
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
