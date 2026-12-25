import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { useDispatch } from 'react-redux';
import { useAddDiaryMutation, useDeleteDiaryMutation, useGetDiaryDayQuery, useGetDiarySummaryQuery, useGetSettingsQuery, useGetWaterQuery, useSetWaterMutation, useUpdateDiaryMutation, useUpdateSettingsMutation, api, type DiaryEntry } from '../services/api';
import { createWaterTracker } from '../services/waterTracker';
import type { AppDispatch } from '../services/store';
import type { Meal } from '../data/meals';

interface DiaryContextType {
  todayEntries: DiaryEntry[]; totalCalories: number; dailyGoal: number;
  waterIntake: number; waterGoal: number; updateDailyGoal:(goal:number)=>void;
  addWater:(amount:number)=>void;resetWater:()=>void;addMeal:(meal:Meal)=>void;
  updateMeal:(entryId:string,updatedMeal:Meal)=>void;removeMeal:(entryId:string)=>void;
}
const DiaryContext=createContext<DiaryContextType|undefined>(undefined);
export function DiaryProvider({children}:{children:ReactNode}) {
  const {data: day}=useGetDiaryDayQuery();
  const {data: summary}=useGetDiarySummaryQuery();
  const {data:settings}=useGetSettingsQuery();
  const {data:water}=useGetWaterQuery();
  const dispatch=useDispatch<AppDispatch>();
  const [addEntry]=useAddDiaryMutation(); const [updateEntry]=useUpdateDiaryMutation(); const [removeEntry]=useDeleteDiaryMutation();
  const [updateSettings]=useUpdateSettingsMutation(); const [setWater]=useSetWaterMutation();

  // One tracker instance for the provider's lifetime (lazy useState initializer,
  // so it is created exactly once). It owns the serialized write queue and the
  // optimistic display, so each tap shows immediately while the network writes
  // stay ordered and the correct total is persisted. `dispatch` and `setWater`
  // are stable across renders, so capturing them once here is safe.
  const [tracker] = useState(() => createWaterTracker({
    initialTotal: water?.amountMl ?? 0,
    showTotal: (amountMl) => {
      dispatch(api.util.updateQueryData('getWater', undefined, (draft) => { draft.amountMl = amountMl; }));
    },
    persist: (amountMl) => setWater({ amountMl }).unwrap(),
    onError: (error) => {
      console.error('[water] Could not save water intake', error);
      Alert.alert('Water intake not saved', 'Your water total could not be updated. Check your connection and try again.');
    },
    // Once writes settle, refresh the dashboard so its water value matches.
    onDrain: () => { dispatch(api.util.invalidateTags(['Analytics'])); },
  }));

  // When the server value changes while nothing is in flight, adopt it.
  useEffect(() => {
    if (water) tracker.syncFromServer(water.amountMl);
  }, [water, tracker]);

  const todayEntries=day?.entries??[];
  const totalCalories=summary?.totals.calories??0;
  const addMeal=(meal:Meal)=>{void addEntry({mealId:meal.id});};
  const updateMeal=(entryId:string,meal:Meal)=>{void updateEntry({id:entryId,mealId:meal.id});};
  const removeMeal=(entryId:string)=>{void removeEntry(entryId);};
  const addWater=(amount:number)=>{if(Number.isFinite(amount)&&amount>0)tracker.change((current)=>current+amount);};
  return <DiaryContext.Provider value={{todayEntries,totalCalories,dailyGoal:summary?.goal??settings?.dailyCalorieGoal??2000,waterIntake:water?.amountMl??0,waterGoal:settings?.waterGoalMl??2000,updateDailyGoal:(goal)=>{void updateSettings({dailyCalorieGoal:goal});},addWater,resetWater:()=>tracker.change(()=>0),addMeal,updateMeal,removeMeal}}>{children}</DiaryContext.Provider>;
}
export function useDiary(){const context=useContext(DiaryContext);if(!context)throw new Error('useDiary must be used inside DiaryProvider');return context;}
export type { DiaryEntry };
