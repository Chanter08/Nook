import { useEffect, useMemo, useState } from "react";
import {
  Camera,
  Check,
  FileImage,
  LoaderCircle,
  ScanLine,
  X,
} from "lucide-react";
import { importReceipt, scanReceipt } from "@/api/pantry";
import { localDate } from "@/api/household";
import type {
  PantryStorageLocation,
  ReceiptImportResult,
  ReceiptScanItem,
  ReceiptScanResponse,
} from "@/types/pantry";

interface ReceiptScanModalProps {
  onClose: () => void;
  onImported: (result: ReceiptImportResult) => Promise<void> | void;
}

interface EditableReceiptItem extends ReceiptScanItem {
  selected: boolean;
}

const categories = [
  "Groceries",
  "Household",
  "Cleaning",
  "Toiletries",
  "Pets",
  "Pharmacy",
  "Other",
];

const locations: PantryStorageLocation[] = [
  "Pantry",
  "Fridge",
  "Freezer",
  "Cleaning",
  "Bathroom",
  "Pet",
  "Medicine",
  "Other",
];

function ReceiptScanModal({
  onClose,
  onImported,
}: ReceiptScanModalProps) {
  const [addStock,setAddStock] = useState(true);
  const [recordExpense,setRecordExpense] = useState(true);
  const [description,setDescription] = useState("");
  const [expenseCategory,setExpenseCategory] = useState("Groceries");
  const [amount,setAmount] = useState("");
  const [purchaseDate,setPurchaseDate] = useState(localDate());
  const [scan, setScan] = useState<ReceiptScanResponse | null>(null);
  const [items, setItems] = useState<EditableReceiptItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedCount = useMemo(
    () => items.filter((item) => item.selected && item.name.trim()).length,
    [items],
  );

  const validExpense = !recordExpense || (!!scan?.receiptHash && !!description.trim() && description.trim().length <= 200 && !!purchaseDate && purchaseDate <= localDate() && purchaseDate >= "1900-01-01" && /^[0-9]+(?:[.][0-9]{1,2})?$/.test(amount) && Number(amount) <= 9999999999.99);
  const stockCount = addStock ? selectedCount : 0;
  const canImport = (stockCount > 0 || recordExpense) && validExpense;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !scanning && !importing) onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [importing, onClose, scanning]);

  async function handleFile(file: File | undefined) {
    if (!file) return;

    try {
      setScanning(true);
      setScan(null);
      setItems([]);
      setError(null);
      setFileName(file.name);

      const result = await scanReceipt(file);
      setScan(result);
      setAddStock(true);setRecordExpense(true);
      setDescription(result.storeName?.trim() || "Shopping receipt");
      setExpenseCategory("Groceries");
      setPurchaseDate(result.purchaseDate && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(result.purchaseDate) ? result.purchaseDate : localDate());
      setAmount(result.currency?.trim().toUpperCase()==="EUR" && result.totalPaid!=null ? result.totalPaid.toFixed(2) : "");
      setItems(
        result.items.map((item) => ({
          ...item,
          selected: item.isLikelyInventoryItem,
        })),
      );
    } catch (caught) {
      console.error(caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Couldn't scan this receipt.",
      );
    } finally {
      setScanning(false);
    }
  }

  function patchItem(index: number, patch: Partial<EditableReceiptItem>) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  async function submitImport() {
    const selected = addStock ? items.filter(
      (item) => item.selected && item.name.trim(),
    ) : [];

    if (!canImport || importing || scanning) return;

    try {
      setImporting(true);
      setError(null);

      const result = await importReceipt({
        receiptHash: scan?.receiptHash ?? null,
        purchaseDate: purchaseDate || null,
        expense: recordExpense ? {description:description.trim(),category:expenseCategory,amount:Number(amount),currency:"EUR"} : undefined,
        items: selected.map((item) => ({
          name: item.name.trim(),
          quantity:
            Number.isFinite(item.quantity) && item.quantity >= 0
              ? item.quantity
              : null,
          unit: item.unit?.trim() || null,
          category: item.category || null,
          storageLocation: item.storageLocation,
          notes:
            item.receiptText && item.receiptText !== item.name
              ? `Receipt: ${item.receiptText}`
              : null,
        })),
      });

      await onImported(result);
      onClose();
    } catch (caught) {
      console.error(caught);
      setError(
        caught instanceof Error
          ? caught.message
          : "Couldn't import the selected items.",
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => {
        if (!scanning && !importing) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl rounded-t-[2rem] bg-white shadow-2xl dark:bg-[#202521] dark:ring-1 dark:ring-white/[0.08] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4 dark:border-white/[0.06]">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Scan receipt
            </h2>
            <p className="mt-0.5 text-sm text-stone-500 dark:text-stone-400">
              Review detected items before anything is added
            </p>
          </div>

          <button
            type="button"
            aria-label="Close"
            disabled={scanning || importing}
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-stone-600 disabled:opacity-40 dark:bg-white/[0.06] dark:text-stone-300"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[72dvh] overflow-y-auto px-5 py-5">
          {!scan && (
            <div className="rounded-3xl border border-dashed border-stone-300 bg-stone-50 p-7 text-center dark:border-white/[0.12] dark:bg-white/[0.035]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
                {scanning ? (
                  <LoaderCircle size={26} className="animate-spin" />
                ) : (
                  <Camera size={26} />
                )}
              </div>

              <p className="mt-4 font-medium text-stone-900 dark:text-stone-100">
                {scanning ? "Reading your receipt..." : "Take or choose a photo"}
              </p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500 dark:text-stone-400">
                JPEG, PNG, or WebP works best. Keep the full receipt flat and readable.
              </p>

              <label className="mx-auto mt-5 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-medium text-white dark:bg-emerald-700">
                <FileImage size={17} />
                {fileName ? "Choose another" : "Choose receipt"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={scanning}
                  className="sr-only"
                  onChange={(event) =>
                    void handleFile(event.target.files?.[0])
                  }
                />
              </label>
            </div>
          )}

          {scan && (
            <>
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300">
                  <ScanLine size={14} />
                  {scan.storeName ?? "Receipt"}
                </div>
                {scan.purchaseDate && (
                  <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-500 dark:bg-white/[0.06] dark:text-stone-400">
                    {scan.purchaseDate}
                  </span>
                )}
                <label className="ml-auto cursor-pointer text-xs font-medium text-emerald-800 dark:text-emerald-400">
                  Scan another
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    className="sr-only"
                    disabled={scanning || importing}
                    onChange={(event) =>
                      void handleFile(event.target.files?.[0])
                    }
                  />
                </label>
              </div>

              <fieldset disabled={scanning || importing} className="mb-5 space-y-3 rounded-2xl border border-stone-200 p-4 dark:border-white/10">
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={recordExpense} onChange={e=>setRecordExpense(e.target.checked)}/> Record a paid expense</label>
                {recordExpense&&<div className="space-y-3">
                  <p className="text-xs text-stone-500">The full receipt total is recorded in Finances, regardless of which products you add to the pantry. Check the amount before saving.</p>
                  <label className="block text-sm">Store / description<input required maxLength={200} value={description} onChange={e=>setDescription(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/15"/></label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm">Total paid (EUR)<input type="number" min="0" max="9999999999.99" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Enter receipt total" className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/15"/></label>
                    <label className="block text-sm">Expense category<select value={expenseCategory} onChange={e=>setExpenseCategory(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/15 dark:bg-[#292e2a]">{["Groceries","Household","Pets","Home maintenance","Other"].map(c=><option key={c}>{c}</option>)}</select></label>
                  </div>
                  {(scan.currency?.trim().toUpperCase()!=="EUR" || scan.totalPaid==null)&&<p className="text-xs text-amber-700 dark:text-amber-300">Receipt total or euro currency not confirmed{scan.currency? " ("+scan.currency+")":""}. Enter the verified amount in EUR manually; no conversion is assumed.</p>}
                  {!scan.receiptHash&&<p className="text-xs text-amber-700 dark:text-amber-300">Expense import requires the updated server. Scan again after deployment, or turn off expense recording.</p>}
                </div>}
                <label className="block text-sm">Purchase date<input type="date" min="1900-01-01" max={localDate()} value={purchaseDate} onChange={e=>setPurchaseDate(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-200 bg-transparent p-2 dark:border-white/15"/></label>
                {!scan.purchaseDate&&<p className="text-xs text-stone-500">No date detected; today's date is prefilled. Confirm the purchase date.</p>}
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={addStock} onChange={e=>setAddStock(e.target.checked)}/> Add selected products to pantry</label>
                <p className="text-xs text-stone-500">Already imported these products? Turn this off to record only the expense.</p>
              </fieldset>
              {addStock && (items.length === 0 ? (
                <div className="rounded-3xl bg-stone-100 p-8 text-center text-sm text-stone-500 dark:bg-white/[0.04] dark:text-stone-400">
                  No product lines were detected. Try a clearer photo.
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, index) => (
                    <div
                      key={`${item.receiptText}-${index}`}
                      className={`rounded-3xl border p-4 transition ${
                        item.selected
                          ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-400/20 dark:bg-emerald-400/[0.05]"
                          : "border-stone-200 bg-stone-50 opacity-70 dark:border-white/[0.07] dark:bg-white/[0.025]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          aria-label={
                            item.selected ? "Exclude item" : "Include item"
                          }
                          onClick={() =>
                            patchItem(index, { selected: !item.selected })
                          }
                          className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                            item.selected
                              ? "border-emerald-700 bg-emerald-700 text-white"
                              : "border-stone-300 text-transparent dark:border-stone-600"
                          }`}
                        >
                          <Check size={14} />
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <input
                              value={item.name}
                              onChange={(event) =>
                                patchItem(index, { name: event.target.value })
                              }
                              className="min-w-0 flex-1 border-0 bg-transparent p-0 font-medium text-stone-900 outline-none dark:text-stone-100"
                            />
                            {item.confidence < 0.7 && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
                                Check
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-xs text-stone-400 dark:text-stone-500">
                            {item.receiptText}
                          </p>

                          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.quantity}
                              onChange={(event) =>
                                patchItem(index, {
                                  quantity: Number(event.target.value),
                                })
                              }
                              aria-label="Quantity"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-xs dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-stone-100"
                            />
                            <input
                              value={item.unit ?? ""}
                              onChange={(event) =>
                                patchItem(index, {
                                  unit: event.target.value || null,
                                })
                              }
                              placeholder="Unit"
                              aria-label="Unit"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-xs dark:border-white/[0.08] dark:bg-white/[0.05] dark:text-stone-100"
                            />
                            <select
                              value={item.category}
                              onChange={(event) =>
                                patchItem(index, {
                                  category: event.target.value,
                                })
                              }
                              aria-label="Category"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-2 text-xs dark:border-white/[0.08] dark:bg-[#292e2a] dark:text-stone-100"
                            >
                              {categories.map((value) => (
                                <option key={value}>{value}</option>
                              ))}
                            </select>
                            <select
                              value={item.storageLocation}
                              onChange={(event) =>
                                patchItem(index, {
                                  storageLocation:
                                    event.target.value as PantryStorageLocation,
                                })
                              }
                              aria-label="Storage location"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-2 text-xs dark:border-white/[0.08] dark:bg-[#292e2a] dark:text-stone-100"
                            >
                              {locations.map((value) => (
                                <option key={value}>{value}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </>
          )}

          {error && (
            <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        {scan && (
          <div className="border-t border-stone-100 p-4 dark:border-white/[0.06]">
            <button
              type="button"
              disabled={!canImport || importing || scanning}
              onClick={() => void submitImport()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-900 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-40 dark:bg-emerald-700 dark:hover:bg-emerald-600"
            >
              {importing ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Check size={17} />
              )}
              {importing
                ? "Adding..."
                : stockCount > 0 ? `Add ${stockCount} ${stockCount === 1 ? "item" : "items"}${recordExpense ? " & record expense" : " to pantry"}` : "Record expense only"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ReceiptScanModal;
