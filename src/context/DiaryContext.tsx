import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import { useDispatch } from 'react-redux';
import { useAddDiaryMutation, useAddWaterDeltaMutation, useDeleteDiaryMutation, useGetDiaryDayQuery, useGetDiarySummaryQuery, useGetSettingsQuery, useGetWaterQuery, useSetWaterMutation, useUpdateDiaryMutation, useUpdateSettingsMutation, api, type DiaryEntry } from '../services/api';
import { createWaterTracker } from '../services/waterTracker';
import type { AppDispatch } from '../services/store';
import type { Meal } from '../data/meals';

/** The current local calendar day as YYYY-MM-DD, used to detect a new day. */
function localDayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

interface DiaryContextType {
  todayEntries: DiaryEntry[]; totalCalories: number; dailyGoal: number;
  waterIntake: number; waterGoal: number; updateDailyGoal:(goal:number)=>Promise<boolean>;
  addWater:(amount:number)=>void;resetWater:()=>void;addMeal:(meal:Meal)=>Promise<boolean>;
  updateMeal:(entryId:string,updatedMeal:Meal)=>Promise<boolean>;removeMeal:(entryId:string)=>Promise<boolean>;
  diaryLoading: boolean; diaryError: boolean; refetchDiary: () => void;
}
const DiaryContext=createContext<DiaryContextType|undefined>(undefined);
export function DiaryProvider({children}:{children:ReactNode}) {
  const {data: day, isLoading: dayLoading, isError: dayError, refetch: refetchDay}=useGetDiaryDayQuery();
  const {data: summary, isLoading: summaryLoading}=useGetDiarySummaryQuery();
  const {data:settings}=useGetSettingsQuery();
  const {data:water}=useGetWaterQuery();
  const dispatch=useDispatch<AppDispatch>();
  const [addEntry]=useAddDiaryMutation(); const [updateEntry]=useUpdateDiaryMutation(); const [removeEntry]=useDeleteDiaryMutation();
  const [updateSettings]=useUpdateSettingsMutation(); const [setWater]=useSetWaterMutation(); const [addWaterDelta]=useAddWaterDeltaMutation();

  // The display is driven by React state (not the getWater cache) so taps still
  // show before the first load and a mid-sequence refetch can never clobber the
  // running total.
  const [waterIntake, setWaterIntake] = useState(water?.amountMl ?? 0);

  // One tracker instance for the provider's lifetime (lazy useState initializer,
  // created exactly once). Each tap is sent as a delta to /water/today/add;
  // reset uses PUT. `dispatch`, `setWater`, `addWaterDelta` are stable, so
  // capturing them once is safe.
  const [tracker] = useState(() => createWaterTracker({
    initialTotal: water?.amountMl ?? 0,
    showTotal: setWaterIntake,
    addDelta: (amountMl) => addWaterDelta({ amountMl }).unwrap(),
    resetTotal: () => setWater({ amountMl: 0 }).unwrap(),
    // After a failure, read the real total straight from the server so the
    // screen reconciles to what was actually saved.
    fetchServerTotal: () => dispatch(api.endpoints.getWater.initiate(undefined, { forceRefetch: true })).unwrap(),
    // One alert for a whole batch of failures, not one per tap.
    onError: () => {
      Alert.alert('Water intake not saved', 'Some taps could not be saved. The total now matches what the server has. Check your connection and try again.');
    },
    // Once writes settle, refresh the dashboard so its water value matches.
    onDrain: () => { dispatch(api.util.invalidateTags(['Analytics'])); },
  }));

  // Adopt the server's total when idle (initial load, a new day, a new user).
  useEffect(() => {
    if (water) tracker.syncFromServer(water.amountMl);
  }, [water, tracker]);

  // Clear any queued/unsaved taps when the provider goes away (e.g. on logout),
  // so a stray tap never posts against a signed-out or different session.
  useEffect(() => () => tracker.clearPending(), [tracker]);

  // When the app returns to the foreground on a different local day, refresh
  // today's data (diary, water, dashboard) so yesterday's totals aren't shown.
  useEffect(() => {
    const seenDay = { current: localDayKey() };
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const today = localDayKey();
      if (today !== seenDay.current) {
        seenDay.current = today;
        dispatch(api.util.invalidateTags(['Diary', 'Water', 'Analytics']));
      }
    });
    return () => sub.remove();
  }, [dispatch]);

  const todayEntries=day?.entries??[];
  const totalCalories=summary?.totals.calories??0;
  // Each mutation surfaces a failure to the user and reports success so callers
  // (e.g. the meal screen) can wait for the save before navigating away.
  const addMeal=async(meal:Meal):Promise<boolean>=>{
    try{await addEntry({mealId:meal.id}).unwrap();return true;}
    catch{Alert.alert('Could not add meal','Your meal was not added to the diary. Check your connection and try again.');return false;}
  };
  const updateMeal=async(entryId:string,meal:Meal):Promise<boolean>=>{
    try{await updateEntry({id:entryId,mealId:meal.id}).unwrap();return true;}
    catch{Alert.alert('Could not update meal','Your change was not saved. Check your connection and try again.');return false;}
  };
  const removeMeal=async(entryId:string):Promise<boolean>=>{
    try{await removeEntry(entryId).unwrap();return true;}
    catch{Alert.alert('Could not delete meal','Your meal was not removed. Check your connection and try again.');return false;}
  };
  const updateDailyGoal=async(goal:number):Promise<boolean>=>{
    try{await updateSettings({dailyCalorieGoal:goal}).unwrap();return true;}
    catch{Alert.alert('Could not update goal','Your daily calorie goal was not saved. Check your connection and try again.');return false;}
  };
  const addWater=(amount:number)=>{tracker.addWater(amount);};
  const diaryLoading=(dayLoading||summaryLoading)&&!day;
  return <DiaryContext.Provider value={{todayEntries,totalCalories,dailyGoal:summary?.goal??settings?.dailyCalorieGoal??2000,waterIntake,waterGoal:settings?.waterGoalMl??2000,updateDailyGoal,addWater,resetWater:()=>tracker.reset(),addMeal,updateMeal,removeMeal,diaryLoading,diaryError:dayError,refetchDiary:()=>{void refetchDay();}}}>{children}</DiaryContext.Provider>;
}
export function useDiary(){const context=useContext(DiaryContext);if(!context)throw new Error('useDiary must be used inside DiaryProvider');return context;}
export type { DiaryEntry };
