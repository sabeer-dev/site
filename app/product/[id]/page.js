import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchCatalog } from '../../../lib/data-source';
import { formatPrice, lowestPrice } from '../../../lib/format';
import { Icon } from '../../../components/Icons';
import StoreHeader from '../../../components/StoreHeader';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const catalog = await fetchCatalog();
  const product = catalog.products.find((item) => item.id === id);
  return {
    title: product ? `${product.name} — Naija Food Prices` : 'Product not found — Naija Food Prices',
    description: product
      ? `Compare sample prices for ${product.name} across markets in Nigeria.`
      : 'Food product not found in the Naija Food Prices demo catalogue.'
  };
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const catalog = await fetchCatalog();
  const product = catalog.products.find((item) => item.id === id);
  if (!product) notFound();

  const sellers = [...(product.sellers || [])].sort((a, b) => a.price - b.price);
  const lowest = lowestPrice(product);
  const saving = product.was - lowest;
  const unit = product.name.includes('–') ? product.name.split('–').pop().trim() : 'Sample unit';
  const shareText = encodeURIComponent(`Check the sample prices for ${product.name} on Naija Food Prices.`);
  const related = catalog.products
    .filter((item) => item.id !== product.id && item.category === product.category)
    .slice(0, 4);

  return (
    <>
      <StoreHeader />
      <main className="detail-page">
        <div className="container">
          <nav className="detail-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true" className="breadcrumb-sep">/</span>
            <Link href="/#browse-products">Browse Food</Link>
            <span aria-hidden="true" className="breadcrumb-sep">/</span>
            <span aria-current="page">{product.name}</span>
          </nav>

          <div className="detail-grid">
            <div className="detail-media">
              <span className="media-tag">Sample</span>
              <img
                src={product.image}
                alt={`${product.name} — sample product photo`}
              />
              <p>Illustrative product photo from Wikimedia Commons. It does not represent a real seller or live offer.</p>
            </div>

            <div className="detail-copy">
              <span className="section-tag"><Icon name="tag" /> {product.categoryLabel}</span>
              <h1>{product.name}</h1>
              <div className="detail-meta">
                <span><Icon name="tag" /> {unit}</span>
                <span><Icon name="map-pin" /> {product.location}</span>
                <span><Icon name="building" /> {product.shop}</span>
                <span><Icon name="basket" /> {sellers.length} sample {sellers.length === 1 ? 'offer' : 'offers'}</span>
              </div>
              <div className="detail-price">
                <div>
                  <span className="mini-label">Lowest sample price</span>
                  <strong>{formatPrice(lowest)}</strong>
                </div>
                {saving > 0 ? <span className="detail-saving">Save {formatPrice(saving)}</span> : null}
              </div>
              <p className="detail-note">
                <Icon name="info" /> Demo catalogue — these prices and sellers are sample data, not live market offers.
              </p>
              <p className="detail-note">
                <Icon name="clock" /> Sample listing · last updated not provided.
              </p>
              <div className="detail-actions">
                <Link className="btn btn-primary" href="/#compare-prices">
                  Compare Prices <Icon name="arrow-right" />
                </Link>
                <a
                  className="btn btn-secondary"
                  href={`https://wa.me/?text=${shareText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Share on WhatsApp <Icon name="arrow-right" />
                </a>
              </div>
            </div>
          </div>

          <section className="detail-sellers">
            <div className="section-heading">
              <span className="section-tag"><Icon name="chart" /> Sample seller prices</span>
              <h2>Compare offers for this item</h2>
              <p>The lowest sample price is highlighted. No purchase or order is processed through this site.</p>
            </div>
            <div className="compare-table-wrap">
              <table className="compare-table">
                <caption className="sr-only">Sample seller prices for {product.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Seller</th>
                    <th scope="col">Location</th>
                    <th scope="col">Note</th>
                    <th scope="col">Sample price</th>
                  </tr>
                </thead>
                <tbody>
                  {sellers.map((seller, index) => (
                    <tr key={`${seller.shop}-${seller.location}-${index}`} className={index === 0 ? 'best-row' : undefined}>
                      <td><strong>{seller.shop}</strong></td>
                      <td>{seller.location}</td>
                      <td>{seller.note || 'Sample listing'}</td>
                      <td>
                        <strong>{formatPrice(seller.price)}</strong>
                        {index === 0 ? <span className="best-price-tag">Lowest sample price</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {related.length ? (
            <section className="detail-related">
              <div className="section-heading heading-split">
                <div>
                  <span className="section-tag"><Icon name="grid" /> More to compare</span>
                  <h2>Similar sample food items</h2>
                  <p>Keep exploring the same category and compare more everyday food prices.</p>
                </div>
                <Link className="btn btn-secondary" href="/#browse-products">
                  Browse all food <Icon name="arrow-right" />
                </Link>
              </div>
              <div className="related-grid">
                {related.map((item) => (
                  <Link className="related-card" href={`/product/${encodeURIComponent(item.id)}`} key={item.id}>
                    <span className="related-media">
                      <img src={item.image} alt={`${item.name} — sample product photo`} loading="lazy" />
                    </span>
                    <span className="related-body">
                      <span className="product-category">{item.categoryLabel}</span>
                      <strong>{item.name}</strong>
                      <span className="related-price">{formatPrice(lowestPrice(item))}</span>
                      <span className="related-location"><Icon name="map-pin" /> {item.location}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>
    </>
  );
}
