ALTER TABLE sales
ADD COLUMN discountAmount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discountAmount >= 0);

ALTER TABLE sales
ADD COLUMN paidAmount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (paidAmount >= 0);

ALTER TABLE sales
ADD COLUMN changeAmount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (changeAmount >= 0);

ALTER TABLE sales
ADD COLUMN paymentMethod TEXT NOT NULL DEFAULT 'Tunai'
CHECK (paymentMethod IN ('Tunai', 'Transfer', 'QRIS', 'Lainnya'));
