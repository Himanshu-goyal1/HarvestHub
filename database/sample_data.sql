-- ============================================================================
-- Harvest Hub — Sample Seed Data (Punjab / Indian Agricultural Context)
-- Run after schema.sql.
-- ============================================================================

USE harvest_hub_fee;

-- 1. Categories
INSERT INTO categories (category_name) VALUES
  ('Grains'),
  ('Vegetables'),
  ('Fruits'),
  ('Pulses'),
  ('Spices');

-- 2. Demo Users (Buyers, Farmers, and Admin)
-- Note: Use "Demo Buyer", "Demo Farmer", or "Demo Admin" on /login for 1-click access,
-- or sign up with any new email and password.
INSERT INTO users (name, email, password_hash, role, phone, address, city, is_approved) VALUES
  ('Harpreet Singh', 'harpreet@harvesthub.in', 'pbkdf2_demo_account', 'farmer', '9876543210', 'Village Azizpur, Near Mandi Road', 'Banur, Punjab', TRUE),
  ('Simran Kaur', 'simran@harvesthub.in', 'pbkdf2_demo_account', 'farmer', '9876543211', 'Nabha Road Farm Plot 14', 'Patiala, Punjab', TRUE),
  ('Gurpreet Singh', 'gurpreet@harvesthub.in', 'pbkdf2_demo_account', 'farmer', '9876543212', 'Sidhwan Canal Orchard', 'Ludhiana, Punjab', TRUE),
  ('Aarav Sharma', 'aarav@harvesthub.in', 'pbkdf2_demo_account', 'buyer', '9811122233', 'House 412, Sector 22-B', 'Chandigarh', TRUE),
  ('Admin Coordinator', 'admin@harvesthub.in', 'pbkdf2_demo_account', 'admin', '9800000001', 'Harvest Hub HQ', 'Mohali, Punjab', TRUE);

-- 3. Products (Mix of in-stock crops and upcoming pre-order harvests)
INSERT INTO products
  (product_name, description, category_id, farmer_id, farmer_name, price, quantity, unit, grade, is_organic, harvest_date, available_from, is_active)
VALUES
  ('Sharbati Wheat', 'Sun-dried golden wheat harvested from Banur fields. Ideal for stone-ground atta.', 1, 1, 'Harpreet Singh', 32.00, 500, 'kg', 'Grade A', FALSE, '2026-04-15', NULL, TRUE),
  ('1121 Basmati Rice', 'Long-grain aromatic aged basmati rice grown with canal irrigation.', 1, 1, 'Harpreet Singh', 85.00, 220, 'kg', 'Export Grade', TRUE, '2026-10-20', NULL, TRUE),
  ('Chandramukhi Potato', 'Freshly dug farm potatoes, washed and sorted for daily kitchen use.', 2, 2, 'Simran Kaur', 22.00, 350, 'kg', 'Grade A', FALSE, '2026-02-10', NULL, TRUE),
  ('Desi Red Onion', 'Crisp, pungent red onions cured naturally in open sheds.', 2, 2, 'Simran Kaur', 35.00, 18, 'kg', 'Grade A', FALSE, '2026-05-05', NULL, TRUE),
  ('Kinnow Mandarin', 'Sweet and juicy winter kinnow oranges picked fresh from Punjab orchards.', 3, 3, 'Gurpreet Singh', 55.00, 140, 'kg', 'Orchard Fresh', TRUE, '2026-12-01', NULL, TRUE),
  ('Himachali Apple', 'Crisp highland apples packed in ventilated crates directly from partner orchards.', 3, 3, 'Gurpreet Singh', 110.00, 90, 'kg', 'Premium', FALSE, '2026-09-12', NULL, TRUE),
  ('Moong Dal (Split Green)', 'Unpolished split green gram rich in protein, cleaned and ready to cook.', 4, 1, 'Harpreet Singh', 115.00, 75, 'kg', 'Organic', TRUE, '2026-06-18', NULL, TRUE),
  ('Fresh Alphonso Mango (Pre-Order)', 'Upcoming summer orchard harvest. Reserve crates early before peak season.', 3, 3, 'Gurpreet Singh', 420.00, 40, 'dozen', 'Export Grade', TRUE, '2027-04-25', '2027-04-28', TRUE),
  ('Punjabi Haldi (Upcoming Harvest)', 'High-curcumin organic turmeric fingers curing for next month dispatch.', 5, 2, 'Simran Kaur', 160.00, 60, 'kg', 'Organic', TRUE, '2027-01-15', '2027-01-20', TRUE);

-- 4. Coupons
INSERT INTO coupons (code, discount_percent, is_active) VALUES
  ('HARVEST10', 10, TRUE),
  ('FRESH20', 20, TRUE);

-- 5. Sample Delivered Order + Payment + Review (so rating & review UI works immediately)
INSERT INTO orders (buyer_id, buyer_name, delivery_address, coupon_code, discount_amount, total_amount, order_status, receipt_file) VALUES
  (4, 'Aarav Sharma', 'House 412, Sector 22-B, Chandigarh', NULL, 0.00, 320.00, 'DELIVERED', 'receipt_order_1.txt'),
  (4, 'Aarav Sharma', 'House 412, Sector 22-B, Chandigarh', 'HARVEST10', 11.00, 99.00, 'CONFIRMED', 'receipt_order_2.txt');

INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal, expected_available_date) VALUES
  (1, 1, 10, 32.00, 320.00, NULL),
  (2, 3, 5, 22.00, 110.00, NULL);

INSERT INTO payments (order_id, payment_method, upi_id, amount, payment_status) VALUES
  (1, 'UPI', 'aarav@upi', 320.00, 'PAID'),
  (2, 'COD', NULL, 99.00, 'PENDING');

INSERT INTO reviews (order_item_id, product_id, farmer_id, buyer_id, rating, comment) VALUES
  (1, 1, 1, 4, 5, 'Very clean wheat grains and fast delivery from Banur.');

-- 6. Sample Notification
INSERT INTO notifications (user_id, message, is_read) VALUES
  (4, 'Your Order #1 (Sharbati Wheat) has been DELIVERED. You can now leave a review!', FALSE),
  (1, 'Buyer Aarav Sharma rated Sharbati Wheat 5/5 stars.', FALSE);
