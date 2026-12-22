
import React, { useState } from 'react';
import { useHistory } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import NativeAdManager from '../../services/NativeAdManager';

import {
  IonModal,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonIcon,
  IonContent,
  IonFooter,
} from '@ionic/react';

import {
  closeOutline,
  sparklesOutline,
  checkmarkCircleOutline,
  airplaneOutline,
  cashOutline,
  repeatOutline,
  peopleOutline,
  pricetagsOutline,
  statsChartOutline,
  documentTextOutline,
  cloudDoneOutline,
  chevronDownOutline,
} from 'ionicons/icons';

import './PremiumFeaturesModal.css';


export interface PremiumFeatureItem {
  id: string;
  titleKey: string;
  summaryKey: string;
  highlightsKeys: string[];
  icon: string;
  accentColor: string;
}


const FEATURES: PremiumFeatureItem[] = [
  {
    id: 'travel-mode',
    titleKey: 'premiumFeatures.items.travelMode.title',
    summaryKey: 'premiumFeatures.items.travelMode.summary',
    highlightsKeys: [
      'premiumFeatures.items.travelMode.highlights.separateExpenses',
      'premiumFeatures.items.travelMode.highlights.destinationCurrency',
      'premiumFeatures.items.travelMode.highlights.independentFinances',
    ],
    icon: airplaneOutline,
    accentColor: '#cd1c18',
  },
  {
    id: 'multi-currency',
    titleKey: 'premiumFeatures.items.multiCurrency.title',
    summaryKey: 'premiumFeatures.items.multiCurrency.summary',
    highlightsKeys: [
      'premiumFeatures.items.multiCurrency.highlights.multipleCurrencies',
      'premiumFeatures.items.multiCurrency.highlights.automaticConversion',
      'premiumFeatures.items.multiCurrency.highlights.preferredCurrencies',
    ],
    icon: cashOutline,
    accentColor: '#FF6A00',
  },
  {
    id: 'recurrent-expenses',
    titleKey: 'premiumFeatures.items.recurringExpenses.title',
    summaryKey: 'premiumFeatures.items.recurringExpenses.summary',
    highlightsKeys: [
      'premiumFeatures.items.recurringExpenses.highlights.repeatingExpenses',
      'premiumFeatures.items.recurringExpenses.highlights.intervals',
      'premiumFeatures.items.recurringExpenses.highlights.ongoingCommitments',
    ],
    icon: repeatOutline,
    accentColor: '#ffc600',
  },
  {
    id: 'shared-subscription',
    titleKey: 'premiumFeatures.items.sharedSubscription.title',
    summaryKey: 'premiumFeatures.items.sharedSubscription.summary',
    highlightsKeys: [
      'premiumFeatures.items.sharedSubscription.highlights.invitePerson',
      'premiumFeatures.items.sharedSubscription.highlights.sharedInformation',
      'premiumFeatures.items.sharedSubscription.highlights.individualOwnership',
    ],
    icon: peopleOutline,
    accentColor: '#008800',
  },
  {
    id: 'unlimited-categories',
    titleKey: 'premiumFeatures.items.unlimitedCategories.title',
    summaryKey: 'premiumFeatures.items.unlimitedCategories.summary',
    highlightsKeys: [
      'premiumFeatures.items.unlimitedCategories.highlights.categories',
      'premiumFeatures.items.unlimitedCategories.highlights.subcategories',
      'premiumFeatures.items.unlimitedCategories.highlights.customize',
    ],
    icon: pricetagsOutline,
    accentColor: '#4682B4',
  },
  {
    id: 'statistics',
    titleKey: 'premiumFeatures.items.statistics.title',
    summaryKey: 'premiumFeatures.items.statistics.summary',
    highlightsKeys: [
      'premiumFeatures.items.statistics.highlights.pieCharts',
      'premiumFeatures.items.statistics.highlights.doughnutCharts',
      'premiumFeatures.items.statistics.highlights.barCharts',
      'premiumFeatures.items.statistics.highlights.lineCharts',
    ],
    icon: statsChartOutline,
    accentColor: '#00509d',
  },
  {
    id: 'exports',
    titleKey: 'premiumFeatures.items.exports.title',
    summaryKey: 'premiumFeatures.items.exports.summary',
    highlightsKeys: [
      'premiumFeatures.items.exports.highlights.formats',
      'premiumFeatures.items.exports.highlights.byCategory',
      'premiumFeatures.items.exports.highlights.chronological',
    ],
    icon: documentTextOutline,
    accentColor: '#692A97',
  },
  {
    id: 'cloud-sync',
    titleKey: 'premiumFeatures.items.cloudSync.title',
    summaryKey: 'premiumFeatures.items.cloudSync.summary',
    highlightsKeys: [
      'premiumFeatures.items.cloudSync.highlights.automaticSync',
      'premiumFeatures.items.cloudSync.highlights.connectedDevices',
      'premiumFeatures.items.cloudSync.highlights.noTransfers',
    ],
    icon: cloudDoneOutline,
    accentColor: '#a04b90',
  },
];


interface PremiumFeaturesModalProps {
  isOpen: boolean;
  onDidDismiss: () => void;
}


const PremiumFeaturesModal: React.FC<PremiumFeaturesModalProps> = ({
  isOpen,
  onDidDismiss,
}) => {
  const { t } = useTranslation();
  const history = useHistory();

  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);

  const toggleFeature = (id: string) => {
    setExpandedFeature((current) => current === id ? null : id);
  };

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={() => {
        setExpandedFeature(null);
        onDidDismiss();
      }}
      className="premium-features-modal"
      onIonModalWillPresent={() =>
        NativeAdManager.openOverlay('myModal')
      }
      onIonModalDidDismiss={() =>
        NativeAdManager.closeOverlay('myModal')
      }
    >
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>
            {t('premiumFeatures.title')}
          </IonTitle>

          <IonButtons slot="end">
            <IonButton
              onClick={onDidDismiss}
              aria-label={t('premiumFeatures.close')}
            >
              <IonIcon icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent className="ion-padding">
        <p className="premium-modal-subtitle">
          {t('premiumFeatures.subtitle')}
        </p>

        <div className="premium-features-list">
          {FEATURES.map((feature) => {
            const isExpanded = expandedFeature === feature.id;

            return (
              <div
                key={feature.id}
                className={`premium-feature-accordion ${
                  isExpanded ? 'expanded' : ''
                }`}
              >
                <button
                  type="button"
                  className="premium-feature-row"
                  onClick={() => toggleFeature(feature.id)}
                  aria-expanded={isExpanded}
                >
                  <div
                    className="premium-feature-icon-wrap"
                    style={{
                      '--feature-accent': feature.accentColor,
                    } as React.CSSProperties}
                  >
                    <IonIcon icon={feature.icon} />
                  </div>

                  <div className="premium-feature-info">
                    <h4 className="premium-feature-title">
                      {t(feature.titleKey)}
                    </h4>

                    <p className="premium-feature-summary">
                      {t(feature.summaryKey)}
                    </p>
                  </div>

                  <IonIcon
                    icon={chevronDownOutline}
                    className="premium-feature-chevron"
                  />
                </button>

                {isExpanded && (
                  <div className="premium-feature-details">
                    {feature.highlightsKeys.map((highlightKey) => (
                      <div
                        key={highlightKey}
                        className="premium-feature-highlight"
                      >
                        <IonIcon
                          icon={checkmarkCircleOutline}
                          color="success"
                        />

                        <span>{t(highlightKey)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </IonContent>

      <IonFooter className="ion-no-border premium-modal-footer">
        <IonButton
          expand="block"
          shape="round"
          className="premium-subscribe-cta"
          onClick={() => {
            onDidDismiss();
            history.push('/app/getpremium');
          }}
        >
          <IonIcon slot="start" icon={sparklesOutline} />
          {t('premiumFeatures.unlock')}
        </IonButton>
      </IonFooter>
    </IonModal>
  );
};

export default PremiumFeaturesModal;
