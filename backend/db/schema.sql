CREATE TABLE IF NOT EXISTS kitchens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS blocks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS dining_tables (
  id INT AUTO_INCREMENT PRIMARY KEY,
  block_id INT NOT NULL,
  number VARCHAR(20) NOT NULL,
  capacity INT NOT NULL DEFAULT 4,
  active TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_block_table (block_id, number),
  CONSTRAINT fk_table_block FOREIGN KEY (block_id) REFERENCES blocks(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('admin','waiter','cook') NOT NULL,
  kitchen_id INT NULL,
  push_token VARCHAR(200) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_kitchen FOREIGN KEY (kitchen_id) REFERENCES kitchens(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS menu_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  kitchen_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  is_veg TINYINT(1) NOT NULL DEFAULT 1,
  gst_rate DECIMAL(5,2) NULL,
  available TINYINT(1) NOT NULL DEFAULT 1,
  active TINYINT(1) NOT NULL DEFAULT 1,
  KEY idx_item_kitchen (kitchen_id),
  CONSTRAINT fk_item_cat FOREIGN KEY (category_id) REFERENCES categories(id),
  CONSTRAINT fk_item_kitchen FOREIGN KEY (kitchen_id) REFERENCES kitchens(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  table_id INT NOT NULL,
  waiter_id INT NOT NULL,
  status ENUM('open','closed','cancelled') NOT NULL DEFAULT 'open',
  -- guarantees one open order per table, even with two waiters tapping at once
  open_table_id INT GENERATED ALWAYS AS (IF(status = 'open', table_id, NULL)) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at TIMESTAMP NULL,
  UNIQUE KEY uq_open_table (open_table_id),
  KEY idx_order_status (status),
  CONSTRAINT fk_order_table FOREIGN KEY (table_id) REFERENCES dining_tables(id),
  CONSTRAINT fk_order_waiter FOREIGN KEY (waiter_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS kots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  kitchen_id INT NOT NULL,
  batch_no INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_kot_kitchen (kitchen_id, created_at),
  CONSTRAINT fk_kot_order FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT fk_kot_kitchen FOREIGN KEY (kitchen_id) REFERENCES kitchens(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  kot_id INT NOT NULL,
  kitchen_id INT NOT NULL,
  menu_item_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  gst_rate DECIMAL(5,2) NULL,
  quantity INT NOT NULL,
  notes VARCHAR(200) NULL,
  status ENUM('pending','preparing','ready','served','cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_oi_order (order_id),
  KEY idx_oi_kot (kot_id),
  KEY idx_oi_kitchen_status (kitchen_id, status),
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders(id),
  CONSTRAINT fk_oi_kot FOREIGN KEY (kot_id) REFERENCES kots(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL UNIQUE,
  bill_no VARCHAR(30) NOT NULL DEFAULT '',
  subtotal DECIMAL(10,2) NOT NULL,
  discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  service_charge DECIMAL(10,2) NOT NULL DEFAULT 0,
  cgst DECIMAL(10,2) NOT NULL DEFAULT 0,
  sgst DECIMAL(10,2) NOT NULL DEFAULT 0,
  round_off DECIMAL(10,2) NOT NULL DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  payment_mode ENUM('cash','card','upi') NOT NULL,
  cashier_id INT NOT NULL,
  paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_bill_paid (paid_at),
  CONSTRAINT fk_bill_order FOREIGN KEY (order_id) REFERENCES orders(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS settings (
  k VARCHAR(50) PRIMARY KEY,
  v VARCHAR(255) NOT NULL
) ENGINE=InnoDB;
