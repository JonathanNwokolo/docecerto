# Doce Certo — Regras de Cálculo Financeiro

## Convenções

- Valores monetários armazenados em **centavos inteiros** (ex: R$ 6,00 = 600).
- Quantidades com precisão decimal (REAL no SQLite).
- Arredondamento para apresentação: 2 casas decimais, round-half-up.
- Biblioteca decimal para operações intermediárias (evitar ponto flutuante).
- Nenhum cálculo financeiro dentro de componentes visuais.

---

## 1. Custo Unitário do Ingrediente

```
custo_unitario = preco_compra / quantidade_compra
```

Exemplo: Farinha 1 kg por R$ 6,00 → 600 / 1000 = 0,6 centavos/grama.

### Com Perda

```
quantidade_efetiva = quantidade_compra * (1 - percentual_perda)
custo_unitario = preco_compra / quantidade_efetiva
```

Exemplo: 1 kg com 10% perda → efetiva = 900g → custo = 600/900 ≈ 0,667 centavos/g.

### Custo de Uso em Receita

```
custo_uso = quantidade_utilizada * custo_unitario
```

Exemplo: 300g de farinha a 0,6 c/g → 300 * 0,6 = 180 centavos = R$ 1,80.
Com 10% perda: 300 * 0,667 ≈ 200 centavos = R$ 2,00.

---

## 2. Conversões de Unidade

| De | Para | Fator |
|----|------|-------|
| kg | g | × 1000 |
| g | kg | ÷ 1000 |
| L | ml | × 1000 |
| ml | L | ÷ 1000 |
| un | un | 1 |

**Proibido:** converter massa ↔ volume sem densidade explícita.

---

## 3. Custo da Receita

```
custo_ingredientes = Σ(custo_uso de cada ingrediente)
custo_mao_de_obra = valor_hora * horas_producao
custo_fixo_rateado = (despesas_fixas_mensais / horas_produtivas_mensais) * horas_producao
gastos_miudos = custo_ingredientes * percentual_gastos_miudos   (gás, luz, plástico, etiqueta; não incide sobre sub-receitas)
custo_total_receita = custo_ingredientes + custo_sub_receitas + custo_mao_de_obra + custo_fixo_rateado + gastos_miudos
```

### Custo por Unidade de Rendimento

```
custo_por_unidade = custo_total_receita / rendimento
```

Exemplo: Receita custa R$ 45,00 e rende 30 brigadeiros → 4500/30 = 150 centavos = R$ 1,50/un.

---

## 4. Custo do Produto

```
custo_produto = Σ(custo_componente * quantidade_componente) + custo_embalagem + custo_outros_diretos_produto
```

Exemplo: Caixa com 6 brigadeiros → 6 * 150 = 900 centavos = R$ 9,00 (sem embalagem).

---

## 5. Precificação

### 5.1 Markup (acréscimo sobre custo)

```
preco_markup = custo * (1 + markup_percentual)
```

Exemplo: Custo R$ 80, markup 50% → 8000 * 1,5 = 12000 = R$ 120,00.

### 5.2 Margem (percentual do preço de venda)

```
preco_margem = custo / (1 - margem_percentual)
```

Exemplo: Custo R$ 80, margem 50% → 8000 / 0,5 = 16000 = R$ 160,00.

### 5.3 Com Taxa de Venda

```
preco_markup_com_taxa = [custo * (1 + markup)] / (1 - taxa)
preco_margem_com_taxa = custo / (1 - taxa - margem)
```

Exemplo: Custo R$ 80, markup 50%, taxa 5%:
→ (8000 * 1,5) / 0,95 = 12000 / 0,95 ≈ 12631,58 → R$ 126,32.

**Bloqueio:** Se `(1 - taxa - margem) <= 0` ou `(1 - taxa) <= 0`, o cálculo é impossível. Exibir erro explicativo.

### 5.4 Ponto de Equilíbrio

```
preco_equilibrio = custo / (1 - taxa)
```

Se preço informado < preço_equilibrio → alerta: "Este preço não cobre os custos."

---

## 6. Indicadores de Resultado

```
lucro_estimado = preco_venda - custo_total
margem_lucro = lucro_estimado / preco_venda * 100
retorno_sobre_custo = lucro_estimado / custo_total * 100
```

**Nota:** "Lucro estimado" ≠ lucro líquido contábil. É uma estimativa operacional.

---

## 7. Histórico e Snapshots

- Quando o preço de um ingrediente muda → registrar em `ingredient_price_history`.
- Recalcular custos **atuais** das receitas relacionadas.
- **Preservar** snapshots de precificação já registrados (`cost_snapshots`).
- Snapshots são imutáveis após criação.

---

## 8. Validações Obrigatórias

- Quantidade comprada > 0.
- Preço de compra >= 0.
- Rendimento > 0.
- Percentual de perda entre 0 e 1 (exclusive 1).
- Taxa de venda entre 0 e 1 (exclusive 1).
- Markup >= 0.
- Margem entre 0 e 1 (exclusive 1).
- Denominador de fórmulas com taxa/margem > 0.
- Sem referências circulares entre receitas.
- Unidades compatíveis na composição.