import Image from 'next/image';
import { Icon } from '../Icons';

export default function About({ productCount }) {
  return (
    <section className="hb-section hb-about" id="about-us">
      <div className="hb-container hb-about-grid">
        <div className="hb-about-visual" data-reveal>
          <div className="hb-about-main">
            <Image src="/assets/products/vegetable-oil.jpg" alt="Cooking oil and kitchen foodstuffs" fill sizes="(max-width: 900px) 100vw, 520px" />
          </div>
          <div className="hb-about-small">
            <Image src="/assets/products/fresh-pepper.jpg" alt="Fresh peppers" fill sizes="180px" />
          </div>
          <span className="hb-about-sticker"><Icon name="leaf" /> Fresh picks</span>
        </div>
        <div className="hb-about-copy" data-reveal>
          <span className="hb-kicker"><Icon name="sprout" /> About us</span>
          <h2>Made for the way Nigeria shops for food</h2>
          <p>
            Harvest Basket brings everyday foodstuffs into one clean marketplace. From rice and beans
            to fresh produce and cooking essentials, we make it easier to see what is available and
            what it costs before you buy.
          </p>
          <p>
            Browse {productCount} catalogue items, compare offers from listed sellers and build a basket
            that suits your needs — all from one place. Prices are set by sellers and can change, so
            confirm the final price before you pay.
          </p>
          <div className="hb-about-points">
            <span><Icon name="check-circle" /> Clear product information</span>
            <span><Icon name="check-circle" /> Seller and city details</span>
            <span><Icon name="check-circle" /> Easy basket building</span>
          </div>
        </div>
      </div>
    </section>
  );
}
