
import { AdMob } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';

let initializationPromise: Promise<void> | null = null;

export const initializeAdMob = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    try {
      await AdMob.initialize({
        initializeForTesting: true,
      });

      console.log('[AdMob] Initialized successfully');
    } catch (error) {
      initializationPromise = null;
      console.error('[AdMob] Initialization failed:', error);
      throw error;
    }
  })();

  return initializationPromise;
};
