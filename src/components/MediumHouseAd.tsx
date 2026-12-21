import React, { useEffect, useState } from 'react';
import { IonIcon, useIonRouter } from '@ionic/react';
import { arrowForwardOutline } from 'ionicons/icons';
import { useUser } from '../context/UserContext';
import { useTranslation } from 'react-i18next';


import './MediumHouseAd.css';

const MediumHouseAd: React.FC = () => {
  const { t } = useTranslation();
  
  const router = useIonRouter();
  const { user } = useUser();

  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  // Listen for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const isDarkMode =
    user?.mode === 'dark' ||
    (user?.mode === 'system' && systemDark);

  const adImage = isDarkMode
    ? '/assets/ads/medium-ad-dark.png'
    : '/assets/ads/medium-ad-light.png';

  return (
    <div className="medium-house-ad">

      <div className="medium-house-ad__main">

      <div className="medium-house-ad__headline">
        {t('mediumAd.headline')}
        <span>{t('mediumAd.headlineHighlight')}</span>
      </div>

      <p className="medium-house-ad__description">
        {t('mediumAd.description')}
      </p>

      <button
        type="button"
        className="medium-house-ad__button"
        onClick={() => router.push('/app/getpremium', 'forward')}
      >
        {t('mediumAd.button')}
        <IonIcon icon={arrowForwardOutline} />
      </button>

      </div>

      <div className="medium-house-ad__screen">
        <img
          src={adImage}
          alt=""
          className="medium-house-ad__screen-image"
        />
      </div>

    </div>
  );
};

export default MediumHouseAd;