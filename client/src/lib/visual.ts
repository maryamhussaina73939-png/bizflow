// Friendly product thumbnails (emoji on a soft gradient) chosen from the product name.
const RULES: [RegExp, string, string, string][] = [
  [/bread|sourdough|baguette|loaf|bun/i, "🥖", "#fef3c7", "#fcd34d"],
  [/croissant|pain|pastry|danish/i, "🥐", "#ffedd5", "#fdba74"],
  [/muffin|cake|cupcake|roll|cookie|donut/i, "🧁", "#fce7f3", "#f9a8d4"],
  [/coffee|espresso|latte|white|cappuccino|mocha/i, "☕", "#e7e5e4", "#a8a29e"],
  [/tea|juice|drink|water|soda/i, "🥤", "#dbeafe", "#93c5fd"],
  [/shirt|dress|jacket|jeans|shoe/i, "👕", "#ede9fe", "#c4b5fd"],
  [/phone|laptop|cable|charger|tech/i, "🔌", "#cffafe", "#67e8f9"],
];
export function productVisual(name: string) {
  const r = RULES.find(([re]) => re.test(name));
  return { emoji: r?.[1] ?? "📦", from: r?.[2] ?? "#e2e8f0", to: r?.[3] ?? "#cbd5e1" };
}
