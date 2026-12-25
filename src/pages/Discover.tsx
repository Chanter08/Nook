import PageHeader from "@/components/PageHeader";
import { useSearchParams } from "react-router-dom";
import { } from "lucide-react";
import MealSuggestions from "@/components/meals/MealSuggestions";

// Discover and the planner share the same search UI and API.
export default function DiscoverPage() {
  const [params] = useSearchParams();
  return <main className="mx-auto min-h-dvh w-full max-w-5xl lg:max-w-none px-4 pb-28 pt-6 sm:px-6 lg:px-8 sm:pt-10">
    <PageHeader title="Find recipes" back={{ label: "Meals", to: "/meals" }} />
    <MealSuggestions initiallyOpen initialExternal initialMode="discover" initialQuery={params.get("q") ?? ""} />
  </main>;
}
