import AsyncStorage from '@react-native-async-storage/async-storage';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { Meal } from '../data/meals';

export interface DiaryEntry {
  entryId: string;
  meal: Meal;
  addedAt: string;
}
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  dailyCalorieGoal: number;
  waterGoalMl: number;
}
export interface Session {
  user: User;
  accessToken: string;
  refreshToken: string;
}
export interface MacroTargets { proteinG: number; carbsG: number; fatG: number; fiberG: number; }
export interface NutritionTargets { bmr: number; tdee: number; calories: number; macros: MacroTargets; }
export interface ProfileView {
  id: string; email: string; emailVerified: boolean; name: string; role: 'user' | 'admin';
  dailyCalorieGoal: number; waterGoalMl: number;
  macroGoals: { proteinG: number | null; carbsG: number | null; fatG: number | null; fiberG: number | null };
  dateOfBirth: string | null; age: number | null; gender: string | null;
  measurements: {
    unitSystem: string;
    height: { cm: number; inches: number; feet: number; feetInches: number } | null;
    weight: { kg: number; lb: number } | null;
  };
  activityLevel: string | null; fitnessGoal: string | null;
  dietaryPreferences: string[]; foodAllergies: string[];
  timezone: string; preferredLanguage: string;
  completion: { percent: number; complete: boolean; missing: string[] };
  createdAt: string; updatedAt: string;
}
export interface ProfileUpdate {
  name?: string; dateOfBirth?: string; gender?: string; heightCm?: number; weightKg?: number;
  activityLevel?: string; fitnessGoal?: string; unitSystem?: string;
  dietaryPreferences?: string[]; foodAllergies?: string[]; timezone?: string; preferredLanguage?: string;
}
export interface WeightEntry { id: string; weightKg: number; measuredAt: string; note: string | null; }
export interface WeightStats {
  latest: number | null; earliest: number | null; change: number | null; min: number | null; max: number | null;
  average7d: number | null; average30d: number | null; bmi: number | null; bmiCategory: string | null; count: number;
}
export interface Dashboard {
  date: string;
  calories: { consumed: number; goal: number; remaining: number; percent: number };
  macros: { protein: number; carbs: number; fat: number };
  water: { amountMl: number; goalMl: number; percent: number };
  weight: { latest: number | null };
  mealsLogged: number;
}
export interface RangeStats {
  days: number;
  perDay: { date: string; calories: number; protein: number; carbs: number; fat: number }[];
  averageCalories: number; totalCalories: number; daysOnTarget: number; goalAchievementPercent: number;
}
export interface RecipeIngredient { id?: string; name: string; amount: number; unit: string; calories: number; protein: number; carbs: number; fat: number; }
export interface Recipe {
  id: string; name: string; description: string; category: string | null; servings: number; image: string;
  instructions: string[]; isPublic: boolean; isOwner: boolean; ingredients: RecipeIngredient[];
  nutrition: {
    total: { calories: number; protein: number; carbs: number; fat: number };
    perServing: { calories: number; protein: number; carbs: number; fat: number };
  };
  createdAt: string; updatedAt: string;
}
export interface MealPlanEntryView {
  id: string; date: string; category: string; servings: number; recipeId: string | null; mealId: string | null;
  name: string; nutrition: { calories: number; protein: number; carbs: number; fat: number };
}
export interface MealPlan {
  id: string; name: string; startDate: string; entries: MealPlanEntryView[];
  plannedCaloriesPerDay: { date: string; calories: number }[]; createdAt: string;
}
export interface ShoppingItem { name: string; unit: string; amount: number; }
export interface NotificationPreferences {
  userId: string; mealReminders: boolean; waterReminders: boolean; weightReminders: boolean;
  breakfastTime: string; lunchTime: string; dinnerTime: string;
}
export interface NotificationItem { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string; }
export interface AdminUser { id: string; email: string; name: string; role: string; emailVerified: boolean; status: string; createdAt: string; updatedAt: string; }
export interface AdminStats {
  users: { total: number; suspended: number; verified: number; admins: number };
  meals: { custom: number; global: number };
  diary: { totalEntries: number };
  activity: { activeUsersToday: number; activeUsersThisWeek: number };
}
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://macro-server-kmzp.onrender.com/api/v1';
const rawBase = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: async (headers) => {
    const token = await AsyncStorage.getItem('@macromate/access-token');
    if (token) headers.set('authorization', `Bearer ${token}`);
    headers.set('content-type', 'application/json');
    return headers;
  },
});
// The backend wraps every success in a { success, message, data, meta } envelope.
// Unwrap `.data` here so each endpoint receives the raw payload its types expect.
// Error envelopes ({ success:false, ... }) are passed through to RTK Query as-is.
const base: typeof rawBase = async (args, api, extra) => {
  const result = await rawBase(args, api, extra);
  if (result.data && typeof result.data === 'object') {
    const body = result.data as { success?: boolean; data?: unknown };
    if (body.success === true && 'data' in body) {
      return { data: body.data, meta: result.meta };
    }
  }
  return result;
};
const baseWithRefresh: typeof base = async (args, api, extra) => {
  let result = await base(args, api, extra);
  const requestUrl = typeof args === 'string' ? args : args.url;
  if (result.error?.status === 401 && !requestUrl.startsWith('/auth/')) {
    const refreshToken = await AsyncStorage.getItem('@macromate/refresh-token');
    if (!refreshToken) return result;
    const refreshed = await base(
      { url: '/auth/refresh', method: 'POST', body: { refreshToken } },
      api,
      extra
    );
    if (refreshed.data && typeof refreshed.data === 'object' && 'accessToken' in refreshed.data) {
      const session = refreshed.data as Session;
      await AsyncStorage.multiSet([
        ['@macromate/access-token', session.accessToken],
        ['@macromate/refresh-token', session.refreshToken],
      ]);
      result = await base(args, api, extra);
    } else {
      await AsyncStorage.multiRemove(['@macromate/access-token', '@macromate/refresh-token']);
    }
  }
  return result;
};
export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseWithRefresh,
  tagTypes: ['Meal', 'Diary', 'Settings', 'Water', 'User', 'Profile', 'Nutrition', 'Weight', 'Analytics', 'Recipe', 'MealPlan', 'Notification'],
  endpoints: (b) => ({
    register: b.mutation<Session, { name: string; email: string; password: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          await AsyncStorage.multiSet([
            ['@macromate/access-token', data.accessToken],
            ['@macromate/refresh-token', data.refreshToken],
          ]);
        } catch {}
      },
      invalidatesTags: ['User', 'Diary', 'Settings', 'Water'],
    }),
    verifyEmail: b.mutation<{ verified: boolean }, { token: string }>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
    }),
    resendVerification: b.mutation<{ message: string }, { email: string }>({
      query: (body) => ({ url: '/auth/resend-verification', method: 'POST', body }),
    }),
    forgotPassword: b.mutation<{ message: string }, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: b.mutation<void, { token: string; password: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),
    login: b.mutation<Session, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          await AsyncStorage.multiSet([
            ['@macromate/access-token', data.accessToken],
            ['@macromate/refresh-token', data.refreshToken],
          ]);
        } catch {}
      },
      invalidatesTags: ['User', 'Diary', 'Settings', 'Water'],
    }),
    logout: b.mutation<void, { refreshToken?: string }>({
      query: (body) => ({ url: '/auth/logout', method: 'POST', body }),
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          await AsyncStorage.multiRemove(['@macromate/access-token', '@macromate/refresh-token']);
        }
      },
      invalidatesTags: ['User', 'Diary', 'Settings', 'Water'],
    }),
    me: b.query<{ user: User }, void>({ query: () => '/auth/me', providesTags: ['User'] }),
    getMeals: b.query<Meal[], { search?: string; category?: string } | void>({
      query: (params) => ({ url: '/meals', params: params ?? undefined }),
      transformResponse: (r: { items: Meal[] }) => r.items,
      providesTags: ['Meal'],
    }),
    getMeal: b.query<Meal, string>({
      query: (id) => `/meals/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Meal', id }],
    }),
    createMeal: b.mutation<Meal, Partial<Meal>>({
      query: (body) => ({ url: '/meals', method: 'POST', body }),
      invalidatesTags: ['Meal'],
    }),
    updateMeal: b.mutation<Meal, { id: string; body: Partial<Meal> }>({
      query: ({ id, body }) => ({ url: `/meals/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Meal'],
    }),
    deleteMeal: b.mutation<void, string>({
      query: (id) => ({ url: `/meals/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Meal'],
    }),
    getDiary: b.query<DiaryEntry[], void>({ query: () => '/diary', providesTags: ['Diary'] }),
    addDiary: b.mutation<DiaryEntry, { mealId: string; eatenAt?: string }>({
      query: (body) => ({ url: '/diary', method: 'POST', body }),
      invalidatesTags: ['Diary'],
    }),
    updateDiary: b.mutation<DiaryEntry, { id: string; mealId: string; eatenAt?: string }>({
      query: ({ id, ...body }) => ({ url: `/diary/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Diary'],
    }),
    deleteDiary: b.mutation<void, string>({
      query: (id) => ({ url: `/diary/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Diary'],
    }),
    getSettings: b.query<{ dailyCalorieGoal: number; waterGoalMl: number }, void>({
      query: () => '/settings',
      providesTags: ['Settings'],
    }),
    updateSettings: b.mutation<
      { dailyCalorieGoal: number; waterGoalMl: number },
      Partial<{ dailyCalorieGoal: number; waterGoalMl: number }>
    >({
      query: (body) => ({ url: '/settings', method: 'PATCH', body }),
      invalidatesTags: ['Settings'],
    }),
    getWater: b.query<{ amountMl: number; date: string }, void>({
      query: () => '/water/today',
      providesTags: ['Water'],
    }),
    setWater: b.mutation<{ amountMl: number; date: string }, { amountMl: number }>({
      query: (body) => ({ url: '/water/today', method: 'PUT', body }),
      invalidatesTags: ['Water'],
    }),

    // --- Profile (rich) ---
    getProfile: b.query<{ profile: ProfileView }, void>({ query: () => '/users/me', providesTags: ['Profile'] }),
    updateProfile: b.mutation<{ profile: ProfileView }, ProfileUpdate>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
      invalidatesTags: ['Profile', 'User', 'Settings', 'Nutrition'],
    }),
    deactivateAccount: b.mutation<null, { password: string }>({
      query: (body) => ({ url: '/users/me/deactivate', method: 'POST', body }),
    }),
    deleteAccount: b.mutation<null, { password: string }>({
      query: (body) => ({ url: '/users/me', method: 'DELETE', body }),
    }),

    // --- Nutrition engine ---
    getTargets: b.query<{ targets: NutritionTargets }, void>({ query: () => '/nutrition/targets', providesTags: ['Nutrition'] }),
    recalcTargets: b.mutation<{ targets: NutritionTargets }, void>({
      query: () => ({ url: '/nutrition/recalculate', method: 'POST' }),
      invalidatesTags: ['Nutrition', 'Settings', 'Profile'],
    }),
    getBmi: b.query<{ bmi: number; category: string }, void>({ query: () => '/nutrition/bmi', providesTags: ['Weight'] }),

    // --- Weight tracking ---
    getWeights: b.query<{ items: WeightEntry[] }, void>({ query: () => '/weight', providesTags: ['Weight'] }),
    getWeightStats: b.query<WeightStats, void>({ query: () => '/weight/stats', providesTags: ['Weight'] }),
    addWeight: b.mutation<WeightEntry, { weightKg: number; measuredAt?: string; note?: string }>({
      query: (body) => ({ url: '/weight', method: 'POST', body }),
      invalidatesTags: ['Weight', 'Analytics', 'Profile', 'Nutrition'],
    }),
    deleteWeight: b.mutation<null, string>({
      query: (id) => ({ url: `/weight/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Weight'],
    }),

    // --- Analytics ---
    getDashboard: b.query<Dashboard, void>({ query: () => '/analytics/dashboard', providesTags: ['Analytics'] }),
    getWeekly: b.query<RangeStats, void>({ query: () => '/analytics/weekly', providesTags: ['Analytics'] }),
    getMonthly: b.query<RangeStats, void>({ query: () => '/analytics/monthly', providesTags: ['Analytics'] }),

    // --- Recipes ---
    getRecipes: b.query<Recipe[], { search?: string; scope?: string } | void>({
      query: (params) => ({ url: '/recipes', params: params ?? undefined }),
      transformResponse: (r: { items: Recipe[] }) => r.items,
      providesTags: ['Recipe'],
    }),
    getRecipe: b.query<Recipe, string>({ query: (id) => `/recipes/${id}`, providesTags: (_r, _e, id) => [{ type: 'Recipe', id }] }),
    createRecipe: b.mutation<Recipe, Partial<Recipe>>({ query: (body) => ({ url: '/recipes', method: 'POST', body }), invalidatesTags: ['Recipe'] }),
    deleteRecipe: b.mutation<null, string>({ query: (id) => ({ url: `/recipes/${id}`, method: 'DELETE' }), invalidatesTags: ['Recipe'] }),

    // --- Meal plans ---
    getMealPlans: b.query<MealPlan[], void>({ query: () => '/meal-plans', transformResponse: (r: { items: MealPlan[] }) => r.items, providesTags: ['MealPlan'] }),
    getMealPlan: b.query<MealPlan, string>({ query: (id) => `/meal-plans/${id}`, providesTags: (_r, _e, id) => [{ type: 'MealPlan', id }] }),
    createMealPlan: b.mutation<MealPlan, { name: string; startDate: string }>({ query: (body) => ({ url: '/meal-plans', method: 'POST', body }), invalidatesTags: ['MealPlan'] }),
    deleteMealPlan: b.mutation<null, string>({ query: (id) => ({ url: `/meal-plans/${id}`, method: 'DELETE' }), invalidatesTags: ['MealPlan'] }),
    addPlanEntry: b.mutation<MealPlan, { planId: string; date: string; category: string; mealId?: string; recipeId?: string; servings?: number }>({
      query: ({ planId, ...body }) => ({ url: `/meal-plans/${planId}/entries`, method: 'POST', body }),
      invalidatesTags: (_r, _e, { planId }) => [{ type: 'MealPlan', id: planId }, 'MealPlan'],
    }),
    getShoppingList: b.query<ShoppingItem[], string>({ query: (id) => `/meal-plans/${id}/shopping-list`, transformResponse: (r: { items: ShoppingItem[] }) => r.items }),

    // --- Notifications ---
    getNotifPrefs: b.query<NotificationPreferences, void>({ query: () => '/notifications/preferences', providesTags: ['Notification'] }),
    updateNotifPrefs: b.mutation<NotificationPreferences, Partial<NotificationPreferences>>({
      query: (body) => ({ url: '/notifications/preferences', method: 'PATCH', body }),
      invalidatesTags: ['Notification'],
    }),
    getNotifications: b.query<{ items: NotificationItem[]; unread: number }, void>({ query: () => '/notifications', providesTags: ['Notification'] }),
    sendTestNotification: b.mutation<{ queued: boolean }, void>({ query: () => ({ url: '/notifications/test', method: 'POST' }), invalidatesTags: ['Notification'] }),
    markAllRead: b.mutation<{ marked: number }, void>({ query: () => ({ url: '/notifications/read-all', method: 'POST' }), invalidatesTags: ['Notification'] }),

    // --- Admin ---
    adminStats: b.query<AdminStats, void>({ query: () => '/admin/stats' }),
    adminUsers: b.query<{ items: AdminUser[] }, { search?: string } | void>({ query: (params) => ({ url: '/admin/users', params: params ?? undefined }) }),
    adminSuspend: b.mutation<AdminUser, string>({ query: (id) => ({ url: `/admin/users/${id}/suspend`, method: 'POST' }) }),
    adminReactivate: b.mutation<AdminUser, string>({ query: (id) => ({ url: `/admin/users/${id}/reactivate`, method: 'POST' }) }),
  }),
});
export const {
  useRegisterMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useGetMealsQuery,
  useGetMealQuery,
  useCreateMealMutation,
  useUpdateMealMutation,
  useDeleteMealMutation,
  useGetDiaryQuery,
  useAddDiaryMutation,
  useUpdateDiaryMutation,
  useDeleteDiaryMutation,
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useGetWaterQuery,
  useSetWaterMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useDeactivateAccountMutation,
  useDeleteAccountMutation,
  useGetTargetsQuery,
  useRecalcTargetsMutation,
  useGetBmiQuery,
  useGetWeightsQuery,
  useGetWeightStatsQuery,
  useAddWeightMutation,
  useDeleteWeightMutation,
  useGetDashboardQuery,
  useGetWeeklyQuery,
  useGetMonthlyQuery,
  useGetRecipesQuery,
  useGetRecipeQuery,
  useCreateRecipeMutation,
  useDeleteRecipeMutation,
  useGetMealPlansQuery,
  useGetMealPlanQuery,
  useCreateMealPlanMutation,
  useDeleteMealPlanMutation,
  useAddPlanEntryMutation,
  useGetShoppingListQuery,
  useGetNotifPrefsQuery,
  useUpdateNotifPrefsMutation,
  useGetNotificationsQuery,
  useSendTestNotificationMutation,
  useMarkAllReadMutation,
  useAdminStatsQuery,
  useAdminUsersQuery,
  useAdminSuspendMutation,
  useAdminReactivateMutation,
} = api;
