export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

export interface Meal {
  id: string;
  name: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  image: string;
  category: MealCategory;
  ingredients: string[];
  instructions: string[];
  // Present on GET /meals/:id: true when the current user owns this meal
  // (ownerId is set). Global catalog meals are false/undefined.
  isCustom?: boolean;
}

