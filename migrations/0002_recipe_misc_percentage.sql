-- Gastos miúdos (gás, luz, plástico, etiqueta) como fração do custo dos ingredientes da receita.
-- Receitas existentes ficam em 0, então nenhum custo já calculado muda.
ALTER TABLE recipes ADD COLUMN misc_percentage REAL NOT NULL DEFAULT 0 CHECK (misc_percentage >= 0 AND misc_percentage <= 1);
