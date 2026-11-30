import { Icon } from './Icons';

export default function StatsSection({ productCount, categoryCount, locationCount, sellerCount, source }) {
  const stats = [
    { icon: 'basket', value: productCount, label: 'Food products' },
    { icon: 'grid', value: categoryCount, label: 'Food categories' },
    { icon: 'map-pin', value: locationCount, label: 'Locations' },
    { icon: 'building', value: sellerCount, label: 'Seller listings' }
  ];

  return (
    <section className="stats-section" aria-label="Catalogue statistics">
      <div className="container stats-grid">
        {stats.map((item) => (
          <article className="stat-card" key={item.label}>
            <span className="stat-icon"><Icon name={item.icon} /></span>
            <div>
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          </article>
        ))}
      </div>
      <p className="stats-footnote">
        <Icon name="info" />
        Counts come from the {source === 'supabase' ? 'Supabase catalogue' : 'bundled sample catalogue'}.
        Seller listings are sample rows, not verified sellers.
      </p>
    </section>
  );
}
