import { PERSONAL } from "./personal";

/** My business: the expense categories (shared by the page and the forms). */
export const EXPENSE_CATEGORIES = ["marketing", "transport", "phone", "education", "office", "clients", "fees", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type FinanceSettings = {
  commissionShare: number;
  savingsPercent: number;
  savingsGoal: number | null;
  savingsGoalName: string;
  budget: Partial<Record<ExpenseCategory, number>>;
};

/** The broker's part of the commission until they set it: 40–50% on average; a broker on their own keeps it all (this BRIXA's owner: 45%). */
export const defaultShare = (solo: boolean) => (solo && !PERSONAL ? 100 : 45);

export const DEFAULT_FINANCE: Omit<FinanceSettings, "commissionShare"> = {
  savingsPercent: 10,
  savingsGoal: null,
  savingsGoalName: "",
  budget: {},
};
