export interface PlannedMeal {
    id: number;
    date: string;
    mealType: string;
    plannedServings?: number | null;
    recipe: {
      id: number;
      name: string;
      imageUrl: string | null;
    };
  }