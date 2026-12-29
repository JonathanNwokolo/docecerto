-- Tentativas de senha por conta, para limitar quem tenta adivinhar.
-- "key" é o hash do e-mail: a tabela não guarda endereços digitados.
CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
