import { ChevronLeft, UtensilsCrossed } from "lucide-react";
import { assetUrl } from "@/api/client";

interface RecipeHeroProps {
  name: string;
  imageUrl: string | null;
  onBack: () => void;
}

function RecipeHero({ name, imageUrl, onBack }: RecipeHeroProps) {
  const imageSrc = assetUrl(imageUrl);

  return (
    <section className="relative">
      {imageSrc ? (
        <img src={imageSrc} alt={name} className="h-72 w-full object-cover sm:h-96 sm:rounded-b-3xl" />
      ) : (
        <div className="flex h-72 w-full items-center justify-center bg-fill text-stone-500 dark:text-stone-400 sm:h-96 sm:rounded-b-3xl">
          <UtensilsCrossed size={42} />
        </div>
      )}

      <button type="button" aria-label="Go back" onClick={onBack} className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-stone-900 backdrop-blur-xl dark:bg-stone-900/80 dark:text-stone-100 sm:left-6 sm:top-6">
        <ChevronLeft size={24} className="-ml-0.5" />
      </button>
    </section>
  );
}

export default RecipeHero;