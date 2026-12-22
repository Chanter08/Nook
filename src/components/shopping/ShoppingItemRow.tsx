import { formatShoppingAmount } from "@/lib/shoppingAmount";
import { Check, Pencil, RotateCcw } from "lucide-react";
import type { ShoppingListItem } from "@/types/shopping";

interface ShoppingItemRowProps {
  item: ShoppingListItem;
  completed?: boolean;
  busy?: boolean;
  onComplete?: () => void;
  onRestore?: () => void;
  onEdit?: () => void;
  editDisabled?: boolean;
}

function ShoppingItemRow({ item, completed = false, busy = false, onComplete, onRestore, onEdit, editDisabled = false }: ShoppingItemRowProps) {
  const amount = formatShoppingAmount(item);

  return (
    <div className={`flex items-center gap-2 sm:gap-4 px-3 sm:px-4 py-4 transition-all duration-200 ${busy ? "opacity-50" : "opacity-100"}`}>
      {completed ? (
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
          <Check size={15} strokeWidth={3} />
        </div>
      ) : (
        <button type="button" aria-label={`Mark ${item.name} as bought`} onClick={onComplete} disabled={busy} className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition before:absolute before:-inset-2.5 before:content-[''] ${busy ? "border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600" : "border-stone-400 hover:border-emerald-700 dark:border-stone-500 dark:hover:border-emerald-400"}`}>
          {busy && <Check size={15} strokeWidth={3} />}
        </button>
      )}

      <div className="min-w-0 flex-1">
        <p className={`break-words text-sm font-medium ${completed ? "text-stone-500 line-through dark:text-stone-400" : "text-stone-800 dark:text-stone-200"}`}>
          {item.name}
        </p>

        {item.notes && (
          <p className={`mt-0.5 break-words text-xs ${completed ? "text-stone-500 line-through dark:text-stone-400" : "text-stone-500 dark:text-stone-400"}`}>
            {item.notes}
          </p>
        )}
      </div>

      {amount && (
        <p className={`shrink-0 text-sm ${completed ? "text-stone-500 line-through dark:text-stone-400" : "text-stone-500 dark:text-stone-400"}`}>
          {amount}
        </p>
      )}

      {onEdit && (
        <button type="button" aria-label={`Edit ${item.name}`} title={`Edit ${item.name}`}
          disabled={busy || editDisabled} onClick={onEdit}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-stone-500 dark:text-stone-400 transition hover:bg-stone-100 hover:text-emerald-700 disabled:opacity-40 dark:hover:bg-white/[0.06] dark:hover:text-emerald-400">
          <Pencil size={17} />
        </button>
      )}

      {completed && (
        <button type="button" aria-label={`Restore ${item.name}`} disabled={busy} onClick={onRestore} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 dark:text-stone-400 transition hover:bg-white hover:text-emerald-700 disabled:opacity-40 dark:hover:bg-white/[0.06] dark:hover:text-emerald-400">
          <RotateCcw size={15} />
        </button>
      )}
    </div>
  );
}

export default ShoppingItemRow;