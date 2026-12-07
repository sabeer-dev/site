import AuthForm from '../../../components/customer-auth/AuthForm';

export const metadata = { title: 'Create customer account' };

export default function CustomerRegistrationPage() {
  return <AuthForm mode="register" />;
}
