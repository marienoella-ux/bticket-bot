-- Persiste en base ce qui reposait jusqu'ici sur des Map en mémoire (perdues à chaque redémarrage) :
-- la date d'envoi du message vendeur et du message admin lors d'une vérification prolongée
-- (IN_RECONCILIATION), et la date de dernière vérification du statut auprès de pawaPay.
-- Toutes nullables : une valeur NULL signifie "jamais envoyé" / "jamais vérifié".
alter table recharge_payments
  add column vendor_notified_at timestamptz,
  add column admin_notified_at timestamptz,
  add column last_checked_at timestamptz;
