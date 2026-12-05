import { Icon } from '../Icons';

export default function Cta({ onScroll }) {
  return (
    <section className="hb-cta" id="cta">
      <div className="hb-container hb-cta-inner" data-reveal>
        <div>
          <span className="hb-kicker hb-kicker-light"><Icon name="leaf" /> Start today</span>
          <h2>Your Everyday Food Shopping Starts Here!</h2>
          <p>Get the foodstuffs you need without stress. Explore our marketplace today.</p>
        </div>
        <button className="hb-btn hb-btn-accent hb-btn-lg" type="button" onClick={() => onScroll('browse-products')}>
          Start Shopping <Icon name="arrow-right" />
        </button>
      </div>
    </section>
  );
}
