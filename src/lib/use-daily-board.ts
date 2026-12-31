import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { getSessionUserId } from '@/lib/accounts';
import { getDailyBoard, pauseCalendarWatch, refreshDailyBoard, subscribeDailyBoard, watchCalendarDate } from '@/lib/daily-board';
import { onAppReturn } from '@/lib/evolution';

export function useDailyBoard(dateKey?: string | null) {
  const board = useSyncExternalStore(subscribeDailyBoard, getDailyBoard, getDailyBoard);
  const userId = getSessionUserId();

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        return;
      }
      if (dateKey) {
        pauseCalendarWatch();
        void refreshDailyBoard(userId, dateKey);
        return;
      }
      void refreshDailyBoard(userId);
      watchCalendarDate(userId);
    }, [userId, dateKey]),
  );

  // Leitura que falhou: tenta de novo quando a conexão ou o aplicativo volta, sem exigir troca de aba.
  const failed = board.notice !== '';
  useEffect(() => {
    if (!userId || !failed) {
      return;
    }
    return onAppReturn(() => {
      void refreshDailyBoard(userId, dateKey ?? undefined);
    });
  }, [userId, failed, dateKey]);

  return board;
}
