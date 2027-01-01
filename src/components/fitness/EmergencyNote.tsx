import { Phone } from "lucide-react";

/** 112 works across the EU and in the UK, also from a locked phone. */
export default function EmergencyNote({ className = "" }: { className?: string }) {
  return <div className={"rounded-2xl bg-red-700 p-4 text-white " + className}>
    <p className="text-lg font-semibold">This can be an emergency</p>
    <p className="mt-1 text-[15px]">Call 112 or go to emergency care now. Don’t drive yourself: ask someone to take you, or ask for an ambulance.</p>
    <a href="tel:112" className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 font-semibold text-red-700"><Phone size={18} aria-hidden="true" />Call 112</a>
  </div>;
}
