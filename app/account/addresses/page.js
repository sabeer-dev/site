import AccountPage from '../../../components/customer-auth/AccountPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My addresses', robots: { index: false, follow: false } };

export default function CustomerAddressesPage() {
  return <AccountPage nextPath="/account/addresses" />;
}
