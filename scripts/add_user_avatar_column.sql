-- Executar uma vez na base de dados existente antes de publicar a API atualizada.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_data TEXT;
