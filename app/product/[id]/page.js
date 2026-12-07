import Link from 'next/link';
import { notFound } from 'next/navigation';
import { fetchCatalog } from '../../../lib/data-source';
import { formatDateTime, formatPrice, lowestPrice } from '../../../lib/format';
import { Icon } from '../../../components/Icons';
import StoreHeader from '../../../components/StoreHeader';
import PriceHistory from '../../../components/marketplace/PriceHistory';
import CustomerFeedbackForm from '../../../components/marketplace/CustomerFeedbackForm';
import ProductPurchaseOptions from '../../../components/marketplace/ProductPurchaseOptions';
import { getUnit } from '../../../lib/marketplace';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const catalog = await fetchCatalog();
  const product = catalog.products.find((item) => item.id === id);
  const isSampleCatalog = catalog.source !== 'supabase';
  return {
    title: product ? product.name : 'Product not found',
    description: product
      ? `${isSampleCatalog ? 'Compare sample prices' : 'Compare listed seller prices'} for ${product.name} across markets in Nigeria on Harvest Basket.`
      : 'Food product not found in the Harvest Basket catalogue.'
  };
}

export default async function ProductPage({ params }) {
  const { id } = await params;
  const catalog = await fetchCatalog();
  const product = catalog.products.find((item) => item.id === id);
  if (!product) notFound();
  const isSampleCatalog = catalog.source !== 'supabase';

  const sellers = [...(product.sellers || [])].sort((a, b) => a.price - b.price);
  const lowest = lowestPrice(product);
  const lastUpdated = sellers.reduce((latest, seller) => (
    seller.price_updated_at && (!latest || seller.price_updated_at > latest)
      ? seller.price_updated_at
      : latest
  ), null);
  const unit = getUnit(product.name);
  const shareText = encodeURIComponent(
    isSampleCatalog
      ? `Check the sample prices for ${product.name} on Harvest Basket.`
      : `Compare seller prices for ${product.name} on Harvest Basket.`
  );
  const related = catalog.products
    .filter((item) => item.id !== product.id && item.category === product.category)
    .slice(0, 4);

  return (
    <>
      <StoreHeader isSampleCatalog={isSampleCatalog} />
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
              {isSampleCatalog ? <span className="media-tag">Sample</span> : null}
              <img
                src={product.image}
                alt={isSampleCatalog ? `${product.name} — sample product photo` : `${product.name} product image`}
              />
              <p>Product image is illustrative and may not depict the exact seller listing.</p>
            </div>

            <div className="detail-copy">
              <span className="section-tag"><Icon name="tag" /> {product.categoryLabel}</span>
              <h1>{product.name}</h1>
              <p className="detail-description">{product.description || 'No product description has been supplied for this listing yet.'}</p>
              <div className="detail-meta">
                <span><Icon name="tag" /> {unit}</span>
                <span><Icon name="map-pin" /> {product.location}</span>
                <span><Icon name="building" /> {product.shop}</span>
                <span><Icon name="basket" /> {sellers.length}{isSampleCatalog ? ' sample' : ''} {sellers.length === 1 ? 'offer' : 'offers'}</span>
              </div>
              <div className="detail-price">
                <div>
                  <span className="mini-label">{isSampleCatalog ? 'Lowest sample price' : 'Lowest listed price'}</span>
                  <strong>{formatPrice(lowest)}</strong>
                </div>
              </div>
              <p className="detail-note">
                <Icon name="info" /> {isSampleCatalog
                  ? 'Demo catalogue price — illustrative only, not a verified live market quote.'
                  : 'Current catalogue listing price. Seller availability and price are checked again when you place an order.'}
              </p>
              <p className="detail-note">
                <Icon name="clock" /> {lastUpdated
                  ? `Last catalogue update: ${formatDateTime(lastUpdated)}.`
                  : 'No update timestamp is available for this seller listing.'}
              </p>
              <ProductPurchaseOptions product={product} sellers={sellers} unit={unit} />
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
              <span className="section-tag"><Icon name="chart" /> {isSampleCatalog ? 'Sample seller prices' : 'Seller prices'}</span>
              <h2>Compare offers for this item</h2>
              <p>{isSampleCatalog
                ? 'The lowest sample price is highlighted. Sample catalogue listings cannot be ordered.'
                : 'Prices are checked again when an order is submitted. Delivery fees are confirmed separately.'}</p>
            </div>
            <div className="compare-table-wrap">
              <table className="compare-table">
                <caption className="sr-only">{isSampleCatalog ? 'Sample seller prices' : 'Seller prices'} for {product.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Seller</th>
                    <th scope="col">Location</th>
                    <th scope="col">Note</th>
                    <th scope="col">{isSampleCatalog ? 'Sample price' : 'Price'}</th>
                  </tr>
                </thead>
                <tbody>
                  {sellers.map((seller, index) => (
                    <tr key={`${seller.shop}-${seller.location}-${index}`} className={index === 0 ? 'best-row' : undefined}>
                      <td><strong>{seller.shop}</strong></td>
                      <td>{seller.location}</td>
                      <td>{seller.note || (isSampleCatalog ? 'Sample listing' : 'Seller listing')}</td>
                      <td>
                        <strong>{formatPrice(seller.price)}</strong>
                        {index === 0 ? <span className="best-price-tag">{isSampleCatalog ? 'Lowest sample price' : 'Lowest listed price'}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <PriceHistory productId={product.id} />

          <section className="detail-report" aria-label={`Report an incorrect price for ${product.name}`}>
            <CustomerFeedbackForm mode="price_report" productId={product.id} />
          </section>

          {related.length ? (
            <section className="detail-related">
              <div className="section-heading heading-split">
                <div>
                  <span className="section-tag"><Icon name="grid" /> More to compare</span>
                  <h2>{isSampleCatalog ? 'Similar sample food items' : 'Similar foods to compare'}</h2>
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
                      <img src={item.image} alt={`${item.name} product image`} loading="lazy" />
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
