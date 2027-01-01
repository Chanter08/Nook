import { lazy, Suspense } from "react";
import { Route, Routes, useLocation } from "react-router-dom";

import AuthGate from "@/components/AuthGate";
import BottomNavigation from "@/components/BottomNavigation";
import ErrorBoundary from "@/components/ErrorBoundary";
import HomePage from "@/pages/Home";

// Home loads with the app. The other screens are separate files, which the service worker
// also stores for offline use.
const SmartHomePage = lazy(() => import("@/pages/SmartHome"));
const PlansPage = lazy(() => import("@/pages/Plans"));
const MealsPage = lazy(() => import("@/pages/Meals"));
const RecipePage = lazy(() => import("@/pages/Recipe"));
const AddRecipePage = lazy(() => import("@/pages/AddRecipe"));
const EditRecipePage = lazy(() => import("@/pages/EditRecipe"));
const ShoppingPage = lazy(() => import("@/pages/Shopping"));
const PantryPage = lazy(() => import("@/pages/Pantry"));
const PlantsPage = lazy(() => import("@/pages/Plants"));
const PlantDetailPage = lazy(() => import("@/pages/PlantDetail"));
const DiscoverPage = lazy(() => import("@/pages/Discover"));
const DiscoverRecipePage = lazy(() => import("@/pages/DiscoverRecipe"));
const HousePage = lazy(() => import("@/pages/House"));
const SettingsPage = lazy(() => import("@/pages/Settings"));
const UsPage = lazy(() => import("@/pages/Us"));
const HouseholdPage = lazy(() => import("@/pages/Household"));
const MembersPage = lazy(() => import("@/pages/Members"));
const FitnessPage = lazy(() => import("@/pages/Fitness"));
const NotFoundPage = lazy(() => import("@/pages/NotFound"));

function Screens() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<p role="status" className="px-5 pt-16 text-sm text-stone-500 dark:text-stone-400">Loading…</p>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/smart-home" element={<SmartHomePage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/meals" element={<MealsPage />} />
          <Route path="/meals/new" element={<AddRecipePage />} />
          <Route path="/meals/:id" element={<RecipePage />} />
          <Route path="/meals/:id/edit" element={<EditRecipePage />} />
          <Route path="/shopping" element={<ShoppingPage />} />
          <Route path="/pantry" element={<PantryPage />} />
          <Route path="/plants" element={<PlantsPage />} />
          <Route path="/plants/:id" element={<PlantDetailPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/discover/:externalId" element={<DiscoverRecipePage />} />
          <Route path="/house" element={<HousePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/us" element={<UsPage />} />
          <Route path="/household" element={<MembersPage />} />
          <Route path="/fitness" element={<FitnessPage />} />
          <Route path="/maintenance" element={<HouseholdPage section="maintenance" />} />
          <Route path="/finances" element={<HouseholdPage section="finances" />} />
          <Route path="/utilities" element={<HouseholdPage section="utilities" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <AuthGate>
      <div className="min-h-dvh overflow-x-hidden bg-[var(--nook-page)] pt-[env(safe-area-inset-top)] text-stone-900 dark:text-stone-100">
        <div className="mx-auto min-h-dvh nook-shell-width overflow-x-hidden">
          <Screens />
          <BottomNavigation />
        </div>
      </div>
    </AuthGate>
  );
}
