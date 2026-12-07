import AuthForm from '../../../components/customer-auth/AuthForm';

export const metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot" />;
}
