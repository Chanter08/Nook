export const wasteTypes = {
  organic: { label: "Organic waste (white bag)", color: "bg-white" },
  mixed: { label: "Mixed waste (black bag)", color: "bg-black" },
  recyclable: { label: "Recyclable waste (grey or green bag)", color: "bg-green-500" },
};

export const wasteSchedule: Record<number, keyof typeof wasteTypes | undefined> = {
  0: undefined,
  1: "organic",
  2: "mixed",
  3: "organic",
  4: "recyclable",
  5: "organic",
  6: "mixed",
};

