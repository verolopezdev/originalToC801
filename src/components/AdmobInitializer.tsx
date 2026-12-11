
import { useEffect } from 'react';
import { initializeAdMob } from '../services/Admob';

const AdMobInitializer: React.FC = () => {
  useEffect(() => {
    initializeAdMob().catch((error) => {
      console.error('[AdMob] Startup initialization failed:', error);
    });
  }, []);

  return null;
};

export default AdMobInitializer;
