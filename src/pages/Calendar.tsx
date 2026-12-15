import React, { useRef, useState, useEffect } from 'react';
import dayjs, { Dayjs } from "dayjs";
import { useTranslation } from 'react-i18next';
import { useExpense } from '../context/ExpenseContext';
import { useUser } from '../context/UserContext';
import { Capacitor } from '@capacitor/core';
import { useIonViewDidEnter, useIonViewWillLeave } from '@ionic/react';

import {
  NativeAdTemplate
} from '@capacitor-community/admob';

import NativeAdManager from '../services/NativeAdManager';

import ExpenseCalendar from '../components/ExpenseCalendar';
import IntervalToolbar from '../components/IntervalToolbar';
import PlannerList from '../components/PlannerList';

// Ionic's components
import { 
  IonBackButton,
  IonButtons, 
  IonContent, 
  IonHeader,
  IonIcon, 
  IonPage,
  IonToolbar 
} from '@ionic/react';

// Styles
import '../Main.css';
import './Calendar.css';

import { calendarOutline, listOutline } from 'ionicons/icons';
import PlannerEstimatedCard from '../components/PlannerEstimatedCard';

const PLANNER_FEED_ID = 'planner-feed';

const Calendar: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { checkExpense } = useExpense(); // Access the addExpense function from the context
  const { user } = useUser();
  const weekStartDay = user.weekStartDay; 
  const targetRef = useRef<HTMLDivElement | null>(null);
  const [currentDate, setCurrentDate] = useState<Dayjs>(() =>
    dayjs().locale(i18n.language)
  ); // Store selected date

  const [viewMode, setViewMode] = useState<'calendar' | 'planner'>('calendar');
  const [shouldScroll, setShouldScroll] = useState(false);
  // Add a new state to manage the active highlight status
  const [highlightActive, setHighlightActive] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState(0);
  const [plannerAdFeedReady, setPlannerAdFeedReady] = useState(false);

  useEffect(() => {
    setCurrentDate(prev => prev.locale(i18n.language));
  }, [i18n.language]);

  // Create the small native ad feed when entering Calendar
  useIonViewDidEnter(() => {
    const initializeFeed = async () => {

      if (user?.isPremium || !Capacitor.isNativePlatform()) {
        setPlannerAdFeedReady(false);
        return;
      }

      try {
        await NativeAdManager.createFeed({
          feedId: PLANNER_FEED_ID,
          template: NativeAdTemplate.Small,
          isPremium: Boolean(user?.isPremium),
          isTesting: true
        });

        setPlannerAdFeedReady(true);

      } catch (error) {
        console.error('Error initializing planner ad feed:', error);
        setPlannerAdFeedReady(false);
      }
    };

    void initializeFeed();
  });

  // Destroy the feed when leaving Calendar
  useIonViewWillLeave(() => {
    setPlannerAdFeedReady(false);
    void NativeAdManager.destroyFeed(PLANNER_FEED_ID);
  });

  // Destroy the feed if the user becomes premium
  useEffect(() => {
    if (user?.isPremium) {
      setPlannerAdFeedReady(false);
      void NativeAdManager.destroyFeed(PLANNER_FEED_ID);
    }
  }, [user?.isPremium]);

  const handleDateChange = (newDate: Dayjs) => {
    // 🚨 1. Reset the highlight state
    setHighlightActive(false); 
  
    // 2. Update the date
    setCurrentDate(newDate); 
  
    // 3. Ensure scroll is off (optional, but safe)
    setShouldScroll(false); 
    
    // 4. If the view is 'planner', switch back to 'calendar'
    // to force the user to select a date in the new interval, 
    // or stay on 'planner' but without a highlight. 
    // We'll assume the goal is just to clear the highlight and keep the view.
  };

  const handleTodayRendered = () => {
    // 1. Scroll logic remains tied to 'shouldScroll'
    if (shouldScroll) {
      setTimeout(() => {
        targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setShouldScroll(false); // Clears the scroll flag immediately after scroll is initiated
        // 🚨 DO NOT reset highlightActive here—it stays TRUE until the date changes
      }, 100);
    }
  };

  const toggleViewMode = () => {
    // When toggling the view mode manually, DO NOT allow scrolling
    setViewMode((prev) => (prev === 'calendar' ? 'planner' : 'calendar'));
    setShouldScroll(false); 

    // 🚨 Set highlightActive to false when the view changes.
    setHighlightActive(false);
  };

  
  return (
    <IonPage>
      <IonHeader className='page-header ion-no-border'> 
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          
          <IonButtons slot="end">
            <IonIcon
              className="top-toolbar-icon-btn mr-10"  
              icon={viewMode === 'calendar' ? listOutline : calendarOutline}
              onClick={toggleViewMode}
            />
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent className="calendar-page-content">
          {/* Screen Header */}
          <div className='centered-container mt-10'> 
            <h2 className='screen-title-0'>{viewMode === 'calendar' ? t('calendar.calendar') : t('calendar.forecast')}</h2>
          </div>

          {viewMode === 'planner' && (
            <PlannerEstimatedCard
              totalSpent={estimatedTotal}
            />
          )}

          <IntervalToolbar    
            selectedInterval='monthly'
            currentDate={currentDate}
            setCurrentDate={handleDateChange} // Update date from IntervalToolbar 
            weekStartDay={weekStartDay}
          />
        
          {viewMode === 'calendar' ? (
            <ExpenseCalendar  
              currentDate={currentDate} 
              weekStartDay={weekStartDay}
              onDayClick={(day) => {
                setCurrentDate(day);     // 1. Set the specific date
                setViewMode('planner');  // 2. Switch to planner mode
                setShouldScroll(true);   // 3. 💡 Set the flag to TRUE
                setHighlightActive(true);
              }}
            />
          ) : (
            <div className='planner'>
              <PlannerList
                selectedInterval='monthly'
                currentDate={currentDate}
                targetRef={targetRef}
                onTodayRendered={handleTodayRendered}
                scroll={shouldScroll}
                highlightActive={highlightActive}
                onEstimatedTotalChange={setEstimatedTotal}
                nativeAdFeedId={
                  plannerAdFeedReady ? PLANNER_FEED_ID : undefined
                }
                nativeAdSlotKey="planner-inline-ad"
              />
            </div>
          )}
      </IonContent>
    </IonPage>
  );
};

export default Calendar;