import { router } from 'expo-router';
import { useEffect } from 'react';

import { getSessionUserId } from '@/lib/accounts';
import { useSessionUserId } from '@/lib/session-user';

export { isPrivatePath, listPrivatePaths } from '@/lib/private-paths';

export function useRequireSession() {
  const userId = useSessionUserId();
  const signedIn = userId !== null;

  useEffect(() => {
    if (!getSessionUserId()) {
      router.replace('/');
    }
  }, [userId]);

  return signedIn;
}
