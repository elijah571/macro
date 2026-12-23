import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Alert } from 'react-native';
import { useAddDiaryMutation, useDeleteDiaryMutation, useGetDiaryDayQuery, useGetDiarySummaryQuery, useGetSettingsQuery, useGetWaterQuery, useSetWaterMutation, useUpdateDiaryMutation, useUpdateSettingsMutation, type DiaryEntry } from '../services/api';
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
  const confirmedWater = useRef(water?.amountMl ?? 0);
  const pendingWaterWrites = useRef(0);
  const waterWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const [addEntry]=useAddDiaryMutation(); const [updateEntry]=useUpdateDiaryMutation(); const [removeEntry]=useDeleteDiaryMutation();
  const [updateSettings]=useUpdateSettingsMutation(); const [setWater]=useSetWaterMutation();
  useEffect(() => {
    if (pendingWaterWrites.current === 0 && water) confirmedWater.current = water.amountMl;
  }, [water]);
  const todayEntries=day?.entries??[];
  const totalCalories=summary?.totals.calories??0;
  const addMeal=(meal:Meal)=>{void addEntry({mealId:meal.id});};
  const updateMeal=(entryId:string,meal:Meal)=>{void updateEntry({id:entryId,mealId:meal.id});};
  const removeMeal=(entryId:string)=>{void removeEntry(entryId);};
  const changeWater=(change:(current:number)=>number)=>{
    pendingWaterWrites.current += 1;
    const operation = waterWriteQueue.current.then(async () => {
      const amountMl = change(confirmedWater.current);
      try {
        const saved = await setWater({amountMl}).unwrap();
        confirmedWater.current = saved.amountMl;
      } catch (error) {
        console.error('[water] Could not save water intake', error);
        Alert.alert('Water intake not saved', 'Your water total could not be updated. Check your connection and try again.');
      }
    }).finally(() => {
      pendingWaterWrites.current -= 1;
    });
    waterWriteQueue.current = operation;
  };
  const addWater=(amount:number)=>{if(Number.isFinite(amount)&&amount>0)changeWater((current)=>current+amount);};
  return <DiaryContext.Provider value={{todayEntries,totalCalories,dailyGoal:summary?.goal??settings?.dailyCalorieGoal??2000,waterIntake:water?.amountMl??0,waterGoal:settings?.waterGoalMl??2000,updateDailyGoal:(goal)=>{void updateSettings({dailyCalorieGoal:goal});},addWater,resetWater:()=>changeWater(()=>0),addMeal,updateMeal,removeMeal}}>{children}</DiaryContext.Provider>;
}
export function useDiary(){const context=useContext(DiaryContext);if(!context)throw new Error('useDiary must be used inside DiaryProvider');return context;}
export type { DiaryEntry };
