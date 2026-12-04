ALTER TABLE stock_movements
ADD COLUMN reason TEXT NOT NULL DEFAULT 'Lainnya';

CREATE TRIGGER stock_movements_prevent_negative_outgoing
BEFORE INSERT ON stock_movements
WHEN NEW.movementType = 'out'
  AND NEW.quantity > COALESCE(
    (SELECT stockQty FROM items WHERE id = NEW.itemId),
    0
  )
BEGIN
    SELECT RAISE(ABORT, 'Insufficient stock for outgoing movement');
END;

CREATE TRIGGER stock_movements_decrease_stock_after_outgoing
AFTER INSERT ON stock_movements
WHEN NEW.movementType = 'out'
BEGIN
    UPDATE items
    SET stockQty = stockQty - NEW.quantity,
        updatedAt = CURRENT_TIMESTAMP
    WHERE id = NEW.itemId;
END;
