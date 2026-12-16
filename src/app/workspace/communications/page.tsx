import { redirect } from 'next/navigation';

export default function AdminCommunicationsRedirectPage() {
  redirect('/workspace/communications/notifications');
}
