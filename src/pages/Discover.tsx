import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import MealSuggestions from "@/components/meals/MealSuggestions";

// Discover and the planner share the same search UI and API.
export default function DiscoverPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  return <main className="mx-auto min-h-dvh w-full max-w-5xl lg:max-w-none px-4 pb-28 pt-8 sm:px-6 lg:px-8 sm:pt-12">
    <header className="flex items-center justify-between gap-3">
      <button type="button" aria-label="Back to meals" onClick={() => navigate("/meals")} className="rounded-full bg-stone-100 p-3 dark:bg-white/10"><ArrowLeft size={20} /></button>
      <h1 className="flex-1 text-3xl font-semibold">Find recipes</h1>
      <ThemeToggle />
    </header>
    <MealSuggestions initiallyOpen initialExternal initialMode="discover" initialQuery={params.get("q") ?? ""} />
  </main>;
}
