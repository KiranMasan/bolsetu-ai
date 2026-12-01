export type PaymentMethod = "cash" | "upi" | "credit";
export type TransactionType = "sale" | "payment" | "expense" | "purchase";
export type TransactionStatus = "completed" | "cancelled" | "pending";
export type SyncStatus = "pending" | "synced" | "failed";
export type LedgerType = "debit" | "credit";
export type POStatus = "pending" | "received" | "cancelled";

export interface Shop {
  id: string;
  name: string;
  owner: string;
  phone: string;
  address: string;
  currency: string;
  language: string;
  theme: "light" | "dark";
  pin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  creditLimit: number;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  stock: number;
  minStock: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  paymentMethod?: PaymentMethod;
  total: number;
  discount: number;
  customerId?: string;
  supplierId?: string;
  notes?: string;
  status: TransactionStatus;
  syncStatus: SyncStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionItem {
  id: string;
  transactionId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discount: number;
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  transactionId?: string;
  type: LedgerType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  transactionId?: string;
  category: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  productId: string;
  quantity: number;
  unitCost: number;
  status: POStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface SyncQueueItem {
  id: string;
  entity: string;
  operation: string;
  payload: string;
  status: SyncStatus;
  retries: number;
  createdAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}
