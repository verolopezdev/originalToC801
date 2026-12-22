
import React, { useEffect, useState } from 'react';
import { IonIcon } from '@ionic/react';
import { arrowForwardOutline } from 'ionicons/icons';
import { useIonRouter } from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { useUser } from '../context/UserContext';

import './SmallHouseAd.css';

interface SmallAdFeature {
  id: string;
  titleKey: string;
  descriptionKey: string;
  image: string;
}

// =========================================
// PREMIUM FEATURES
// =========================================

const smallAdFeatures: SmallAdFeature[] = [
  {
    id: 'travel',
    titleKey: 'smallAd.travel.title',
    descriptionKey: 'smallAd.travel.description',
    image: '/assets/ads/man-phone.png',
  },
  {
    id: 'multi-currency',
    titleKey: 'smallAd.currency.title',
    descriptionKey: 'smallAd.currency.description',
    image: '/assets/ads/woman-currency.png',
  },
  {
    id: 'recurring',
    titleKey: 'smallAd.recurring.title',
    descriptionKey: 'smallAd.recurring.description',
    image: '/assets/ads/man-phone.png',
  },
  {
    id: 'charts',
    titleKey: 'smallAd.charts.title',
    descriptionKey: 'smallAd.charts.description',
    image: '/assets/ads/woman-currency.png',
  },
  {
    id: 'sharing',
    titleKey: 'smallAd.sharing.title',
    descriptionKey: 'smallAd.sharing.description',
    image: '/assets/ads/man-phone.png',
  },
  {
    id: 'cloud',
    titleKey: 'smallAd.cloud.title',
    descriptionKey: 'smallAd.cloud.description',
    image: '/assets/ads/woman-currency.png',
  },
];

// =========================================
// COMPONENT
// =========================================

const SmallHouseAd: React.FC = () => {
  const router = useIonRouter();
  const { t } = useTranslation();
  const { user } = useUser();

  // Randomly select a feature when mounted.
  const [feature] = useState<SmallAdFeature>(() => {
    const index = Math.floor(Math.random() * smallAdFeatures.length);
    return smallAdFeatures[index];
  });

  // Detect system appearance.
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };

    media.addEventListener('change', handleChange);

    return () => {
      media.removeEventListener('change', handleChange);
    };
  }, []);

  // Resolve actual appearance from user preference.
  const isDark =
    user?.theme === 'dark' ||
    (user?.theme === 'system' && systemDark);


  return (
    <div 
      className="small-house-ad"
    >

      {/* Main content */}
      <div className="small-house-ad__main">

        <div className="small-house-ad__headline">
          {t(feature.titleKey)}
        </div>

        <p className="small-house-ad__description">
          {t(feature.descriptionKey)}
        </p>

        <button
          type="button"
          className="small-house-ad__button"
          onClick={() => router.push('/app/getpremium', 'forward')}
        >
          {t('smallAd.explorePremium')}
          <IonIcon icon={arrowForwardOutline} />
        </button>

      </div>

      {/* Feature image */}
      <div className="small-house-ad__image">
        <img
          src={feature.image}
          alt=""
          className="small-house-ad__image-image"
        />
      </div>

    </div>
  );
};

export default SmallHouseAd;
