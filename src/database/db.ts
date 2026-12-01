
import Dexie, { Table } from "dexie";
import type {
  Shop, Customer, Product, Transaction, TransactionItem, LedgerEntry,
  Expense, Supplier, PurchaseOrder, AuditLog, SyncQueueItem,
} from "@/types";

export class BolSetuDB extends Dexie {
  shop!: Table<Shop, string>;
  customers!: Table<Customer, string>;
  products!: Table<Product, string>;
  transactions!: Table<Transaction, string>;
  transactionItems!: Table<TransactionItem, string>;
  ledgerEntries!: Table<LedgerEntry, string>;
  expenses!: Table<Expense, string>;
  suppliers!: Table<Supplier, string>;
  purchaseOrders!: Table<PurchaseOrder, string>;
  auditLogs!: Table<AuditLog, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super("BolSetuDB");

    this.version(1).stores({
      shop: "id",
      customers: "id, name, phone",
      products: "id, name, sku, category",
      transactions: "id, type, status, customerId, createdAt",
      transactionItems: "id, transactionId, productId",
      ledgerEntries: "id, customerId, createdAt",
      expenses: "id, category, date",
      suppliers: "id, name",
      purchaseOrders: "id, supplierId, productId, status",
      auditLogs: "id, entity, createdAt",
      syncQueue: "id, status, createdAt",
    });

    this.version(2).stores({
      shop: "id",
      customers: "id, name, phone",
      products: "id, name, sku, category",
      transactions: "id, type, status, customerId, createdAt",
      transactionItems: "id, transactionId, productId",
      ledgerEntries: "id, customerId, createdAt",
      expenses: "id, category, date, transactionId",
      suppliers: "id, name",
      purchaseOrders: "id, supplierId, productId, status",
      auditLogs: "id, entity, createdAt",
      syncQueue: "id, status, createdAt",
    });

    this.version(3).stores({
      shop: "id",
      customers: "id, name, phone",
      products: "id, name, sku, category",
      transactions: "id, type, status, customerId, createdAt",
      transactionItems: "id, transactionId, productId",
      ledgerEntries: "id, customerId, createdAt",
      expenses: "id, category, date, transactionId",
      suppliers: "id, name",
      purchaseOrders: "id, supplierId, productId, status, createdAt",
      auditLogs: "id, entity, createdAt",
      syncQueue: "id, status, createdAt",
    }).upgrade(async (tx) => {
      await tx.table("purchaseOrders").toCollection().modify((po: any) => {
        if (!po.createdAt) {
          po.createdAt = po.updatedAt || new Date().toISOString();
        }
      });
    });
  }
}

export const db = new BolSetuDB();

