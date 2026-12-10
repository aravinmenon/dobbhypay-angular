-- ============================================================
-- Driver Management Database Schema & Seed Data
-- Database: dobbyppay
-- ============================================================

CREATE TABLE IF NOT EXISTS `drivers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `driver_code` VARCHAR(20) NOT NULL UNIQUE,
  `full_name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(100) DEFAULT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `license_number` VARCHAR(50) NOT NULL UNIQUE,
  `license_type` VARCHAR(30) NOT NULL DEFAULT 'Light Vehicle (LMV)',
  `license_expiry` DATE NOT NULL,
  `vehicle_assigned` VARCHAR(50) DEFAULT NULL,
  `status` ENUM('active', 'on_trip', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  `rating` DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  `address` TEXT DEFAULT NULL,
  `joined_date` DATE NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- Sample Seed Data
-- ------------------------------------------------------------
INSERT INTO `drivers` 
(`driver_code`, `full_name`, `email`, `phone`, `license_number`, `license_type`, `license_expiry`, `vehicle_assigned`, `status`, `rating`, `address`, `joined_date`) 
VALUES
('DRV-1001', 'Alex Johnson', 'alex.j@example.com', '+1 555-0192', 'DL-98234-NY', 'Heavy Commercial (HMV)', '2027-11-15', 'Truck-04 (Volvo FH)', 'on_trip', 4.85, '742 Evergreen Terrace, Springfield', '2023-01-15'),
('DRV-1002', 'Sarah Conner', 'sarah.c@example.com', '+1 555-0184', 'DL-11209-CA', 'Light Vehicle (LMV)', '2026-10-20', 'Van-02 (Ford Transit)', 'active', 4.92, '101 Cyberdyne Way, Los Angeles', '2023-05-10'),
('DRV-1003', 'Michael Scott', 'm.scott@example.com', '+1 555-0143', 'DL-44821-PA', 'Light Vehicle (LMV)', '2024-03-12', NULL, 'suspended', 3.40, '1725 Slough Avenue, Scranton', '2022-08-01'),
('DRV-1004', 'David Miller', 'dmiller@example.com', '+1 555-0177', 'DL-77312-TX', 'Heavy Commercial (HMV)', '2028-06-30', 'Freight-01 (Kenworth)', 'active', 4.78, '450 Oak Ridge Lane, Austin', '2024-02-18'),
('DRV-1005', 'Emily Davis', 'emily.d@example.com', '+1 555-0165', 'DL-66543-FL', 'Commercial Taxi', '2026-09-30', 'Sedan-05 (Toyota Camry)', 'inactive', 4.65, '88 Ocean Drive, Miami', '2023-11-04')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);
