import { redirect } from 'next/navigation';

function queryString(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (Array.isArray(value)) {
      value.forEach((entry) => {
        if (entry != null) query.append(key, String(entry));
      });
    } else if (value != null) {
      query.set(key, String(value));
    }
  }
  const value = query.toString();
  return value ? `?${value}` : '';
}

export default async function LegacyRegisterPage({ searchParams }) {
  const params = await searchParams;
  redirect(`/register${queryString(params)}`);
}
