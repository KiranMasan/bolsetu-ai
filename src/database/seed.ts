import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Customer, Product, Supplier, Expense, Transaction, TransactionItem, LedgerEntry } from "@/types";

const now = () => new Date().toISOString();

export async function seedDemoData() {
  await db.transaction(
    "rw",
    [
      db.shop,
      db.customers,
      db.products,
      db.suppliers,
      db.expenses,
      db.transactions,
      db.transactionItems,
      db.ledgerEntries,
    ],
    async () => {
      const count = await db.shop.count();
      if (count > 0) return;

  const shopId = uid();
  await db.shop.add({
    id: shopId,
    name: "Shree Ganesh General Store",
    owner: "Ramesh Patel",
    phone: "+91 98765 43210",
    address: "Shop 12, MG Road, Ahmedabad, Gujarat",
    currency: "INR",
    language: "hi",
    theme: "light",
    createdAt: now(),
    updatedAt: now(),
  });

  const customers: Customer[] = [
    { id: uid(), name: "Ramesh Kumar", phone: "9876543210", address: "Ahmedabad", creditLimit: 5000, balance: 1350, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Suresh Sharma", phone: "9876543211", address: "Ahmedabad", creditLimit: 3000, balance: 450, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Priya Desai", phone: "9876543212", address: "Surat", creditLimit: 2000, balance: 0, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Amit Verma", phone: "9876543213", address: "Vadodara", creditLimit: 4000, balance: 800, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Neha Joshi", phone: "9876543214", address: "Rajkot", creditLimit: 1500, balance: 200, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Vikram Singh", phone: "9876543215", address: "Gandhinagar", creditLimit: 6000, balance: 1500, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Anjali Mehta", phone: "9876543216", address: "Bhavnagar", creditLimit: 2500, balance: 0, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Karan Patel", phone: "9876543217", address: "Anand", creditLimit: 3500, balance: 600, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Meena Rao", phone: "9876543218", address: "Nadiad", creditLimit: 2000, balance: 300, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Rahul Gupta", phone: "9876543219", address: "Ahmedabad", creditLimit: 5000, balance: 0, createdAt: now(), updatedAt: now() },
  ];
  await db.customers.bulkAdd(customers);
  const openingBalanceEntries: LedgerEntry[] = customers
  .filter((customer) => customer.balance > 0 && customer.id !== customers[0].id)
  .map((customer) => ({
    id: uid(),
    customerId: customer.id,
    type: "debit",
    amount: customer.balance,
    balanceAfter: customer.balance,
    note: "Opening balance",
    createdAt: now(),
  }));

if (openingBalanceEntries.length > 0) {
  await db.ledgerEntries.bulkAdd(openingBalanceEntries);
}
  const products: Product[] = [
    { id: uid(), name: "Rice (Chawal)", sku: "RICE-001", category: "Groceries", unit: "kg", purchasePrice: 45, sellingPrice: 60, stock: 50, minStock: 10, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Wheat Flour (Atta)", sku: "ATTA-001", category: "Groceries", unit: "kg", purchasePrice: 32, sellingPrice: 45, stock: 40, minStock: 10, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Sugar (Cheeni)", sku: "SUGAR-001", category: "Groceries", unit: "kg", purchasePrice: 40, sellingPrice: 52, stock: 30, minStock: 8, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Cooking Oil", sku: "OIL-001", category: "Groceries", unit: "litre", purchasePrice: 120, sellingPrice: 150, stock: 25, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Tea (Chai)", sku: "TEA-001", category: "Beverages", unit: "pack", purchasePrice: 80, sellingPrice: 110, stock: 20, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Milk", sku: "MILK-001", category: "Dairy", unit: "litre", purchasePrice: 50, sellingPrice: 65, stock: 15, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Biscuits", sku: "BISC-001", category: "Snacks", unit: "pack", purchasePrice: 20, sellingPrice: 30, stock: 60, minStock: 15, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Soap", sku: "SOAP-001", category: "Personal Care", unit: "piece", purchasePrice: 25, sellingPrice: 40, stock: 40, minStock: 10, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Shampoo", sku: "SHMP-001", category: "Personal Care", unit: "bottle", purchasePrice: 90, sellingPrice: 130, stock: 12, minStock: 3, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Detergent", sku: "DET-001", category: "Household", unit: "kg", purchasePrice: 70, sellingPrice: 95, stock: 18, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Salt", sku: "SALT-001", category: "Groceries", unit: "kg", purchasePrice: 18, sellingPrice: 25, stock: 25, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Spices (Masala)", sku: "MASALA-001", category: "Groceries", unit: "pack", purchasePrice: 45, sellingPrice: 65, stock: 22, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Lentils (Dal)", sku: "DAL-001", category: "Groceries", unit: "kg", purchasePrice: 90, sellingPrice: 120, stock: 20, minStock: 5, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Chips", sku: "CHIPS-001", category: "Snacks", unit: "pack", purchasePrice: 15, sellingPrice: 20, stock: 50, minStock: 10, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Cold Drink", sku: "DRINK-001", category: "Beverages", unit: "bottle", purchasePrice: 30, sellingPrice: 45, stock: 36, minStock: 10, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Bread", sku: "BREAD-001", category: "Bakery", unit: "piece", purchasePrice: 25, sellingPrice: 40, stock: 10, minStock: 3, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Eggs", sku: "EGGS-001", category: "Dairy", unit: "dozen", purchasePrice: 60, sellingPrice: 80, stock: 8, minStock: 2, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Butter", sku: "BUTTER-001", category: "Dairy", unit: "pack", purchasePrice: 45, sellingPrice: 60, stock: 14, minStock: 4, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Toothpaste", sku: "TP-001", category: "Personal Care", unit: "tube", purchasePrice: 55, sellingPrice: 85, stock: 16, minStock: 4, createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Notebook", sku: "NB-001", category: "Stationery", unit: "piece", purchasePrice: 20, sellingPrice: 35, stock: 25, minStock: 5, createdAt: now(), updatedAt: now() },
  ];
  await db.products.bulkAdd(products);

  const suppliers: Supplier[] = [
    { id: uid(), name: "Gujarat Wholesale Mart", phone: "9988776655", address: "Ahmedabad", createdAt: now(), updatedAt: now() },
    { id: uid(), name: "Fresh Dairy Distributors", phone: "9988776656", address: "Surat", createdAt: now(), updatedAt: now() },
    { id: uid(), name: "National FMCG Supply", phone: "9988776657", address: "Vadodara", createdAt: now(), updatedAt: now() },
  ];
  await db.suppliers.bulkAdd(suppliers);

  const expenses: Expense[] = [
    { id: uid(), category: "Electricity", amount: 1200, date: now(), note: "Monthly bill", createdAt: now() },
    { id: uid(), category: "Rent", amount: 8000, date: now(), note: "Shop rent", createdAt: now() },
    { id: uid(), category: "Transport", amount: 300, date: now(), note: "Delivery", createdAt: now() },
  ];
  await db.expenses.bulkAdd(expenses);
  // Create matching transactions for demo expenses.
  const expenseTransactions: Transaction[] = expenses.map((expense) => ({
    id: uid(),
    type: "expense",
    total: expense.amount,
    discount: 0,
    status: "completed",
    syncStatus: "synced",
    notes: expense.note,
    createdAt: expense.createdAt,
    updatedAt: expense.createdAt,
  }));

  await db.transactions.bulkAdd(expenseTransactions);
  // Seed a few transactions
  const rice = products[0];
  const oil = products[3];
  const cust = customers[0];
  const t1: Transaction = { id: uid(), type: "sale", paymentMethod: "cash", total: rice.sellingPrice * 2, discount: 0, status: "completed", syncStatus: "synced", createdAt: now(), updatedAt: now() };
  const t1items: TransactionItem[] = [{ id: uid(), transactionId: t1.id, productId: rice.id, quantity: 2, unitPrice: rice.sellingPrice, costPrice: rice.purchasePrice, discount: 0 }];
  await db.transactions.add(t1);
  await db.transactionItems.bulkAdd(t1items);

  const t2: Transaction = { id: uid(), type: "sale", paymentMethod: "credit", total: oil.sellingPrice * 1, discount: 0, customerId: cust.id, status: "completed", syncStatus: "synced", createdAt: now(), updatedAt: now() };
  const t2items: TransactionItem[] = [{ id: uid(), transactionId: t2.id, productId: oil.id, quantity: 1, unitPrice: oil.sellingPrice, costPrice: oil.purchasePrice, discount: 0 }];
  await db.transactions.add(t2);
  await db.transactionItems.bulkAdd(t2items);
  // Deduct stock for the seeded demo sales.
  await db.products.update(rice.id, {
    stock: rice.stock - 2,
    updatedAt: now(),
  });

  await db.products.update(oil.id, {
    stock: oil.stock - 1,
    updatedAt: now(),
  });
  await db.ledgerEntries.bulkAdd([
  {
    id: uid(),
    customerId: cust.id,
    type: "debit",
    amount: 1200,
    balanceAfter: 1200,
    note: "Opening balance",
    createdAt: now(),
  },
  {
    id: uid(),
    customerId: cust.id,
    transactionId: t2.id,
    type: "debit",
    amount: t2.total,
    balanceAfter: 1200 + t2.total,
    note: "Credit sale",
    createdAt: now(),
  },
]);
    }
  );
}

// Opens the local database without inserting demo records.
// Demo data must only be loaded through an explicit user action.
export async function ensureSeed() {
  await db.open();
}
