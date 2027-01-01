import { Link } from "react-router-dom";

/** What to buy and what is already at home, side by side under the Shopping tab. */
export default function ShoppingTabs({ current }: { current: "list" | "pantry" }) {
  return <nav aria-label="Shopping sections" className="nook-segmented mb-5 sm:max-w-md">
    <Link to="/shopping" replace aria-current={current === "list" ? "page" : undefined}>To buy</Link>
    <Link to="/pantry" replace aria-current={current === "pantry" ? "page" : undefined}>Pantry</Link>
  </nav>;
}
