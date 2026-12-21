import Link from 'next/link';
import { Icon } from '../Icons';

export default function Cta() {
  return (
    <section className="hb-cta" id="cta">
      <div className="hb-container hb-cta-inner" data-reveal>
        <div>
          <span className="hb-kicker hb-kicker-light"><Icon name="leaf" /> Start today</span>
          <h2>Shop Smart. Eat Better.</h2>
          <p>Find quality foodstuffs at fair prices — all in one marketplace.</p>
        </div>
        <Link className="hb-btn hb-btn-accent hb-btn-lg" href="/shop">
          Start Shopping <Icon name="arrow-right" />
        </Link>
      </div>
    </section>
  );
}
