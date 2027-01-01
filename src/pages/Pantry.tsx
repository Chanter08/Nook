import ShoppingTabs from "@/components/shopping/ShoppingTabs";
import SectionHeader from "@/components/SectionHeader";
import { formatDay } from "@/lib/dates";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Camera,
  Package,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { getExpenses } from "@/api/household";
import PantryItemModal from "@/components/pantry/PantryItemModal";
import ReceiptScanModal from "@/components/pantry/ReceiptScanModal";
import {
  addPantryItem,
  deletePantryItem,
  getPantry,
  updatePantryItem,
} from "@/api/pantry";
import { useShoppingList } from "@/hooks/useShoppingList";
import type { ShoppingListItem } from "@/types/shopping";
import type {
  PantryItem,
  PantryItemPayload,
  PantryResponse,
  PantryStorageLocation,
  ReceiptImportResult,
} from "@/types/pantry";

const locations: Array<PantryStorageLocation | "All"> = [
  "All",
  "Pantry",
  "Fridge",
  "Freezer",
  "Cleaning",
  "Bathroom",
  "Pet",
  "Medicine",
  "Other",
];

const locationOrder: PantryStorageLocation[] = [
  "Pantry",
  "Fridge",
  "Freezer",
  "Cleaning",
  "Bathroom",
  "Pet",
  "Medicine",
  "Other",
];

function formatQuantity(item: PantryItem) {
  if (item.quantity === null) return "In stock";

  if (item.packageType && item.packageSize && item.packageSize > 0) {
    const total = Math.round(item.quantity * 100);
    const size = Math.round(item.packageSize * 100);
    const count = Math.floor(total / size);
    const remainder = (total % size) / 100;
    const plural = item.packageType === "box" ? "boxes" : item.packageType + "s";
    const label = count === 1 ? item.packageType : plural;
    const packages = `${count} ${label} × ${item.packageSize} ${item.unit ?? ""}`;
    return `${packages}${remainder > 0 ? ` + ${remainder} ${item.unit ?? ""}` : ""} · ${item.quantity} ${item.unit ?? ""} total`;
  }

  if (item.unit === "g" && item.quantity >= 1000) {
    return `${item.quantity / 1000} kg`;
  }

  if (item.unit === "ml" && item.quantity >= 1000) {
    return `${item.quantity / 1000} L`;
  }

  return `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`;
}

function shoppingName(name: string) {
  return name.trim().toLowerCase().split(" ").filter(Boolean).join(" ");
}

function isOnShoppingList(item: PantryItem, activeItems: ShoppingListItem[]) {
  return activeItems.some(row => {
    if (item.shoppingCatalogItemId != null && row.shoppingCatalogItemId != null)
      return item.shoppingCatalogItemId === row.shoppingCatalogItemId;
    return shoppingName(item.name) === shoppingName(row.name);
  });
}

function PantryPage() {
  const { shoppingList, offline: shoppingOffline, pendingCount: shoppingPending, addItem: addShoppingItem, refresh: refreshShopping } = useShoppingList();
  const [pantry, setPantry] = useState<PantryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "expiring">("all");
  const [location, setLocation] =
    useState<PantryStorageLocation | "All">("All");
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptExpenseLink,setReceiptExpenseLink] = useState<string|null>(null);
  const [deletingIds, setDeletingIds] = useState<number[]>([]);
  const [shoppingIds, setShoppingIds] = useState<number[]>([]);

  const refresh = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await getPantry();
      setPantry(data);
    } catch (caught) {
      console.error(caught);
      setLoadError(
        caught instanceof Error ? caught.message : "Couldn't load the pantry.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return (pantry?.items ?? []).filter((item) => {
      if (location !== "All" && item.storageLocation !== location) {
        return false;
      }

      if (stockFilter === "low" && !item.isLowStock) return false;
      if (stockFilter === "expiring" && !item.isExpiringSoon && !item.isExpired) return false;

      if (!normalizedQuery) return true;

      return [item.name, item.category, item.notes]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(normalizedQuery));
    });
  }, [location, pantry?.items, query, stockFilter]);

  const onShoppingList = useMemo(() => {
    const activeItems = shoppingList?.items ?? [];
    return new Set((pantry?.items ?? []).filter(item => isOnShoppingList(item, activeItems)).map(item => item.id));
  }, [pantry?.items, shoppingList]);

  const groups = useMemo(() => {
    const map = new Map<PantryStorageLocation, PantryItem[]>();

    for (const item of filteredItems) {
      const current = map.get(item.storageLocation) ?? [];
      current.push(item);
      map.set(item.storageLocation, current);
    }

    return Array.from(map.entries())
      .map(([storageLocation, items]) => ({
        storageLocation,
        items: items.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort(
        (a, b) =>
          locationOrder.indexOf(a.storageLocation) -
          locationOrder.indexOf(b.storageLocation),
      );
  }, [filteredItems]);

  async function saveItem(payload: PantryItemPayload) {
    setActionError(null);
    setStatus(null);

    if (editingItem) {
      await updatePantryItem(editingItem.id, payload);
      setStatus(`${payload.name} updated.`);
    } else {
      await addPantryItem(payload);
      setStatus(`${payload.name} added to pantry.`);
    }

    await refresh();
  }

  async function removeItem(item: PantryItem) {
    if (deletingIds.includes(item.id) || !window.confirm(`Remove ${item.name} from the pantry?`)) return;
    setItemModalOpen(false);
    setEditingItem(null);

    try {
      setDeletingIds((current) => [...current, item.id]);
      setActionError(null);
      setStatus(null);
      await deletePantryItem(item.id);
      setStatus(`${item.name} removed.`);
      await refresh();
    } catch (caught) {
      console.error(caught);
      setActionError(
        caught instanceof Error ? caught.message : "Couldn't remove the item.",
      );
    } finally {
      setDeletingIds((current) => current.filter((id) => id !== item.id));
    }
  }

  async function sendToShopping(item: PantryItem) {
    if (onShoppingList.has(item.id) || shoppingOffline || shoppingPending || shoppingIds.includes(item.id)) return;
    try {
      setShoppingIds((current) => [...current, item.id]);
      setActionError(null);
      setStatus(null);

      await addShoppingItem({
        shoppingCatalogItemId: item.shoppingCatalogItemId,
        name: item.name,
        quantity: item.packageType && item.packageSize ? item.packageSize : null,
        unit: item.unit,
        packageType: item.packageType ?? null,
        packageSize: item.packageSize ?? null,
        category: item.category ?? "Groceries",
        notes: item.notes,
      });

      setStatus(`${item.name} added to Shopping.`);
    } catch (caught) {
      console.error(caught);
      setActionError(
        caught instanceof Error
          ? caught.message
          : "Couldn't add the item to Shopping.",
      );
    } finally {
      setShoppingIds((current) => current.filter((id) => id !== item.id));
    }
  }

  async function handleReceiptImported(result: ReceiptImportResult) {
    const added = result.imported + result.merged;
    const shoppingMessage =
      result.shoppingItemsCompleted > 0
        ? ` ${result.shoppingItemsCompleted} matching Shopping ${result.shoppingItemsCompleted === 1 ? "item was" : "items were"} completed.`
        : "";

    const stockMessage = added > 0 ? `${added} ${added === 1 ? "item" : "items"} added from the receipt.${shoppingMessage}` : "";
    setReceiptExpenseLink(null);
    if (result.expenseId != null) {
      const id = result.expenseId;
      setReceiptExpenseLink("/finances?expense="+encodeURIComponent(id));
      let expenseMessage = `Expense #${id} saved${result.expenseDate ? " for "+result.expenseDate : ""}. Checking Finances…`;
      setStatus([stockMessage,expenseMessage].filter(Boolean).join(" "));
      try {
        const expense = (await getExpenses()).find(e=>e.id===id);
        expenseMessage = expense
          ? `Expense #${id} of €${expense.amount.toFixed(2)} verified in Finances for ${expense.expenseDate}.`
          : `Import returned expense #${id}, but it was not found in the refreshed ledger. Do not reimport; use View expense to check again.`;
      } catch {
        expenseMessage = `Expense #${id} was reported saved, but Finances could not be refreshed. Do not reimport; use View expense to check again.`;
      }
      setStatus([stockMessage,expenseMessage].filter(Boolean).join(" "));
    } else {
      setStatus(stockMessage+" No expense was recorded.");
    }
    await Promise.allSettled([refresh(), refreshShopping()]);
  }

  function openAdd() {
    setEditingItem(null);
    setItemModalOpen(true);
  }

  function openEdit(item: PantryItem) {
    setEditingItem(item);
    setItemModalOpen(true);
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-4xl lg:max-w-none px-4 pb-28 pt-6 sm:px-6 lg:px-8 sm:pt-10">
      <SectionHeader title="Pantry" actions={<>
        <button type="button" onClick={() => { setReceiptExpenseLink(null); setReceiptOpen(true); }} className="nook-fill flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-medium text-emerald-800 dark:text-emerald-300 sm:px-4"><Camera size={20} aria-hidden="true" /><span className="sr-only sm:not-sr-only">Scan receipt</span></button>
        <button type="button" aria-label="Add item" title="Add item" onClick={openAdd} className="nook-header-action nook-primary"><Plus size={22} /></button>
      </>}><ShoppingTabs current="pantry" /></SectionHeader>

      {(actionError || status) && (
        <div
          className={`mb-5 rounded-2xl px-4 py-3 text-sm ${
            actionError
              ? "bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300"
              : "bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300"
          }`}
        >
          {actionError ?? status}
          {receiptExpenseLink&&!actionError&&<Link to={receiptExpenseLink} className="mt-2 block w-fit font-semibold underline">View expense in Finances</Link>}
        </div>
      )}

      <section className="mb-5 space-y-2">
        <div className="flex items-center gap-2"><div className="relative min-w-0 flex-1">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-500"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search pantry" placeholder="Search pantry..."
            className="nook-field h-12 w-full rounded-2xl pl-11 pr-4"
          />
        </div>
          <button type="button" aria-label="Filters" aria-expanded={filtersOpen} aria-controls="pantry-filters" onClick={() => setFiltersOpen(!filtersOpen)}
            className={"nook-header-action sm:hidden" + (stockFilter !== "all" || location !== "All" ? " nook-primary" : "")}><SlidersHorizontal size={20} /></button>
        </div>

        <div id="pantry-filters" role="group" aria-label="Filter pantry" className={(filtersOpen ? "flex" : "hidden sm:flex") + " -mx-4 items-center gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"}>
          <select aria-label="Filter by place" value={location} onChange={(event) => setLocation(event.target.value as PantryStorageLocation | "All")}
            className={`h-11 shrink-0 rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-600 ${location === "All" ? "bg-fill text-stone-800 dark:text-stone-200" : "bg-emerald-900 text-white"}`}>
            {locations.map((value) => <option key={value} value={value}>{value === "All" ? "Everywhere" : value}</option>)}
          </select>
          {pantry && ([
            { value: "all", label: "All", count: pantry.itemCount },
            { value: "low", label: "Low stock", count: pantry.lowStockCount },
            { value: "expiring", label: "Expiring", count: pantry.expiringSoonCount + pantry.expiredCount },
          ] as const).map(({ value, label, count }) => (
            <button key={value} type="button" aria-pressed={stockFilter === value} onClick={() => setStockFilter(value)}
              className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${stockFilter === value ? "bg-emerald-900 text-white" : "bg-fill text-stone-800 dark:text-stone-200"}`}>
              {label}<span className={`text-xs tabular-nums ${stockFilter === value ? "text-white" : "text-stone-500 dark:text-stone-400"}`}>{count}</span>
            </button>
          ))}
        </div>
      </section>

      {!loading && !loadError && pantry && (stockFilter !== "all" || location !== "All" || query.trim() !== "") && (
        <div className="mb-3 flex items-center justify-between gap-2 px-1 text-sm text-stone-500 dark:text-stone-400">
          <p role="status">{filteredItems.length} of {pantry.itemCount} items</p>
          <button type="button" onClick={() => {setStockFilter("all");setLocation("All");setQuery("");}}
            className="min-h-11 font-medium text-emerald-800 dark:text-emerald-300">Clear filters</button>
        </div>
      )}

      {loading && (
        <div className="nook-card rounded-3xl p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          Loading pantry...
        </div>
      )}

      {!loading && loadError && (
        <div className="nook-card rounded-3xl p-8 text-center">
          <p className="font-medium text-stone-900 dark:text-stone-100">
            Couldn't load Pantry
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !loadError && pantry && groups.length === 0 && (
        <div className="rounded-3xl bg-emerald-50 px-6 py-10 text-center dark:bg-emerald-400/[0.13]">
          <Package
            size={26}
            className="mx-auto text-emerald-800 dark:text-emerald-400"
          />
          <p className="mt-4 font-medium text-stone-900 dark:text-stone-100">
            {pantry.itemCount === 0 ? "Your pantry is empty" : "No matches"}
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {pantry.itemCount === 0
              ? "Add items manually or scan your next shopping receipt."
              : "No items match the selected stock status, search and storage filters."}
          </p>
        </div>
      )}

      {!loading && !loadError && groups.length > 0 && (
        <div className="grid items-start gap-7 lg:grid-cols-2 2xl:grid-cols-3">
          {groups.map((group) => (
            <section key={group.storageLocation}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  {group.storageLocation}
                </h2>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {group.items.length}
                </span>
              </div>

              <div className="nook-card overflow-hidden rounded-3xl">
                <div className="divide-y divide-line">
                  {group.items.map((item) => (
                    <article
                      key={item.id}
                      className="flex gap-3 px-4 py-4 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-medium text-stone-900 dark:text-stone-100">
                            {item.name}
                          </h3>
                          {item.isLowStock && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                              Low
                            </span>
                          )}
                          {item.isExpired && (
                            <span className="rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-rose-600">
                              Expired
                            </span>
                          )}
                          {item.isExpiringSoon && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800 dark:bg-rose-400/10 dark:text-rose-300">
                              Expiring
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                          {formatQuantity(item)}
                          {item.category ? ` · ${item.category}` : ""}
                        </p>

                        {(item.expiryDate || item.notes) && (
                          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                            {[
                              item.expiryDate
                                ? `${item.isExpired ? "Expired" : "Expires"} ${formatDay(item.expiryDate)}`
                                : null,
                              item.notes,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}

                        {item.isLowStock && onShoppingList.has(item.id) && (
                          <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                            <ShoppingCart size={13} aria-hidden="true" /> On shopping list
                          </p>
                        )}
                        {item.isLowStock && !onShoppingList.has(item.id) && (
                          <button
                            type="button"
                            disabled={shoppingIds.includes(item.id) || shoppingOffline || shoppingPending > 0}
                            title={shoppingOffline || shoppingPending > 0 ? "Shopping list must be synced before adding items" : undefined}
                            onClick={() => void sendToShopping(item)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-100 disabled:opacity-40 dark:bg-amber-400/10 dark:text-amber-300"
                          >
                            <ShoppingCart size={13} />
                            {shoppingIds.includes(item.id)
                              ? "Adding..."
                              : "Add to Shopping"}
                          </button>
                        )}
                      </div>

                      <div className="flex shrink-0 items-start gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => openEdit(item)}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 dark:text-stone-400 transition hover:bg-fill hover:text-stone-700 dark:hover:text-stone-200"
                        >
                          <Pencil size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

      {itemModalOpen && (
        <PantryItemModal
          item={editingItem}
          onClose={() => {
            setItemModalOpen(false);
            setEditingItem(null);
          }}
          onSubmit={saveItem}
          onRemove={editingItem ? () => void removeItem(editingItem) : undefined}
        />
      )}

      {receiptOpen && (
        <ReceiptScanModal
          onClose={() => setReceiptOpen(false)}
          onImported={handleReceiptImported}
        />
      )}
    </main>
  );
}

export default PantryPage;
