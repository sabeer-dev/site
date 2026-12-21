import Link from 'next/link';
import { Icon } from '../Icons';

const options = [
  {
    href: '/account/setup/customer',
    role: 'customer',
    icon: 'basket',
    eyebrow: 'Customer',
    title: 'I want to buy food products',
    description: 'Browse foodstuffs from listed sellers and keep your order requests in one place.',
    points: [
      'Browse food products.',
      'Compare prices.',
      'Place orders.',
      'Manage deliveries.'
    ],
    action: 'Continue as a customer'
  },
  {
    href: '/account/setup/seller',
    role: 'seller',
    icon: 'building',
    eyebrow: 'Seller',
    title: 'I want to sell food products',
    description: 'Set up your store profile and start reaching customers on Harvest Basket.',
    points: [
      'Create a seller store.',
      'Add and manage products.',
      'Manage prices.',
      'Receive customer orders.'
    ],
    action: 'Continue as a seller'
  }
];

export default function RoleSelection({ fullName, email }) {
  const firstName = (fullName || '').trim().split(/\s+/).filter(Boolean)[0];

  return (
    <main className="hb-auth-page hb-role-page">
      <section className="hb-role-shell" aria-labelledby="hb-role-title">
        <Link className="hb-auth-back" href="/">← Back to Harvest Basket</Link>
        <span className="hb-auth-eyebrow">Account setup</span>
        <h1 id="hb-role-title">How would you like to use Harvest Basket?</h1>
        <p className="hb-auth-description hb-role-intro">
          {firstName ? `Welcome${firstName ? `, ${firstName}` : ''}. ` : 'Welcome. '}
          Choose the account type that fits you. You can complete your setup in the next step.
        </p>
        {email ? <p className="hb-role-email">Signed in as <strong>{email}</strong></p> : null}

        <div className="hb-role-grid">
          {options.map((option) => (
            <Link key={option.role} className="hb-role-card" href={option.href}>
              <span className="hb-role-icon"><Icon name={option.icon} /></span>
              <span className="hb-role-eyebrow">{option.eyebrow}</span>
              <h2>{option.title}</h2>
              <p>{option.description}</p>
              <ul className="hb-role-list">
                {option.points.map((point) => (
                  <li key={point}><Icon name="check" /> <span>{point}</span></li>
                ))}
              </ul>
              <span className="hb-role-action">{option.action} <Icon name="arrow-right" /></span>
            </Link>
          ))}
        </div>

        <p className="hb-role-note">
          Your account type is saved securely to your Harvest Basket profile.
        </p>
      </section>
    </main>
  );
}
