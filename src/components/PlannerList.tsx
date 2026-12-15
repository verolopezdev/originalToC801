import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import NativeAdSlot from './NativeAdSlot';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, Expense, Category, Subcategory, ParsedExpense, RecurringSeries } from '../db';
import dayjs, { Dayjs } from 'dayjs';
import FormattedDate from './FormattedDate';
import { getAllExpenses } from '../utils/getAllExpenses';


import {
  IonItemDivider
} from '@ionic/react';


// App components
import TransactionItem from './TransactionItem'; 


// Custom hooks
import { useExpense } from '../context/ExpenseContext';


// Utility functions
import { getDateRangeForInterval } from '../utils/getDateRangeForInterval';

// Styles
import '../Main.css';
import '../pages/Calendar.css';


interface Props {
  selectedInterval: "weekly" | "monthly" | "yearly";
  currentDate: Dayjs;
	targetRef: React.MutableRefObject<HTMLDivElement | null>; // mutable
	onTodayRendered?: () => void;
  scroll: boolean;
  highlightActive: boolean;
  onEstimatedTotalChange?: (total: number) => void;
  // Native ads
  nativeAdFeedId?: string;
  nativeAdSlotKey?: string;
}


const PlannerList: React.FC<Props> = ({ 
  selectedInterval, 
  currentDate,
	targetRef,  
	onTodayRendered,
  scroll,
  highlightActive,
  onEstimatedTotalChange,
  nativeAdFeedId,
  nativeAdSlotKey
}) => {
  const { t } = useTranslation();
  
	const { checkExpense } = useExpense();
  const todayStart = dayjs().startOf('day');
  const { start, end } = getDateRangeForInterval(selectedInterval, currentDate); // Get start & end date for the selected period
  const accounts = useLiveQuery(() => db.accounts.toArray());
  const getCategory = (categoryId: string) => categories?.find(c => c.categoryId === categoryId);
  const getSubcategory = (subcategoryId: string) => subcategories?.find(sc => sc.subcategoryId === subcategoryId);
  const getAccountName = (accountId : string) => accounts?.find(ac => ac.accountId === accountId);
	const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  // NEW: State to store recurring series data, keyed by seriesId
  const [recurringSeriesMap, setRecurringSeriesMap] = useState<Record<string, RecurringSeries>>({});
  // State to control when the "No transactions" message is allowed to show
  const [showFallback, setShowFallback] = useState(false);


	useEffect(() => {
		const loadCats = async () => {
			const [cats, subs] = await Promise.all([
				db.categories.toArray(),
				db.subcategories.toArray(),
			]);
	
			setCategories(cats);
			setSubcategories(subs);
		};
	
		loadCats();
	}, []);
	

  // 🔁 Load expenses AND recurring series data
  useEffect(() => {
    const loadData = async () => {
      const loadedExpenses = await getAllExpenses(start.toISOString(), end.toISOString());
      setExpenses(loadedExpenses); 

      // ⭐ ADD THIS HERE
      const estimatedTotal = loadedExpenses
      .filter(exp => exp.isActive !== 2)
      .reduce((sum, exp) => {
        const amount = exp.expenseAmountDefault ?? 0;

        return sum + amount;
      }, 0);

      onEstimatedTotalChange?.(estimatedTotal);

      // 1. Identify unique seriesIds from the loaded expenses
      const seriesIds = Array.from(new Set(
        loadedExpenses.map(exp => exp.seriesId).filter(id => id !== undefined && id !== null) as string[]
      ));

      // 2. Fetch the corresponding RecurringSeries data
      if (seriesIds.length > 0) {
        // Assuming you have a table 'recurringSeries' in your 'db' object
        const seriesData = await db.recurringSeries.where('seriesId').anyOf(seriesIds).toArray();
        
        // 3. Create a map for easy lookup
        const seriesMap = seriesData.reduce((acc, series) => {
          acc[series.seriesId] = series;
          return acc;
        }, {} as Record<string, RecurringSeries>);

        setRecurringSeriesMap(seriesMap);

      } else {
        setRecurringSeriesMap({});
      }
    };

    loadData();
  }, [currentDate, checkExpense]);


  // 💡 NEW useEffect for Fallback Delay
  useEffect(() => {
    let timer: NodeJS.Timeout;
    const DELAY_MS = 300; // Adjust this value (e.g., 300ms) for the desired delay

    // If there are no expenses, schedule the fallback message to appear
    if (expenses.length === 0) {
      // Reset immediately to hide any previous fallback
      setShowFallback(false); 
      
      timer = setTimeout(() => {
        // Only set to true after the delay
        setShowFallback(true);
      }, DELAY_MS);
    } else {
      // If expenses are found, ensure the fallback is hidden
      setShowFallback(false);
    }

    // Cleanup: Clear the timeout if the component unmounts or expenses change quickly
    return () => {
      clearTimeout(timer);
    };
  }, [expenses]); // Dependency on expenses list


  
  
  return (
    <div className='mt-0'>
      {expenses.length > 0 ? (
        (() => {
          // Count expenses across all date groups
          let expenseIndex = 0;
  
          return Object.entries(
            expenses
              .filter(exp => exp.isActive !== 2)
              .reduce((acc, exp) => {
                const dateKey = dayjs(exp.expenseDate)
                  .startOf('day')
                  .format('YYYY-MM-DD');
  
                acc[dateKey] = acc[dateKey] || [];
  
                acc[dateKey].push({
                  ...exp,
                  expenseDate: new Date(exp.expenseDate)
                });
  
                return acc;
              }, {} as Record<string, ParsedExpense[]>)
          ).map(([dateStr, group]) => {
  
            const isSelectedDate = dayjs(dateStr).isSame(currentDate, 'day');
  
            const finalHighlightClass =
              isSelectedDate && highlightActive
                ? 'selectedDay-divider'
                : '';
  
            return (
              <React.Fragment key={dateStr}>
  
                <IonItemDivider
                  className={`planner-divider ${finalHighlightClass}`}
                  ref={(el) => {
                    if (isSelectedDate && scroll && el) {
                      targetRef.current = el as unknown as HTMLDivElement;
                      onTodayRendered?.();
                    }
                  }}
                >
                  <FormattedDate
                    date={dayjs(dateStr, 'YYYY-MM-DD').toDate()}
                    format="fullNoYear"
                  />
                </IonItemDivider>
  
                {group.map((exp, idx) => {
  
                  // Global expense index, including previous date groups
                  const currentIndex = expenseIndex++;
  
                  const category = getCategory(exp.categoryId);
                  const subcategory = getSubcategory(exp.subcategoryId);
                  const accountName =
                    getAccountName(exp.accountId)?.accountName || '';
  
                  const amount =
                    exp.expenseAmountAlt > 0 ? exp.expenseAmountAlt :
                    exp.expenseAmountTrip > 0 ? exp.expenseAmountTrip :
                    exp.expenseAmountDefault;
  
                  const isProjected = dayjs(exp.expenseDate)
                    .startOf('day')
                    .isSameOrAfter(todayStart);
  
                  let estimatedAmount: number | undefined = undefined;
                  let autoLogged: boolean | undefined = undefined;
  
                  if (
                    isProjected &&
                    exp.seriesId &&
                    recurringSeriesMap[exp.seriesId]
                  ) {
                    const series = recurringSeriesMap[exp.seriesId];
                    estimatedAmount = series.estimatedAmount;
                    autoLogged = series.logAutomatically;
                  }
  
                  const categoryDisplayName = category
                    ? category.systemCategory
                      ? t(`categories.${category.categoryName}`)
                      : category.categoryName
                    : "";
  
                  return (
                    <React.Fragment key={exp.expenseId}>
  
                      <TransactionItem
                        categoryIcon={
                          subcategory?.subcategoryIcon ||
                          category?.categoryIcon || ""
                        }
                        categoryColor={
                          subcategory?.subcategoryColor ||
                          category?.categoryColor || ""
                        }
                        categoryName={
                          subcategory?.subcategoryName ||
                          categoryDisplayName ||
                          "Unknown"
                        }
                        accountName={accountName}
                        expenseNote={exp.expenseNote}
                        expenseId={exp.expenseId}
                        expenseAmount={amount}
                        expenseDate={exp.expenseDate}
                        expenseCurrencyCode={exp.expenseCurrencyCode}
                        tripId={exp.tripId}
                        installmentIndex={exp.installmentIndex}
                        totalInstallments={exp.totalInstallments}
                        planner={true}
                        isActive={exp.isActive}
                        seriesId={exp.seriesId}
                        {...(estimatedAmount !== undefined
                          ? { estimatedAmount }
                          : {})}
                        {...(autoLogged !== undefined
                          ? { autoLogged }
                          : {})}
                      />
  
                      {/* Ad every 8 expenses for free user */}
                      {(currentIndex + 1) % 8 === 0 &&
                      nativeAdFeedId &&
                      nativeAdSlotKey && (
                        <NativeAdSlot
                          feedId={nativeAdFeedId}
                          slotKey={`${nativeAdSlotKey}-${exp.expenseId}`}
                          size="small"
                        />
                      )}
  
                    </React.Fragment>
                  );
                })}
  
              </React.Fragment>
            );
          });
        })()
      ) : (
        showFallback && (
          <div>{t('expenses.no_exp_found')}</div>
        )
      )}
    </div>
  );
};

export default PlannerList;
