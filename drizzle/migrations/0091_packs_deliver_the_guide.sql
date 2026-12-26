-- The guide at /produtos promised more than a purchase delivered. The owner
-- chose to deliver what the guide says (2026-12-26). Prices stay the same.
-- coins_medium also gets its own name: it was sold under the name of coins_large.
-- Only a row that still holds the old amounts changes, so running this again,
-- or after a later edit of the shop, does nothing. A checkout opened before the
-- change keeps the contents saved with it.
UPDATE public.store_products AS p
SET name = g.name,
    description = g.description,
    coins = g.coins,
    contents = p.contents || jsonb_build_object(
      'coins', g.coins, 'scoutReports', g.reports, 'trainingBoosts', g.boosts)
FROM (VALUES
  ('coins_starter', 'Moedas iniciais', '250 moedas e 1 relatório de olheiro.', 200, 0, 0, 250, 1, 0),
  ('coins_small', 'Bolsa de moedas', '600 moedas e 2 relatórios de olheiro.', 500, 0, 0, 600, 2, 0),
  ('coins_medium', 'Baú de moedas', '2.000 moedas, 5 relatórios de olheiro e 2 impulsos de treino.', 1500, 0, 0, 2000, 5, 2),
  ('coins_large', 'Cofre de moedas', '4.800 moedas, 10 relatórios de olheiro e 5 impulsos de treino. O melhor preço por moeda.', 4000, 0, 0, 4800, 10, 5),
  ('scout_pack', 'Pacote de olheiro', '15 relatórios de olheiro e 1 impulso de treino.', 0, 10, 0, 0, 15, 1),
  ('training_pack', 'Treino intensivo', '10 impulsos de treino e 3 relatórios de olheiro.', 0, 0, 1, 0, 3, 10)
) AS g(key, name, description, old_coins, old_reports, old_boosts, coins, reports, boosts)
WHERE p.key = g.key
  AND p.coins = g.old_coins
  AND p.contents @> jsonb_build_object(
    'coins', g.old_coins, 'scoutReports', g.old_reports, 'trainingBoosts', g.old_boosts);
