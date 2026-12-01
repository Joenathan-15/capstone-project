CREATE TABLE items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    sellPrice NUMERIC(12, 2) NOT NULL CHECK (sellPrice >= 0),
    costPrice NUMERIC(12, 2) NOT NULL CHECK (costPrice >= 0),
    stockQty INTEGER NOT NULL DEFAULT 0 CHECK (stockQty >= 0),
    minStockThreshold INTEGER NOT NULL DEFAULT 0 CHECK (minStockThreshold >= 0),
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    saleDate TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    totalAmount NUMERIC(12, 2) NOT NULL CHECK (totalAmount >= 0),
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    expenseDate TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    itemId INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unitPrice NUMERIC(12, 2) NOT NULL CHECK (unitPrice >= 0),
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    saleId INTEGER NOT NULL,
    FOREIGN KEY (itemId) REFERENCES items (id),
    FOREIGN KEY (saleId) REFERENCES sales (id)
);

CREATE TABLE stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    itemId INTEGER NOT NULL,
    movementType TEXT NOT NULL CHECK (movementType IN ('in', 'out')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    note TEXT,
    saleId INTEGER,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (itemId) REFERENCES items (id),
    FOREIGN KEY (saleId) REFERENCES sales (id)
);

CREATE TABLE finance_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    saleId INTEGER,
    expenseId INTEGER,
    transactionType TEXT NOT NULL CHECK (transactionType IN ('income', 'expense')),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    transactionDate TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (
        (transactionType = 'income' AND saleId IS NOT NULL AND expenseId IS NULL)
        OR (transactionType = 'expense' AND saleId IS NULL AND expenseId IS NOT NULL)
    ),
    FOREIGN KEY (saleId) REFERENCES sales (id),
    FOREIGN KEY (expenseId) REFERENCES expenses (id)
);

CREATE INDEX idx_sale_items_itemId ON sale_items (itemId);
CREATE INDEX idx_sale_items_saleId ON sale_items (saleId);
CREATE INDEX idx_stock_movements_itemId ON stock_movements (itemId);
CREATE INDEX idx_stock_movements_saleId ON stock_movements (saleId);
CREATE INDEX idx_finance_transactions_saleId ON finance_transactions (saleId);
CREATE INDEX idx_finance_transactions_expenseId ON finance_transactions (expenseId);
CREATE INDEX idx_finance_transactions_transactionDate ON finance_transactions (transactionDate);
