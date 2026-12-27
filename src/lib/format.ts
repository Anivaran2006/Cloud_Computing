export const money = (amount: number) =>
  "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const hourLabel = (hour: number) => String(hour).padStart(2, "0") + ":00";
