import { redirect } from 'next/navigation';

export default function AdminContentRedirectPage() {
  redirect('/workspace/content/profile');
}
