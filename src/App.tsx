import { Route, Routes } from "react-router-dom";

import BottomNavigation from "@/components/BottomNavigation";
import HomePage from "@/pages/Home";
import SmartHomePage from "@/pages/SmartHome";
import PlansPage from "@/pages/Plans";
import MealsPage from "@/pages/Meals";
import RecipePage from "@/pages/Recipe";
import ShoppingPage from "./pages/Shopping";
import AddRecipePage from "@/pages/AddRecipe";
import UsPage from "@/pages/Us";
import HouseholdPage from "@/pages/Household";
import DiscoverPage from "@/pages/Discover";
import DiscoverRecipePage from "@/pages/DiscoverRecipe";
import PantryPage from "@/pages/Pantry";
import PlantsPage from "@/pages/Plants";
import PlantDetailPage from "@/pages/PlantDetail";

function App() {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-stone-100 pt-[env(safe-area-inset-top)] text-stone-900 transition-colors dark:bg-stone-950 dark:text-stone-100">
      <div className="mx-auto min-h-dvh nook-shell-width overflow-x-hidden bg-white shadow-xl transition-colors dark:bg-stone-900">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/smart-home" element={<SmartHomePage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/meals" element={<MealsPage />} />
          <Route path="/meals/:id" element={<RecipePage />} />
          <Route path="/shopping" element={<ShoppingPage />} />
          <Route path="/pantry" element={<PantryPage />} />
          <Route path="/plants" element={<PlantsPage />} />
          <Route path="/plants/:id" element={<PlantDetailPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/discover/:externalId" element={<DiscoverRecipePage />} />
          <Route path="/meals/new" element={<AddRecipePage />} />
          <Route path="/us" element={<UsPage />} />
          <Route path="/maintenance" element={<HouseholdPage section="maintenance" />} />
          <Route path="/finances" element={<HouseholdPage section="finances" />} />
          <Route path="/utilities" element={<HouseholdPage section="utilities" />} />
        </Routes>
        <BottomNavigation />
      </div>
    </div>
  );
}

export default App;