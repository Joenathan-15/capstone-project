ALTER TABLE items
ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0 CHECK (isDeleted IN (0, 1));

CREATE TRIGGER stock_movements_prevent_deleted_items
BEFORE INSERT ON stock_movements
WHEN COALESCE((SELECT isDeleted FROM items WHERE id = NEW.itemId), 1) = 1
BEGIN
    SELECT RAISE(ABORT, 'Cannot add stock movement for deleted item');
END;
