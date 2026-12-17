ALTER TABLE stock_movements
ADD COLUMN supplierName TEXT;

ALTER TABLE stock_movements
ADD COLUMN reference TEXT;

ALTER TABLE stock_movements
ADD COLUMN unitCost NUMERIC(12, 2) CHECK (unitCost IS NULL OR unitCost >= 0);

ALTER TABLE stock_movements
ADD COLUMN receiptId TEXT;

ALTER TABLE stock_movements
ADD COLUMN receiptTotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (receiptTotal >= 0);

ALTER TABLE stock_movements
ADD COLUMN recordExpense INTEGER NOT NULL DEFAULT 0 CHECK (recordExpense IN (0, 1));

ALTER TABLE expenses
ADD COLUMN receiptId TEXT;

CREATE UNIQUE INDEX idx_expenses_receiptId ON expenses (receiptId);

CREATE TRIGGER stock_movements_increase_stock_after_incoming
AFTER INSERT ON stock_movements
WHEN NEW.movementType = 'in'
BEGIN
    UPDATE items
    SET stockQty = stockQty + NEW.quantity,
        updatedAt = NEW.createdAt
    WHERE id = NEW.itemId;
END;

CREATE TRIGGER stock_movements_record_incoming_expense
AFTER INSERT ON stock_movements
WHEN NEW.movementType = 'in'
  AND NEW.recordExpense = 1
  AND NEW.receiptId IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM expenses WHERE receiptId = NEW.receiptId
  )
BEGIN
    INSERT INTO expenses (description, category, amount, expenseDate, receiptId)
    VALUES (
        'Pembelian stok dari ' || COALESCE(NULLIF(NEW.supplierName, ''), 'pemasok'),
        'Pembelian Stok',
        NEW.receiptTotal,
        NEW.createdAt,
        NEW.receiptId
    );
END;

CREATE TRIGGER expenses_create_finance_transaction
AFTER INSERT ON expenses
WHEN NEW.receiptId IS NOT NULL
BEGIN
    INSERT INTO finance_transactions (
        saleId,
        expenseId,
        transactionType,
        amount,
        transactionDate
    )
    VALUES (NULL, NEW.id, 'expense', NEW.amount, NEW.expenseDate);
END;
