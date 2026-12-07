import AuthForm from '../../../components/customer-auth/AuthForm';

export const metadata = { title: 'Choose a new password' };

export default function ResetPasswordPage() {
  return <AuthForm mode="reset" />;
}
