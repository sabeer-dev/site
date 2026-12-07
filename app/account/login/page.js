import AuthForm from '../../../components/customer-auth/AuthForm';

export const metadata = { title: 'Customer sign in' };

export default function CustomerLoginPage() {
  return <AuthForm mode="login" />;
}
