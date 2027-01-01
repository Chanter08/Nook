export interface PlannedMeal {
    id: number;
    date: string;
    mealType: string;
    plannedServings?: number | null;
    isCooked?: boolean;
    recipe: {
      id: number;
      name: string;
      imageUrl: string | null;
      totalTimeMinutes?: number;
      /** Per serving, when the recipe has it. */
      calories?: number | null;
      proteinGrams?: number | null;
    };
  }