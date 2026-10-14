-- Se ejecuta UNA vez como administrador de MySQL:   sudo mysql < deploy/mysql/crear_base.sql
-- Cambiar la clave antes de ejecutar. Requiere MySQL 8.0.13 o posterior (el esquema usa DEFAULT (UUID()), columnas
-- generadas y collation utf8mb4_0900_ai_ci). MariaDB NO sirve. Comprobar antes:  SELECT VERSION();
CREATE DATABASE IF NOT EXISTS operador_legislativo CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'operador'@'localhost' IDENTIFIED BY 'CAMBIAR_ESTA_CLAVE';
GRANT ALL PRIVILEGES ON operador_legislativo.* TO 'operador'@'localhost';
-- Base desechable para el CI / pruebas en el servidor (NO usar la de producción: la prueba hace drop_all).
-- CREATE DATABASE IF NOT EXISTS operador_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- GRANT ALL PRIVILEGES ON operador_test.* TO 'operador'@'localhost';
FLUSH PRIVILEGES;
