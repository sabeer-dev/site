import { Icon } from './Icons';
import { steps } from '../data/catalog';

export default function StepsSection() {
  return (
    <section className="section steps-section" id="how-it-works">
      <div className="container">
        <div className="section-heading">
          <span className="section-tag"><Icon name="sparkles" /> How it works</span>
          <h2>Three steps to a smarter purchase</h2>
          <p>No complicated process. Just a clearer way to decide what goes into your basket and what you pay.</p>
        </div>
        <div className="steps-grid">
          {steps.map((step) => (
            <article className="step-card" key={step.number}>
              <span className="step-number">{step.number}</span>
              <span className="step-icon"><Icon name={step.icon} /></span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
