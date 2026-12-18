import React from 'react';
import { IonButton, IonIcon } from '@ionic/react';
import { arrowForwardOutline } from 'ionicons/icons';
import { useTranslation } from 'react-i18next';
import { useIonRouter } from '@ionic/react';

import './SmallHouseAd.css';

const SmallHouseAd: React.FC = () => {
  const { t } = useTranslation();
  const router = useIonRouter();

  return (
    <div className="small-house-ad">
      <div className="small-house-ad__content">
        <div className="small-house-ad__text">
          <strong>Get more from Expense Tracker</strong>
          <span>
            Unlock Premium features and enjoy a more powerful
            expense tracking experience.
          </span>
        </div>

        <IonButton
          size="small"
          fill="solid"
          className="small-house-ad__button"
          onClick={() => router.push('/app/getpremium', 'forward')}
        >
          Explore
          <IonIcon slot="end" icon={arrowForwardOutline} />
        </IonButton>
      </div>

      <div className="small-house-ad__sponsored">
        Sponsored
      </div>
    </div>
  );
};

export default SmallHouseAd;