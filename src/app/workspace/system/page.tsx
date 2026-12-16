import { redirect } from 'next/navigation';

export default function AdminSystemRedirectPage() {
  redirect('/workspace/system/appearance');
}
