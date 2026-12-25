-- The owner took the visual packs off sale: a purchase saves the looks in
-- user_wallet.unlocked_themes, but nothing in the game applies them yet.
-- The rows stay, so old receipts keep their product and a paid order is still
-- delivered. To sell them again: SET active = true for the same keys.
UPDATE public.store_products
SET active = false
WHERE kind = 'cosmetic'
  AND key IN ('celebration_pack', 'stadium_pack', 'theme_pack', 'club_kit_pack');
