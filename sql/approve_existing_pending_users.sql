-- À exécuter une seule fois, juste après le déploiement de l'inscription automatique (CLAUDE.md).
-- Avant ce déploiement, is_approved = false signifiait "en attente de validation admin" (ancien flux
-- manuel). Depuis l'inscription automatique, is_approved = false ne signifie plus que "compte bloqué"
-- (commande BLOQUER). Cette migration approuve une fois pour toutes les comptes existants qui étaient
-- simplement en attente, pour qu'ils ne voient jamais le message "Ton compte est suspendu...".
-- Sans risque pour un compte bloqué volontairement : la commande BLOQUER n'a pu être utilisée
-- qu'après ce déploiement, donc aucun compte existant à ce moment n'est dans ce cas.
update users
set is_approved = true,
    receipt_quota = coalesce(receipt_quota, 0) + 15
where is_approved = false;
