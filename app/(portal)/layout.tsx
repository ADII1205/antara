import { requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Auth is enforced here for every portal route. Individual pages also call
// requireUser(path) so a redirect can return the person to the right record.
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
