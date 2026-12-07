import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My profile', robots: { index: false, follow: false } };

export default function CustomerProfilePage() {
  return <AccountPage nextPath="/account/profile" />;
}
