import { createContext, useContext, type ReactNode } from 'react';
import { useAddDiaryMutation, useDeleteDiaryMutation, useGetDiaryQuery, useGetSettingsQuery, useGetWaterQuery, useSetWaterMutation, useUpdateDiaryMutation, useUpdateSettingsMutation, type DiaryEntry } from '../services/api';
import type { Meal } from '../data/meals';

interface DiaryContextType {
  entries: DiaryEntry[]; todayEntries: DiaryEntry[]; totalCalories: number; dailyGoal: number;
  waterIntake: number; waterGoal: number; updateDailyGoal:(goal:number)=>void;
  addWater:(amount:number)=>void;resetWater:()=>void;addMeal:(meal:Meal)=>void;
  updateMeal:(entryId:string,updatedMeal:Meal)=>void;removeMeal:(entryId:string)=>void;
}
const DiaryContext=createContext<DiaryContextType|undefined>(undefined);
export function DiaryProvider({children}:{children:ReactNode}) {
  const {data: entries=[]}=useGetDiaryQuery();
  const {data:settings}=useGetSettingsQuery();
  const {data:water}=useGetWaterQuery();
  const [addEntry]=useAddDiaryMutation(); const [updateEntry]=useUpdateDiaryMutation(); const [removeEntry]=useDeleteDiaryMutation();
  const [updateSettings]=useUpdateSettingsMutation(); const [setWater]=useSetWaterMutation();
  const today=new Date().toDateString();
  const todayEntries=entries.filter(e=>new Date(e.addedAt).toDateString()===today);
  const totalCalories=todayEntries.reduce((total,e)=>total+e.meal.calories,0);
  const addMeal=(meal:Meal)=>{void addEntry({mealId:meal.id});};
  const updateMeal=(entryId:string,meal:Meal)=>{void updateEntry({id:entryId,mealId:meal.id});};
  const removeMeal=(entryId:string)=>{void removeEntry(entryId);};
  const addWater=(amount:number)=>{if(amount>0)void setWater({amountMl:(water?.amountMl??0)+amount});};
  return <DiaryContext.Provider value={{entries,todayEntries,totalCalories,dailyGoal:settings?.dailyCalorieGoal??2000,waterIntake:water?.amountMl??0,waterGoal:settings?.waterGoalMl??2000,updateDailyGoal:(goal)=>{void updateSettings({dailyCalorieGoal:goal});},addWater,resetWater:()=>{void setWater({amountMl:0});},addMeal,updateMeal,removeMeal}}>{children}</DiaryContext.Provider>;
}
export function useDiary(){const context=useContext(DiaryContext);if(!context)throw new Error('useDiary must be used inside DiaryProvider');return context;}
export type {DiaryEntry};
