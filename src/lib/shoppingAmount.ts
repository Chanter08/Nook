import type { ShoppingListItem } from "@/types/shopping";

function formatQuantity(value: number) {
  return Number(value.toFixed(2)).toString();
}

export function formatShoppingAmount(item: ShoppingListItem) {
  if (item.quantity === null) return "";
  const quantity = formatQuantity(item.quantity);
  if (item.packageType && item.packageSize && item.packageSize > 0) {
    const total = Math.round(item.quantity * 100);
    const size = Math.round(item.packageSize * 100);
    const count = Math.ceil(total / size);
    const type = count === 1 ? item.packageType :
      item.packageType === "box" ? "boxes" : item.packageType + "s";
    const unit = item.unit ?? "";
    return `${count} ${type} × ${formatQuantity(item.packageSize)} ${unit}`;
  }
  if (!item.unit || item.unit.toLowerCase() === "each") return quantity;
  return `${quantity} ${item.unit}`;
}
