import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './authTokens';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { Meal } from '../data/meals';
import { API_URL } from './config';
import { RefreshCoordinator } from './refreshCoordinator';

export interface DiaryEntry {
  entryId: string;
  meal: Meal;
  addedAt: string;
  localDate?: string;
}
export interface DiarySummary { date: string; entriesCount: number; totals: { calories: number; protein: number; carbs: number; fat: number }; goal: number; remaining: number; }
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
  breakfastTime: string; lunchTime: string; dinnerTime: string; waterTime: string; weightTime: string;
}
export interface NotificationItem { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string; }
export interface NotificationDevice { id: string; platform: string; lastSeenAt: string; }
export interface AdminUser { id: string; email: string; name: string; role: string; emailVerified: boolean; status: string; createdAt: string; updatedAt: string; }
export interface AdminStats {
  users: { total: number; suspended: number; verified: number; admins: number };
  meals: { custom: number; global: number };
  diary: { totalEntries: number };
  activity: { activeUsersToday: number; activeUsersThisWeek: number };
}
const rawBase = fetchBaseQuery({
  baseUrl: API_URL,
  prepareHeaders: async (headers) => {
    const token = await getAccessToken();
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
// A module-level promise coordinates all RTK Query requests in this JS runtime.
// Refresh-token rotation is single-use, so parallel 401s must share one result.
const refreshCoordinator = new RefreshCoordinator();
let authGeneration = 0;
let authStorageQueue: Promise<void> = Promise.resolve();
function queueAuthStorageWrite(write: () => Promise<void>): Promise<void> {
  const operation = authStorageQueue.then(write, write);
  authStorageQueue = operation.catch(() => undefined);
  return operation;
}

// The outcome of a refresh attempt. We log the user out ONLY when the server
// actually rejects the refresh token; a network error or 5xx keeps the tokens
// and surfaces the transient error so the UI can offer Retry instead.
type BaseResult = Awaited<ReturnType<typeof base>>;
type RefreshOutcome =
  | { kind: 'retry' } // got a new session (or another request already did) → retry
  | { kind: 'rejected' } // server rejected the refresh token → tokens cleared
  | { kind: 'transient'; result: BaseResult }; // refresh unreachable → keep tokens

const baseWithRefresh: typeof base = async (args, api, extra) => {
  const accessTokenAtStart = await getAccessToken();
  let result = await base(args, api, extra);
  const requestUrl = typeof args === 'string' ? args : args.url;
  if (result.error?.status === 401 && !requestUrl.startsWith('/auth/')) {
    const currentAccessToken = await getAccessToken();
    // A different request already rotated the token after this request started.
    if (currentAccessToken && currentAccessToken !== accessTokenAtStart) {
      return base(args, api, extra);
    }

    const outcome = await refreshCoordinator.run<RefreshOutcome>(async () => {
        const generationAtStart = authGeneration;
        const refreshToken = await getRefreshToken();
        if (!refreshToken) {
          if (generationAtStart !== authGeneration) {
            await authStorageQueue;
            return { kind: 'retry' };
          }
          authGeneration += 1;
          const generationToClear = authGeneration;
          await queueAuthStorageWrite(async () => {
            if (generationToClear === authGeneration) await clearTokens();
          });
          return { kind: 'rejected' };
        }
        const refreshResult = await base(
          { url: '/auth/refresh', method: 'POST', body: { refreshToken } },
          api,
          extra,
        );
        const refreshData = refreshResult.data;
        const hasSession = !!refreshData && typeof refreshData === 'object' && 'accessToken' in refreshData;
        if (hasSession) {
          if (generationAtStart !== authGeneration) {
            await authStorageQueue;
            return { kind: 'retry' };
          }
          const session = refreshData as Session;
          authGeneration += 1;
          const generationToSave = authGeneration;
          await queueAuthStorageWrite(async () => {
            if (generationToSave === authGeneration) {
              await setTokens(session.accessToken, session.refreshToken);
            }
          });
          return { kind: 'retry' };
        }
        if (generationAtStart !== authGeneration) {
          await authStorageQueue;
          return { kind: 'retry' };
        }
        // The refresh produced no session. Only treat an explicit rejection
        // (401/403 from /auth/refresh) as a real logout; a network error or 5xx
        // is transient, so keep the tokens and surface the transient error.
        const status = refreshResult.error?.status;
        if (status === 401 || status === 403) {
          authGeneration += 1;
          const generationToClear = authGeneration;
          await queueAuthStorageWrite(async () => {
            if (generationToClear === authGeneration) await clearTokens();
          });
          return { kind: 'rejected' };
        }
        return { kind: 'transient', result: refreshResult };
    });

    if (outcome.kind === 'retry') {
      result = await base(args, api, extra);
    } else if (outcome.kind === 'transient') {
      // Surface the transient refresh error (network/5xx), not the original 401,
      // so the UI treats it as "couldn't reach the server" and keeps the session.
      result = outcome.result;
    }
    // 'rejected' → leave the original 401; tokens have been cleared.
  }
  return result;
};
export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseWithRefresh,
  tagTypes: ['Meal', 'Diary', 'Settings', 'Water', 'User', 'Profile', 'Nutrition', 'Weight', 'Analytics', 'Recipe', 'MealPlan', 'Notification', 'NotificationPreferences', 'AdminUsers', 'AdminStats'],
  endpoints: (b) => ({
    register: b.mutation<Session, { name: string; email: string; password: string; timezone?: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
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
          authGeneration += 1;
          const generationToSave = authGeneration;
          await queueAuthStorageWrite(async () => {
            if (generationToSave === authGeneration) {
              await setTokens(data.accessToken, data.refreshToken);
            }
          });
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
          authGeneration += 1;
          const generationToClear = authGeneration;
          await queueAuthStorageWrite(async () => {
            if (generationToClear === authGeneration) await clearTokens();
          });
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
    getDiaryDay: b.query<{ date: string; entries: DiaryEntry[] }, void>({ query: () => '/diary/day', providesTags: ['Diary'] }),
    getDiarySummary: b.query<DiarySummary, void>({ query: () => '/diary/summary', providesTags: ['Diary', 'Settings'] }),
    getDiaryHistory: b.query<{ items: DiaryEntry[]; total: number; page: number; pageSize: number }, { page: number; pageSize?: number }>({
      query: ({ page, pageSize = 50 }) => ({ url: '/diary/history', params: { page, pageSize } }),
      providesTags: ['Diary'],
    }),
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
    // Water writes are owned by DiaryContext's water tracker
    // (src/services/waterTracker.ts). Each tap is an independent delta
    // (addWaterDelta → POST /water/today/add); `setWater` (PUT, absolute) is used
    // only for reset. Neither invalidates 'Water' — a refetch mid-sequence would
    // clobber the optimistic running total. The tracker refreshes 'Analytics'
    // once writes settle.
    addWaterDelta: b.mutation<{ amountMl: number; date: string }, { amountMl: number }>({
      query: (body) => ({ url: '/water/today/add', method: 'POST', body }),
    }),
    setWater: b.mutation<{ amountMl: number; date: string }, { amountMl: number }>({
      query: (body) => ({ url: '/water/today', method: 'PUT', body }),
    }),

    // --- Profile (rich) ---
    getProfile: b.query<{ profile: ProfileView }, void>({ query: () => '/users/me', providesTags: ['Profile'] }),
    updateProfile: b.mutation<{ profile: ProfileView }, ProfileUpdate>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
      invalidatesTags: ['Profile', 'User', 'Settings', 'Nutrition', 'Diary', 'Water', 'Analytics', 'Notification', 'NotificationPreferences'],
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
      invalidatesTags: ['Weight', 'Profile', 'Nutrition', 'Analytics', 'User', 'Settings'],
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
    removePlanEntry: b.mutation<null, { planId: string; entryId: string }>({
      query: ({ planId, entryId }) => ({ url: `/meal-plans/${planId}/entries/${entryId}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { planId }) => [{ type: 'MealPlan', id: planId }, 'MealPlan'],
    }),
    getShoppingList: b.query<ShoppingItem[], string>({ query: (id) => `/meal-plans/${id}/shopping-list`, transformResponse: (r: { items: ShoppingItem[] }) => r.items, providesTags: (_r, _e, id) => [{ type: 'MealPlan', id }] }),

    // --- Notifications ---
    getNotifPrefs: b.query<NotificationPreferences, void>({ query: () => '/notifications/preferences', providesTags: ['NotificationPreferences'] }),
    registerNotificationDevice: b.mutation<{ id: string; platform: string }, { pushToken: string; platform: 'android' | 'ios'; deviceName?: string }>({
      query: (body) => ({ url: '/notifications/devices', method: 'POST', body }),
    }),
    unregisterNotificationDevice: b.mutation<null, string>({
      query: (id) => ({ url: `/notifications/devices/${id}`, method: 'DELETE' }),
    }),
    updateNotifPrefs: b.mutation<NotificationPreferences, Partial<NotificationPreferences>>({
      query: (body) => ({ url: '/notifications/preferences', method: 'PATCH', body }),
      invalidatesTags: ['NotificationPreferences'],
      async onQueryStarted(patch, { dispatch, queryFulfilled }) {
        const optimistic = dispatch(api.util.updateQueryData('getNotifPrefs', undefined, (draft) => {
          Object.assign(draft, patch);
        }));
        try {
          const { data } = await queryFulfilled;
          dispatch(api.util.updateQueryData('getNotifPrefs', undefined, (draft) => {
            for (const key of Object.keys(patch) as (keyof NotificationPreferences)[]) {
              Object.assign(draft, { [key]: data[key] });
            }
          }));
        } catch {
          optimistic.undo();
        }
      },
    }),
    getNotifications: b.query<{ items: NotificationItem[]; unread: number }, void>({ query: () => '/notifications', providesTags: ['Notification'] }),
    sendTestNotification: b.mutation<{ queued: boolean }, void>({ query: () => ({ url: '/notifications/test', method: 'POST' }), invalidatesTags: ['Notification'] }),
    markAllRead: b.mutation<{ marked: number }, void>({ query: () => ({ url: '/notifications/read-all', method: 'POST' }), invalidatesTags: ['Notification'] }),

    // --- Admin ---
    adminStats: b.query<AdminStats, void>({ query: () => '/admin/stats', providesTags: ['AdminStats'] }),
    adminUsers: b.query<{ items: AdminUser[] }, { search?: string } | void>({ query: (params) => ({ url: '/admin/users', params: params ?? undefined }), providesTags: ['AdminUsers'] }),
    adminSuspend: b.mutation<AdminUser, string>({ query: (id) => ({ url: `/admin/users/${id}/suspend`, method: 'POST' }), invalidatesTags: ['AdminUsers', 'AdminStats'] }),
    adminReactivate: b.mutation<AdminUser, string>({ query: (id) => ({ url: `/admin/users/${id}/reactivate`, method: 'POST' }), invalidatesTags: ['AdminUsers', 'AdminStats'] }),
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
  useGetDiaryDayQuery,
  useGetDiarySummaryQuery,
  useGetDiaryHistoryQuery,
  useLazyGetDiaryHistoryQuery,
  useAddDiaryMutation,
  useUpdateDiaryMutation,
  useDeleteDiaryMutation,
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useGetWaterQuery,
  useSetWaterMutation,
  useAddWaterDeltaMutation,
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
  useRemovePlanEntryMutation,
  useGetShoppingListQuery,
  useGetNotifPrefsQuery,
  useRegisterNotificationDeviceMutation,
  useUnregisterNotificationDeviceMutation,
  useUpdateNotifPrefsMutation,
  useGetNotificationsQuery,
  useSendTestNotificationMutation,
  useMarkAllReadMutation,
  useAdminStatsQuery,
  useAdminUsersQuery,
  useAdminSuspendMutation,
  useAdminReactivateMutation,
} = api;
