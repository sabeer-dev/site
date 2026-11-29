'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from './Icons';
import { createSupabaseBrowserClient } from '../lib/supabase/browser';
import { formatPrice, lowestPrice } from '../lib/format';

const visuals = [
  'rice', 'beans', 'maize', 'tomato', 'yam', 'pepper', 'banana',
  'oil', 'spice', 'noodles', 'bread', 'milk', 'meat', 'fish', 'egg', 'drink'
];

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

export default function AdminDashboard({ userEmail, categories, initialProducts, testimonialCount }) {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [products, setProducts] = useState(initialProducts);
  const [form, setForm] = useState(() => blankForm(categories));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const sellerCount = products.reduce((total, product) => total + product.sellers.length, 0);
  const editing = Boolean(form.id);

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

  const resetForm = () => setForm(blankForm(categories));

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete “${product.name}” and its seller rows?`)) return;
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

  return (
    <main className="admin-page">
      <div className="container">
        <header className="admin-topbar">
          <div>
            <span className="section-tag"><Icon name="shield" /> Admin dashboard</span>
            <h1>Manage Naija Food Prices</h1>
            <p>Signed in as <strong>{userEmail}</strong></p>
          </div>
          <div className="admin-topbar-actions">
            <a className="btn btn-secondary" href="/">View site</a>
            <button className="btn btn-primary" type="button" onClick={handleSignOut}>
              Sign out <Icon name="arrow-right" />
            </button>
          </div>
        </header>

        <div className="admin-stats">
          <div className="admin-stat"><strong>{products.length}</strong><span>Products</span></div>
          <div className="admin-stat"><strong>{sellerCount}</strong><span>Seller rows</span></div>
          <div className="admin-stat"><strong>{categories.length}</strong><span>Categories</span></div>
          <div className="admin-stat"><strong>{testimonialCount}</strong><span>Testimonials</span></div>
        </div>

        {message ? <p className="admin-success" role="status">{message}</p> : null}
        {error ? <p className="admin-error" role="alert">{error}</p> : null}

        <div className="admin-grid">
          <section className="admin-panel">
            <div className="admin-panel-head">
              <h2>{editing ? `Editing: ${form.name}` : 'Add a new product'}</h2>
              {editing ? <button className="text-btn" type="button" onClick={resetForm}>Cancel edit</button> : null}
            </div>

            <form className="admin-form" onSubmit={handleSubmit}>
              <div className="admin-field-grid">
                <div className="admin-field full">
                  <label htmlFor="product-name">Product name</label>
                  <input id="product-name" required value={form.name} onChange={(event) => setField('name', event.target.value)} />
                </div>
                <div className="admin-field">
                  <label htmlFor="product-category">Category</label>
                  <select id="product-category" value={form.category_id} onChange={(event) => setField('category_id', event.target.value)}>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.label}</option>
                    ))}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="product-visual">Fallback icon</label>
                  <select id="product-visual" value={form.visual} onChange={(event) => setField('visual', event.target.value)}>
                    {visuals.map((visual) => <option key={visual} value={visual}>{visual}</option>)}
                  </select>
                </div>
                <div className="admin-field">
                  <label htmlFor="product-was">Previous / was price (₦)</label>
                  <input id="product-was" type="number" min="0" value={form.was} onChange={(event) => setField('was', event.target.value)} />
                </div>
                <div className="admin-field">
                  <label htmlFor="product-image">Image path</label>
                  <input id="product-image" placeholder="/assets/products/rice.jpg" value={form.image} onChange={(event) => setField('image', event.target.value)} />
                </div>
                <div className="admin-field full">
                  <label htmlFor="product-tags">Search tags (comma separated)</label>
                  <input id="product-tags" value={form.tags} onChange={(event) => setField('tags', event.target.value)} />
                </div>
              </div>

              <div className="admin-sellers">
                <div className="admin-panel-head">
                  <h3>Seller price rows</h3>
                  <button className="text-btn" type="button" onClick={addSeller}>+ Add seller</button>
                </div>

                {form.sellers.map((seller, index) => (
                  <div className="admin-seller-row" key={seller.id || `new-${index}`}>
                    <input aria-label={`Seller ${index + 1} shop`} placeholder="Shop name" value={seller.shop} onChange={(event) => setSellerField(index, 'shop', event.target.value)} />
                    <input aria-label={`Seller ${index + 1} location`} placeholder="Location" value={seller.location} onChange={(event) => setSellerField(index, 'location', event.target.value)} />
                    <input aria-label={`Seller ${index + 1} note`} placeholder="Note" value={seller.note} onChange={(event) => setSellerField(index, 'note', event.target.value)} />
                    <input aria-label={`Seller ${index + 1} price`} type="number" min="1" placeholder="Price" value={seller.price} onChange={(event) => setSellerField(index, 'price', event.target.value)} />
                    <button className="icon-btn" type="button" aria-label={`Remove seller ${index + 1}`} disabled={form.sellers.length === 1} onClick={() => removeSeller(index)}>
                      <Icon name="close" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="admin-form-actions">
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update product' : 'Add product'} <Icon name="arrow-right" />
                </button>
                {editing ? <button className="btn btn-secondary" type="button" onClick={resetForm}>Cancel</button> : null}
              </div>
            </form>
          </section>

          <section className="admin-panel">
            <div className="admin-panel-head"><h2>Products</h2><span>{products.length} total</span></div>
            <div className="admin-list">
              {products.length === 0 ? <p className="admin-empty">No products yet. Add one using the form.</p> : null}
              {products.map((product) => (
                <article className="admin-item" key={product.id}>
                  <div className="admin-item-main">
                    <strong>{product.name}</strong>
                    <span>{product.category_id} · {product.sellers.length} sellers</span>
                  </div>
                  <div className="admin-item-price">
                    {product.sellers.length ? formatPrice(lowestPrice(product)) : 'No sellers'}
                  </div>
                  <div className="admin-item-actions">
                    <button className="text-btn" type="button" onClick={() => handleEdit(product)}>Edit</button>
                    <button className="text-btn danger" type="button" onClick={() => handleDelete(product)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
