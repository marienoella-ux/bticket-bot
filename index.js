const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const path = require('path');
const FormData = require('form-data');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { createClient } = require('@supabase/supabase-js');
const QRCode = require('qrcode'); // carte de bienvenue (Lot I) : QR du lien de parrainage

// Police embarquée (Inter, licence OFL, voir fonts/OFL.txt) : garantit les accents et les chiffres sur le
// reçu même si Render ne dispose d'aucune police système correspondant aux familles demandées (Georgia,
// sans-serif, ui-monospace), auquel cas elle sert de dernier recours dans chaque pile de polices du reçu.
try {
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Inter-Regular.ttf'), 'Inter');
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Inter-Bold.ttf'), 'Inter');
} catch (err) {
  console.error("Police Inter non chargée (le reçu utilisera les polices système disponibles) :", err.message);
}

// Polices de la carte de bienvenue (Fraunces et Gelasio, licence OFL — voir fonts/OFL-Fraunces.txt et
// fonts/OFL-Gelasio.txt). Embarquées en instances statiques (une par graisse/style) plutôt qu'en fichiers
// variables : @napi-rs/canvas n'expose pas l'API d'axes variables de Pillow/FreeType utilisée par le
// script Python de référence (set_variation_by_axes). Comme pour Inter ci-dessus, ce try/catch ne doit
// jamais faire échouer le démarrage ni la génération du reçu : seule la carte de bienvenue en dépend.
try {
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Fraunces-Bold.ttf'), 'Fraunces');
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Fraunces-MediumItalic.ttf'), 'Fraunces');
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Gelasio-Regular.ttf'), 'Gelasio');
  GlobalFonts.registerFromPath(path.join(__dirname, 'fonts', 'Gelasio-Bold.ttf'), 'Gelasio');
} catch (err) {
  console.error("Polices Fraunces/Gelasio non chargées (la carte de bienvenue utilisera les polices système disponibles) :", err.message);
}
const BRAINIACS_ICON_B64 = "iVBORw0KGgoAAAANSUhEUgAAAGQAAAB2CAYAAAA+/DbEAAAIg0lEQVR4nO2dXYhcVx3Af/9z753Z2eaDTeqKoDVUCzF+PBhLH9Ru+hAVDPaLqWAT+xGMkAdRHwQpMp2Hqg9+BdGHIGhCF8XRRlFsEKm7KK1Ug1h1UbS0iLWwFFuzSXbmzr3n78O9k012d3Ymu7O5Z2bPDy67szM7nHt/93yf+z/g8Xg8Q4P09alazTAzYzgAzE0qjYYFdDMT5ulGrWau6e+eDdFfDnnwnluQ6HZsuhvkOS799SkaczG1mqFet5ucxi1FNyFCrSbMzYlU7Fcw4XHCoASAWrD2OU3jT3D6J88CBvBSBsTqxU61aqjXrYzp1xivfBqbRsRxQhwntNspJniXmOgsD91zM6DUunyP55pZeSFrNUOjkfLw3e8gMJ/iUjPJ3wmzQwLacUwUTUhqHgGUuWp/RZ+nJ6vc2TMGwCTmIGHYaUtdfcGVkHaioHdQrZZoNNIVn/GsizWKGtmBdGvaipAJGOd1lDYjYVuVlUJm8p8qf0NVEF1554taAgPIi3yrcZFMju+XDICVQmZnUwCbRr8kjucxQcCKiy2KGERpIChTU8H1SOxWoHuR9dJLCyj/QwRUlwlRAcUi85ucvi1HdyGVSrDm+wCq4YDTs+XpfsG3b++jThBfbwwY36FzDC/EMbwQx/BCHMMLcQwvxDG8EMfwQhzDC3EML8QxXBqLyubxZ2ZG4yaZnFT27dNrXQTihpDO6pV6XRm9BRPZjdanmOKFLC0lEo7cux+jb0aD4Z4OVhWMbSPB83yv8ef8RutrEq9YIR0Z9999q0TRt4H35DORhSZrMCgkqfLQfb/Stn6Sxxsv0MeSqeKEZDKUB+7cIxI+SRjsphVbbDo6Q/qKUB47KGnrF3r/h25j+uwCPXJKcRVoVnmr2OgzRKXdtOIYEQMSjMwhYlhsxoyV9xq54Qj0nu4uTsiBA1nWFXk3NlWE0ZyXFzFYq2r0ViBrfa1B8U1M1c6SolFG0P5uuOJbWb0ZpjplwzeW+0JEJFuX5ziq2bFB3BeiehFrL2UVvqO5JVsmtR2RsY1+lbtClIRyKSRufVVN8nUqpkQ7THr/43WmlYTYSlui1jeISh8njhM2cF3dFQIgIKoX9PRPXys6KT05cu/iIL6m+FZWbwJAOLY/Iqs03Tr25+nKitQN43YOARBRQHnDtuyna2wbbLqGIYdsKbwQx/BCHMMLcQwvxDG8EMfwQhzDC3EML8QxvBDH8EIcwwtxDPcHFwfPldOPzg1Wbp0cUqsZqtVOVIrsyF47NT+8NXLIlZHvqtUKO6gQTCxw8mQ7/4QzsVq2gpDOctU3ShR9AfQDtHUnyauv8GD1jLYXHmP67HkckTLaRVYWqFM5Wn2rhOHTlKJjIHsQmcDILZTKn5Nw+1McuWs3S7OAhTLaQnIk1pOUojex2IxJraKqJKllsdlirLxfiL4IWKrVwq9H4QnYNDr1xuH73o6RO2i2LCIlJM8JIgahRLNlwX6Uo9VdLkTGG10hc3PZhZV0D2GgXaLjCaoGkZ0k3ARAreaFbCphukCmY7ULnUvSFJOev67p6sLoCsnCoQvxDX8kaf+LMFzlYRm1WaBP+R03PfEi0PejZ5vF6ArJOn6G6enzIH/InsxavvhWlMCAyNPUsS6EKhxlIR2EIYqMtxWE9O7siTuR8baCkKHCC3EML8QxvBDH8EIcwwtxDC/EMYoW0nsgT1fZnWGEKVpI73BMxrTXfH/EKEpINoh3+O5JhLeRWmDZM3qigiqqeUiKubVDUhSEMDub8sDUGMr7SVNQvfo8VA1pCsj7OF7ddnnQswvFCOkM4kkwRSm6EZuuMjEkhiQFOMix6k4XJo9WkM2dKEzuJZC9pCkrHv4UMSSpEoZ7WOCddAY9u1BokWXUvh6wdNtlIRucrbDITqDwyaMVdCbBLJX8XumWixUR+gksUIyQPCKODYO/Y9VkG8QsQ1URsai8ghnPNo7JIrO5Q1b8gCbPk9qFy08MX00mI0lalKJ/ALBvn2Pxsjrl6EV+S9L+J2EUgMZ0FrCpKkibcskg+n1OnWpescjNJbLFdo+fmUc4zVjZoMSgKao2O4ipjBngB3xn+t9Uq8Fak2BFFVlKrSY0GotqeBjVS5RKJSTf/S0IhPGxMs3FZzQdeyzfW9HN4JiNhqVWMxrGn6fZ/DXjY2XCKCAMDVFoGC+Xabae0UX5bD/nUdzETL1u85Uhv9GP3XW7lMs1kPci7AD+Q7P1Iw3aj3Lqxz3D4hWMUq8DLOix/R80rZuPK1RRmUDkvDSTJyzz36Qx26SP8yh2pmxJyjmFj3D48CTjZjv892VO/vxS/imXZXTIoo6ePNe2nDsBnMi2HJQr54yHICopLEnJfp8Hsgq8Wg2GbN/2TMrUVMDsbJpX8Euv+zyP4oUAlys5RXi0JtTrmvc7hg1ldrYTQkqWve4LN4R0EBQca9qun3WdR9FjWZ5leCGO4YU4hhfiGF6IY3ghjrHBZm8eJvzCBSceB1vB/Lyb6VqDjfZDsh7ouXMJLvaoO50yh9bu9mJjQgwVjh0a59VKRCbHNQLKryWoRkUnpF/WKUQC2gmCfonF8iOMWYfroh0W9EbaCdm+Hm6z/hyiCmImCGTCwcJqCQHsYALlXw82VmSpKol1/0wHFHX6erDRSl3yWT7PgFjrzkkR3Gw9DYrszCydBsmB4pLSYTUhmk8OpSB/IQgkFzOCqAJGVX8POLEYb/UiK1umIqr6ZUmSOwnDEkniYrN2/ShCpRKxuPgsZtvPACcWUnQv/5c2ffywRNEJjLxlKLYe6pfUAvqktpOjTJ95mT42fbwerH2FO1IOHRpn1/htSLILOzy93q6YwGJ4ge/+8E/5X4ZhIUVOtkBtVOkWcqMw+k2MuBC6aKCsY2ttj8fj8Xg8Ho/H4/F4PB6Px7PE/wHzhQYD0Aj3TwAAAABJRU5ErkJggg==";
let brainiacsIconImg = null; // mis en cache après le premier chargement
const TARIF_REF_FCFA = 35;        // prix moyen pondéré par reçu, sert à convertir un montant en crédits
const QUOTA_DEFAUT_APPROBATION = 15;
const REFERRAL_BONUS_PARRAIN = 10;
const REFERRAL_BONUS_FILLEUL = 5;
const BOT_WHATSAPP_NUMBER = "237678107193"; // format E.164 sans le +

// Packs de recharge pawaPay — crédits fixes par pack (TARIF_REF_FCFA reste utilisé par le flux manuel existant)
const PAWAPAY_PACKS = [
  { credits: 20, amount: 800 },
  { credits: 60, amount: 2100 },
  { credits: 150, amount: 4500 },
  { credits: 500, amount: 12500 }
];
const PAWAPAY_PROVIDERS = { MTN: 'MTN_MOMO_CMR', ORANGE: 'ORANGE_CMR' };
const PAWAPAY_CURRENCY = 'XAF';
// Délai au-delà duquel on abandonne (expired) un paiement toujours pending sans statut final
const PAWAPAY_EXPIRE_AFTER_MS = 20 * 60 * 1000;

const app = express();

// Interception du body brut (raw) pour la vérification HMAC de Meta
app.use(express.json({
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));

// --- VARIABLES D'ENVIRONNEMENT ---
const PORT = process.env.PORT || 3000;
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID; // nécessaire pour envoyer un message hors d'une réponse à un webhook entrant (callback pawaPay, filet de sécurité)
const WEBHOOK_VERIFY_TOKEN = process.env.WEBHOOK_VERIFY_TOKEN;
const APP_SECRET = process.env.APP_SECRET;
const ADMIN_PHONE = process.env.ADMIN_PHONE ? process.env.ADMIN_PHONE.replace(/[^0-9]/g, '') : '';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const PAWAPAY_API_TOKEN = process.env.PAWAPAY_API_TOKEN;
const PAWAPAY_BASE_URL = process.env.PAWAPAY_BASE_URL;
const PAWAPAY_ENABLED = process.env.PAWAPAY_ENABLED === 'true';
const PAWAPAY_CALLBACK_SECRET = process.env.PAWAPAY_CALLBACK_SECRET;
const PAWAPAY_ORANGE_ENABLED = process.env.PAWAPAY_ORANGE_ENABLED === 'true'; // Orange Money pawaPay pas encore actif en prod (seul MTN l'est) ; défaut false si absente
const ORANGE_MERCHANT_CODE = process.env.ORANGE_MERCHANT_CODE || ''; // code marchand pour la recharge manuelle ; si absent, aucune option de paiement manuel n'est affichée
const SUPPORT_CONTACT = process.env.SUPPORT_CONTACT || ''; // contact affiché à un compte suspendu ; si absent, cette ligne n'est pas affichée

// --- NOTIFICATIONS HORS FENÊTRE DE 24H (modèles Meta) ---
// Tant que TEMPLATES_ENABLED est à false (défaut), comportement actuel : message libre, échec journalisé
// sans jamais bloquer le crédit. Les noms de modèles sont des constantes configurables (modifiables sans
// toucher au code appelant) ; ils doivent être créés et approuvés dans le gestionnaire WhatsApp Business.
const TEMPLATES_ENABLED = process.env.TEMPLATES_ENABLED === 'true';
const TEMPLATE_ADMIN_NOUVEAU_VENDEUR = process.env.TEMPLATE_ADMIN_NOUVEAU_VENDEUR || 'bt_admin_nouveau_vendeur';
const TEMPLATE_BONUS_PARRAINAGE = process.env.TEMPLATE_BONUS_PARRAINAGE || 'bt_bonus_parrainage';
const TEMPLATE_RECHARGE_CONFIRMEE = process.env.TEMPLATE_RECHARGE_CONFIRMEE || 'bt_recharge_confirmee';
const TEMPLATE_CREDIT_MENSUEL = process.env.TEMPLATE_CREDIT_MENSUEL || 'bt_credit_mensuel';
const TEMPLATE_CARTE_BIENVENUE = process.env.TEMPLATE_CARTE_BIENVENUE || 'bt_carte_bienvenue';
const MESSAGE_COMPTE_SUSPENDU_FR = "Ton compte est suspendu." + (SUPPORT_CONTACT ? `\nSi tu penses que c'est une erreur, écris-nous ici : ${SUPPORT_CONTACT}` : '');
const MESSAGE_COMPTE_SUSPENDU_EN = "Your account is suspended." + (SUPPORT_CONTACT ? `\nIf you think this is a mistake, write to us here: ${SUPPORT_CONTACT}` : '');
function messageCompteSuspendu(user) {
  return (user && user.language === 'en') ? MESSAGE_COMPTE_SUSPENDU_EN : MESSAGE_COMPTE_SUSPENDU_FR;
}
const MESSAGE_BIENVENUE_PRENOM = "Bienvenue sur *B-Ticket* 🧾\nTes reçus professionnels, directement sur WhatsApp.\n\nPour commencer, quel est ton *prénom* ?\n\n_English? Reply *LANGUAGE*._";

// --- INITIALISATION SUPABASE ---
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const messagesTraites = new Set();

// ==========================================
// SYSTEME DE TRADUCTIONS ET HELPERS MULTI-LANGUES
// ==========================================

const translations = {
  fr: {
    lang_changed: "Langue changée en Français 🇫🇷",
    onboarding_first_name_question: "Bienvenue sur *B-Ticket* 🧾\nTes reçus professionnels, directement sur WhatsApp.\n\nPour commencer, quel est ton *prénom* ?\n\n_English? Reply *LANGUAGE*._",
    onboarding_shop_name_question: "Enchanté *{prenom}* !\n\nQuel est le *nom de ta boutique* ?\nIl apparaîtra sur tous tes reçus.",
    welcome: "Salut {name} ! 👋\n\nChoisis une option ci-dessous, ou vends directement en Express.",
    express_prompt: "⚡ *Mode Express*\n\n`Nom du produit, Quantité, Prix total`\n\n_Exemple :_ Sac de riz, 2, 30000",
    default_message: "Je n'ai pas compris.\n\nPour faire un reçu, écris : `Article, Quantité, Prix`\nExemple : `Sac de riz, 2, 30000`\n\nTape *MENU* pour ton catalogue, ou *AIDE* pour toutes les commandes.",
    quota_warning: "*{name}, tu n'as plus de reçus.*\nEnvoie *RECHARGE* pour continuer à vendre.",
    congrats_approved: "Bienvenue {name} ! Ton compte B-Ticket est prêt.\nTu as *{quota} reçus offerts* pour démarrer. On est ensemble.",
    recharge_success: "*Recharge confirmée, {name}.*\n+{quota} reçus ajoutés.\nTu as maintenant *{total} reçus*. Bonne vente !",
    guide_usage: "*Ta première vente en 10 secondes*\n" +
      "Écris : `Produit, Quantité, Prix`\n" +
      "Exemple : `Sac de riz, 2, 30000`\n" +
      "_Ton reçu arrive en quelques secondes._\n\n" +
      "*Pour aller plus loin*\n" +
      "- *MENU* : vendre depuis ton catalogue\n" +
      "- *CATALOGUE* : ajouter tes articles\n" +
      "- *LOGO* : mettre ton logo sur tes reçus\n" +
      "- *RECHARGE* : recharger ton solde\n" +
      "- *PARRAINAGE* : inviter et gagner des reçus\n" +
      "- *LANGUE* : passer en anglais\n" +
      "- *PROFIL* : changer ton prénom ou ta boutique\n" +
      "- *AIDE* : revoir ce message\n\n" +
      "_15 reçus offerts chaque 1er du mois._",

    account_suspended: "Ton compte est suspendu.",
    menu_principal: "Salut *{name}* 👋\nIl te reste *{solde}*.\n\nQue veux-tu faire ?",
    btn_my_catalog: "Mon catalogue",
    btn_my_sales: "Mes ventes",
    btn_help: "Aide",
    aide_solde: "Il te reste *{solde}*.",

    catalog_add_prompt: "*Ajouter tes articles*\nEnvoie-les un par ligne, au format `Nom, Prix`.\n\nExemple :\n`Robe, 5000`\n`Chaussures, 8000`",
    catalog_header: "Catalogue B-Ticket",
    catalog_list_button: "Choisir un produit",
    catalog_body_filled: "Tape plusieurs articles d'un coup (Nom, Quantité, Prix, un par ligne) ou choisis-en un seul dans la liste.",
    catalog_body_empty: "Ton catalogue est vide. Ajoute ton premier article pour vendre en un clic.",
    catalog_add_row_title: "Ajouter un article",
    catalog_add_row_desc: "Nouveau produit ou service",
    catalog_flexible_price: "Prix flexible",
    catalog_more_items: "Plus d'articles",
    catalog_back_to_start: "Retour au début",
    catalog_product_chosen: "*{nom}*\nPrix catalogue : *{prix} FCFA*\n\nQuelle quantité, et à quel prix ?\nExemple : `2, 4500`\nOu juste la quantité pour garder le prix catalogue.",
    catalog_price_error: "Je n'ai pas compris ce montant.\nÉcris par exemple `2, 4500`, ou juste `2`.",
    ambiguous_qty_price: "*{nombre}*, c'est la quantité ou le prix ?",
    btn_its_quantity: "C'est la quantité",
    btn_its_price: "C'est le prix",
    confirm_large_item_header: "Vérifie ta saisie",
    confirm_large_item_question: "C'est bien ça ?",
    confirm_large_retry_generic: "D'accord, retape ta saisie.",
    btn_confirm_large_item: "Oui, c'est bon",
    btn_correct_entry: "Corriger",
    catalog_bulk_success_one: "✅ *1 article ajouté* à ton catalogue.",
    catalog_bulk_success_many: "✅ *{n} articles ajoutés* à ton catalogue.",
    catalog_bulk_skipped: "{n} ligne(s) ignorée(s) : vérifie leur format.",
    catalog_bulk_fail: "Je n'ai reconnu aucun article. Format attendu : Nom, Prix, un par ligne.",
    catalog_select_fail: "Je n'ai reconnu aucun de ces articles. Écris les noms exactement comme dans ton catalogue.\n\nExemple avec tes articles :\n`{exemple}`",
    catalog_select_partial: "Non reconnu : {lignes}.",
    catalog_fallback_example: "Robe",

    cart_title: "Ton panier",
    cart_item_word_one: "article",
    cart_item_word_many: "articles",
    cart_item_line: "{index}. *{nom}* x{qte} : {prix} FCFA\n",
    cart_total_line: "\n*Total : {total} FCFA*",
    btn_add_article: "Ajouter un article",
    btn_confirm_receipt: "Valider le reçu",
    btn_cancel: "Annuler",
    cart_guard: "Tu as une vente en cours. Termine-la ou annule-la avec les boutons.",
    express_format_error: "Je n'ai pas compris ta vente.\nÉcris : `Article, Quantité, Prix`\nExemple : `{exemple}, 2, 10000`\nTape *AIDE* pour voir toutes les commandes.",
    ask_client_name: "*Dernière étape*\nÀ quel nom est ce reçu ?\nÉcris le nom de ton client, ou appuie sur Passer.",
    btn_skip: "Passer",
    sale_summary_title: "Récapitulatif de la vente",
    sale_summary_customer_line: "Client : *{client}*\n\n",
    sale_summary_line: "> {qte} x {nom} : {prix} FCFA\n",
    sale_summary_total_line: "\n*Total : {total} FCFA*\n\n",
    sale_summary_confirm: "On génère le reçu ? Il te reste {solde}.",
    btn_generate_receipt: "Générer le reçu",
    sale_cancelled: "Vente annulée.",
    btn_edit_sale: "Modifier",
    edit_sale_list_header: "Modifier la vente",
    edit_sale_list_body: "Que veux-tu modifier ?",
    btn_choose: "Choisir",
    edit_client_row_title: "Nom du client",
    edit_item_row_title: "Article {n}",
    edit_item_action_body: "*{qte} x {nom}* — {total} FCFA\nQue veux-tu faire ?",
    btn_qty_price: "Qté / prix",
    btn_remove: "Retirer",
    btn_back: "Retour",
    edit_client_name_prompt: "Écris le nouveau nom du client.",
    edit_item_removed_last: "Dernier article retiré : la vente est annulée.",

    receipt_caption: "Reçu pour *{client}* : prêt à être transféré. 🧾\nIl te reste *{solde}*.",
    receipt_low_balance: "\nPense à recharger bientôt : *RECHARGE*.",
    receipt_send_fail: "Je n'ai pas pu envoyer ton reçu. Ton solde n'a pas été débité, réessaie dans un instant.",

    manual_topup_unavailable: "La recharge est momentanément indisponible. Réessaie plus tard",
    manual_topup_unavailable_contact: ", ou écris-nous : {contact}",
    manual_topup_instructions: "*Recharger ton compte*\n\n1. Paie au code marchand Orange Money : *{code}*\n2. Réponds avec : `Nom du payeur, Montant`\nExemple : `Jean Mballa, 5000`\n\nTa demande sera traitée rapidement.",
    manual_topup_format_error: "Je n'ai pas compris. Écris : Nom du compte, Montant\nExemple : `Jean Mballa, 5000`",
    manual_topup_sent: "✅ *Demande transmise.*\nTu recevras une confirmation dès que le paiement est vérifié.",

    pawapay_list_header: "Recharge B-Ticket",
    pawapay_list_body: "Choisis ton pack. Plus il est grand, moins chaque reçu coûte.",
    pawapay_list_button: "Voir les packs",
    pawapay_pack_row_title: "{n} reçus",
    pawapay_pack_row_desc: "{amount} FCFA · {x} FCFA le reçu",
    pawapay_ask_payer: "*{n} reçus : {montant} FCFA*\n\nQuel numéro va payer ?",
    btn_my_whatsapp_number: "Mon numéro WhatsApp",
    btn_other_number: "Un autre numéro",
    pawapay_ask_number: "Écris le numéro qui va payer.\nExemple : `6XX XX XX XX`",
    pawapay_own_number_invalid: "Ton numéro WhatsApp ne peut pas servir au paiement. Écris le numéro qui va payer.\nExemple : `6XX XX XX XX`",
    pawapay_number_invalid_retry: "Ce numéro n'est pas valide. Écris-le comme ceci : `6XX XX XX XX`",
    pawapay_too_many_attempts: "Trop d'essais avec un numéro invalide.",
    pawapay_payment_summary: "*Récapitulatif du paiement*\nMontant : *{montant} FCFA*\nRéseau : *{reseau}*\nNuméro : {numero}\n\nTu vas recevoir une demande de code secret sur ton téléphone.",
    btn_confirm: "Confirmer",
    pawapay_choose_network: "*{n} reçus : {montant} FCFA*\n\nTu paies avec quel réseau ?",
    pawapay_orange_unavailable: "Le paiement automatique par Orange Money arrive bientôt.\n\nEn attendant, tu peux payer avec un numéro MTN Mobile Money (le tien ou celui d'un proche) :\n1. Tape *RECHARGE*\n2. Choisis ton pack\n3. Touche *Un autre numéro* et écris le numéro MTN",
    pawapay_deposit_started: "*Vérifie ton téléphone.*\nConfirme le paiement avec ton code secret. Je te préviens dès que c'est confirmé.",
    pawapay_payment_failed: "Le paiement n'a pas abouti. Aucun montant n'a été débité.\nTape *RECHARGE* pour réessayer.",
    pawapay_expired: "Nous n'avons pas reçu de confirmation de ton paiement.\n\nSi ton compte a été débité, tes reçus seront ajoutés dès que la confirmation arrive. Sinon, tape *RECHARGE* pour réessayer.",
    pawapay_expired_contact: "\nUn doute ? Écris-nous : {contact}",
    pawapay_reconciliation_vendor: "Ton paiement est en cours de vérification.\nInutile de payer une deuxième fois : on te prévient dès qu'il est confirmé.",

    referral_intro: "*Ton parrainage*\n\nVendeurs parrainés : *{n}*\nPour chaque filleul, tu gagnes *+{bonusParrain} reçus* dès son premier reçu, et lui *+{bonusFilleul} reçus*.\n\nTransfère le message ci-dessous à un commerçant :",
    referral_shareable: "J'utilise *B-Ticket* pour faire mes reçus directement sur WhatsApp. C'est simple, essaie : tu démarres avec des reçus offerts. 🧾\n\n{lien}",
    referral_already_registered: "Tu es déjà inscrit sur B-Ticket : ce lien est réservé aux nouveaux commerçants. Envoie *MENU* pour voir tes options.",
    referral_bonus_parrain: "*{boutique}* a rejoint B-Ticket grâce à toi. 🎉\n+{bonus} reçus offerts : tu as maintenant *{total} reçus*.\nOn est ensemble.",
    referral_welcome_bonus: "*Bonus de bienvenue* : +{bonus} reçus offerts grâce à ton parrain. 🎉\nTu as maintenant *{solde}*.",
    admin_nouveau_vendeur: "*Nouveau vendeur*\n{boutique}\n{numero}{parraine}",
    monthly_credit_notification: "Ton crédit gratuit du mois est arrivé, {name}. +{quota} reçus offerts : tu as maintenant *{total} reçus*. Bonne vente !",
    welcome_card_caption: "{boutique} est sur B-Ticket : chaque achat a son reçu. 🧾 Rejoins-nous et démarre avec {quota} reçus offerts : {lien}",
    welcome_card_message_vendeur: "🎉 Bienvenue {name} ! Ta carte B-Ticket est prête.\n\nTransfère-la à ta communauté : tes clients, tes groupes WhatsApp, les autres vendeurs que tu connais. Ton lien est déjà dans sa légende.\n\nChaque vendeur qui s'inscrit avec ton lien te fait gagner {bonusParrain} reçus dès son premier reçu.\n\nBesoin d'aide ? Écris-nous : https://wa.me/237692309828\n\nOn est ensemble.",

    logo_save_error: "Je n'ai pas pu enregistrer ton logo. Réessaie.",
    logo_fetch_error: "Je n'ai pas pu récupérer ton image. Réessaie.",
    logo_awaiting_prompt_error: "Envoie ton logo en photo ou en document, ou écris *PASSER*.",
    logo_skip_confirm: "D'accord, tu pourras ajouter ton logo plus tard avec LOGO.",
    logo_request: "*Ajouter ton logo*\nEnvoie-moi ton logo en photo (idéalement carré).\nPour qu'il reste bien net sur tes reçus, envoie-le plutôt comme *document* : touche le trombone (ou le +) dans WhatsApp, puis *Document*.",
    logo_saved: "✅ *Logo enregistré.* Il apparaîtra sur tes prochains reçus.",

    profil_body: "*Ton profil*\nPrénom : *{prenom}*\nBoutique : *{boutique}*\n\nQue veux-tu modifier ?",
    btn_profil_first_name: "Mon prénom",
    btn_profil_shop_name: "Ma boutique",
    btn_profil_logo: "Mon logo",
    edit_profile_first_name_prompt: "Écris ton nouveau prénom.",
    edit_profile_shop_name_prompt: "Écris le nouveau nom de ta boutique.",
    edit_profile_invalid: "Je n'ai pas compris. Écris juste la nouvelle valeur.",
    edit_profile_shop_name_too_long: "Nom trop long (30 caractères maximum) : il doit tenir sur le reçu, où il apparaît en majuscules.",
    edit_profile_first_name_saved: "✅ *Prénom mis à jour :* {valeur}.",
    edit_profile_shop_name_saved: "✅ *Boutique mise à jour :* {valeur}.\nElle apparaîtra sur tes prochains reçus.",

    sales_history_empty: "Tu n'as pas encore de vente enregistrée. Écris : `Article, Quantité, Prix` pour faire ton premier reçu.",
    sales_history_title: "Tes 5 dernières ventes",
    sales_history_line: "- {jjmm} · {client} : *{total} FCFA*\n"
  },
  en: {
    lang_changed: "Language changed to English 🇬🇧",
    onboarding_first_name_question: "Welcome to *B-Ticket* 🧾\nYour professional receipts, right on WhatsApp.\n\nTo get started, what's your *first name*?",
    onboarding_shop_name_question: "Nice to meet you, *{prenom}*!\n\nWhat's the *name of your shop*?\nIt will appear on all your receipts.",
    welcome: "Welcome {name}! Choose an option below or send a message in Express format (e.g., Product, 2, 5000).",
    express_prompt: "*Express Mode*: Send your items directly using the format:\n`Product name, Quantity, Total price`\n\nExample:\n*Bag of rice, 2, 30000*",
    default_message: "I didn't understand.\n\nTo make a receipt, write: `Item, Quantity, Price`\nExample: `Bag of rice, 2, 30000`\n\nType *MENU* for your catalog, or *HELP* for all commands.",
    quota_warning: "*{name}, you're out of receipts.*\nSend *RECHARGE* to keep selling.",
    congrats_approved: "Welcome {name}! Your B-Ticket account is ready.\nYou have *{quota} free receipts* to get started. We're in this together.",
    recharge_success: "*Top-up confirmed, {name}.*\n+{quota} receipts added.\nYou now have *{total} receipts*. Happy selling!",
    // In translations.fr, next to congrats_approved
    guide_usage: "*Your first sale in 10 seconds*\n" +
      "Type: Product, Quantity, Price\n" +
      "Example: Bag of rice, 2, 30000\n" +
      "Your receipt arrives in seconds.\n\n" +
      "*To go further, type*\n" +
      "MENU: to sell from your catalog\n" +
      "CATALOG: to add your items\n" +
      "LOGO: to put your logo on your receipts\n" +
      "RECHARGE: to top up your balance\n" +
      "REFERRAL: to invite and earn receipts\n" +
      "PROFILE: to change your first name or shop\n" +
      "HELP: to see this message again\n\n" +
      "15 free receipts every 1st of the month.",

    account_suspended: "Your account is suspended.",
    menu_principal: "Hi *{name}* 👋\nYou have *{solde}* left.\n\nWhat would you like to do?",
    btn_my_catalog: "My catalog",
    btn_my_sales: "My sales",
    btn_help: "Help",
    aide_solde: "You have *{solde}* left.",

    catalog_add_prompt: "*Add your items*\nSend them one per line, in the format `Name, Price`.\n\nExample:\n`Dress, 5000`\n`Shoes, 8000`",
    catalog_header: "B-Ticket Catalog",
    catalog_list_button: "Choose a product",
    catalog_body_filled: "Type several items at once (Name, Quantity, Price, one per line) or pick a single one from the list.",
    catalog_body_empty: "Your catalog is empty. Add your first item to sell in one tap.",
    catalog_add_row_title: "Add an item",
    catalog_add_row_desc: "New product or service",
    catalog_flexible_price: "Flexible price",
    catalog_more_items: "More items",
    catalog_back_to_start: "Back to start",
    catalog_product_chosen: "*{nom}*\nCatalog price: *{prix} FCFA*\n\nWhat quantity, and at what price?\nExample: `2, 4500`\nOr just the quantity to keep the catalog price.",
    catalog_price_error: "I didn't understand that amount.\nWrite for example `2, 4500`, or just `2`.",
    ambiguous_qty_price: "*{nombre}*: is that the quantity or the price?",
    btn_its_quantity: "It's the quantity",
    btn_its_price: "It's the price",
    confirm_large_item_header: "Check your entry",
    confirm_large_item_question: "Is that right?",
    confirm_large_retry_generic: "Okay, re-enter your entry.",
    btn_confirm_large_item: "Yes, that's right",
    btn_correct_entry: "Correct it",
    catalog_bulk_success_one: "✅ *1 item added* to your catalog.",
    catalog_bulk_success_many: "✅ *{n} items added* to your catalog.",
    catalog_bulk_skipped: "{n} line(s) skipped: check their format.",
    catalog_bulk_fail: "I didn't recognize any item. Expected format: Name, Price, one per line.",
    catalog_select_fail: "I didn't recognize any of these items. Write the names exactly as in your catalog.\n\nExample with your items:\n`{exemple}`",
    catalog_select_partial: "Not recognized: {lignes}.",
    catalog_fallback_example: "Dress",

    cart_title: "Your cart",
    cart_item_word_one: "item",
    cart_item_word_many: "items",
    cart_item_line: "{index}. *{nom}* x{qte}: {prix} FCFA\n",
    cart_total_line: "\n*Total: {total} FCFA*",
    btn_add_article: "Add an item",
    btn_confirm_receipt: "Confirm receipt",
    btn_cancel: "Cancel",
    cart_guard: "You have a sale in progress. Finish it or cancel it with the buttons.",
    express_format_error: "I didn't understand your sale.\nWrite: `Item, Quantity, Price`\nExample: `{exemple}, 2, 10000`\nType *HELP* to see all commands.",
    ask_client_name: "*Last step*\nWho is this receipt for?\nWrite your customer's name, or tap Skip.",
    btn_skip: "Skip",
    sale_summary_title: "Sale summary",
    sale_summary_customer_line: "Customer: *{client}*\n\n",
    sale_summary_line: "> {qte} x {nom}: {prix} FCFA\n",
    sale_summary_total_line: "\n*Total: {total} FCFA*\n\n",
    sale_summary_confirm: "Generate the receipt? You have {solde} left.",
    btn_generate_receipt: "Generate receipt",
    sale_cancelled: "Sale cancelled.",
    btn_edit_sale: "Edit",
    edit_sale_list_header: "Edit sale",
    edit_sale_list_body: "What would you like to change?",
    btn_choose: "Choose",
    edit_client_row_title: "Customer name",
    edit_item_row_title: "Item {n}",
    edit_item_action_body: "*{qte} x {nom}* — {total} FCFA\nWhat do you want to do?",
    btn_qty_price: "Qty / price",
    btn_remove: "Remove",
    btn_back: "Back",
    edit_client_name_prompt: "Write the customer's new name.",
    edit_item_removed_last: "Last item removed: the sale has been cancelled.",

    receipt_caption: "Receipt for *{client}*: ready to forward. 🧾\nYou have *{solde}* left.",
    receipt_low_balance: "\nRemember to top up soon: *RECHARGE*.",
    receipt_send_fail: "I couldn't send your receipt. Your balance wasn't debited, try again in a moment.",

    manual_topup_unavailable: "Top-ups are temporarily unavailable. Try again later",
    manual_topup_unavailable_contact: ", or write to us: {contact}",
    manual_topup_instructions: "*Top up your account*\n\n1. Pay to the Orange Money merchant code: *{code}*\n2. Reply with: `Payer's name, Amount`\nExample: `Jean Mballa, 5000`\n\nYour request will be processed quickly.",
    manual_topup_format_error: "I didn't understand. Write: Account name, Amount\nExample: `Jean Mballa, 5000`",
    manual_topup_sent: "✅ *Request sent.*\nYou'll get a confirmation as soon as the payment is verified.",

    pawapay_list_header: "B-Ticket Top-up",
    pawapay_list_body: "Choose your pack. The bigger it is, the less each receipt costs.",
    pawapay_list_button: "See packs",
    pawapay_pack_row_title: "{n} receipts",
    pawapay_pack_row_desc: "{amount} FCFA · {x} FCFA per receipt",
    pawapay_ask_payer: "*{n} receipts: {montant} FCFA*\n\nWhich number will pay?",
    btn_my_whatsapp_number: "My WhatsApp number",
    btn_other_number: "Another number",
    pawapay_ask_number: "Write the number that will pay.\nExample: `6XX XX XX XX`",
    pawapay_own_number_invalid: "Your WhatsApp number can't be used for payment. Write the number that will pay.\nExample: `6XX XX XX XX`",
    pawapay_number_invalid_retry: "This number isn't valid. Write it like this: `6XX XX XX XX`",
    pawapay_too_many_attempts: "Too many attempts with an invalid number.",
    pawapay_payment_summary: "*Payment summary*\nAmount: *{montant} FCFA*\nNetwork: *{reseau}*\nNumber: {numero}\n\nYou'll get a prompt on your phone asking for your secret code.",
    btn_confirm: "Confirm",
    pawapay_choose_network: "*{n} receipts: {montant} FCFA*\n\nWhich network are you paying with?",
    pawapay_orange_unavailable: "Automatic payment with Orange Money is coming soon.\n\nIn the meantime, you can pay with an MTN Mobile Money number (yours or a friend's):\n1. Type *RECHARGE*\n2. Choose your pack\n3. Tap *Another number* and write the MTN number",
    pawapay_deposit_started: "*Check your phone.*\nConfirm the payment with your secret code. I'll let you know as soon as it's confirmed.",
    pawapay_payment_failed: "The payment didn't go through. Nothing was debited.\nType *RECHARGE* to try again.",
    pawapay_expired: "We didn't receive a confirmation of your payment.\n\nIf your account was debited, your receipts will be added as soon as the confirmation arrives. If not, type *RECHARGE* to try again.",
    pawapay_expired_contact: "\nAny doubt? Write to us: {contact}",
    pawapay_reconciliation_vendor: "Your payment is being verified.\nNo need to pay a second time: we'll let you know as soon as it's confirmed.",

    referral_intro: "*Your referrals*\n\nVendors you referred: *{n}*\nFor each referral, you earn *+{bonusParrain} receipts* as soon as they issue their first receipt, and they get *+{bonusFilleul} receipts*.\n\nForward the message below to a shop owner:",
    referral_shareable: "I use *B-Ticket* to make my receipts right on WhatsApp. It's simple, try it: you start with free receipts. 🧾\n\n{lien}",
    referral_already_registered: "You're already on B-Ticket: this link is for new merchants only. Send *MENU* to see your options.",
    referral_bonus_parrain: "*{boutique}* joined B-Ticket thanks to you. 🎉\n+{bonus} free receipts: you now have *{total} receipts*.\nWe're in this together.",
    referral_welcome_bonus: "*Welcome bonus*: +{bonus} free receipts thanks to your referrer. 🎉\nYou now have *{solde}*.",
    monthly_credit_notification: "Your free monthly credit has arrived, {name}. +{quota} free receipts: you now have *{total} receipts*. Happy selling!",
    welcome_card_caption: "{boutique} is on B-Ticket: every purchase gets a receipt. 🧾 Join us and start with {quota} free receipts: {lien}",
    welcome_card_message_vendeur: "🎉 Welcome {name}! Your B-Ticket card is ready.\n\nForward it to your community: your customers, your WhatsApp groups, other sellers you know. Your link is already in its caption.\n\nEvery seller who signs up with your link earns you {bonusParrain} receipts as soon as they make their first receipt.\n\nNeed help? Write to us: https://wa.me/237692309828\n\nWe're in this together.",

    logo_save_error: "I couldn't save your logo. Try again.",
    logo_fetch_error: "I couldn't retrieve your image. Try again.",
    logo_awaiting_prompt_error: "Send your logo as a photo, or write *SKIP*.",
    logo_skip_confirm: "Okay, you can add your logo later with LOGO.",
    logo_request: "*Add your logo*\nSend me your logo as a photo (ideally square).\nTo keep it sharp on your receipts, send it as a *document* instead: tap the paperclip (or the +) in WhatsApp, then *Document*.",
    logo_saved: "✅ *Logo saved.* It will appear on your next receipts.",

    profil_body: "*Your profile*\nFirst name: *{prenom}*\nShop: *{boutique}*\n\nWhat would you like to change?",
    btn_profil_first_name: "My first name",
    btn_profil_shop_name: "My shop",
    btn_profil_logo: "My logo",
    edit_profile_first_name_prompt: "Write your new first name.",
    edit_profile_shop_name_prompt: "Write your shop's new name.",
    edit_profile_invalid: "I didn't understand. Just write the new value.",
    edit_profile_shop_name_too_long: "Name too long (30 characters max): it needs to fit on the receipt, where it appears in capital letters.",
    edit_profile_first_name_saved: "✅ *First name updated:* {valeur}.",
    edit_profile_shop_name_saved: "✅ *Shop updated:* {valeur}.\nIt will appear on your next receipts.",

    sales_history_empty: "You don't have any recorded sales yet. Write: `Item, Quantity, Price` to make your first receipt.",
    sales_history_title: "Your last 5 sales",
    sales_history_line: "- {jjmm} · {client}: *{total} FCFA*\n"
  }
};

// Helper de traduction amélioré avec gestion du prénom
function t(user, key) {
  const lang = (user && user.language) ? user.language : 'fr';
  let text = translations[lang]?.[key] || translations['fr']?.[key] || key;
  
  // Extraire le prénom correctement
  const firstName = user?.first_name || user?.full_name?.split(' ')[0] || user?.shop_name || '';
  
  // Remplacer {name} par le prénom
  return text.replace('{name}', firstName).replace(/ {2,}/g, ' ');
}

// Accord du solde de reçus, dans la langue du vendeur : "aucun reçu"/"no receipts" (0),
// "1 reçu"/"1 receipt" (1), "n reçus"/"n receipts" (n > 1) — à utiliser partout où le solde est affiché.
function formaterSolde(n, lang) {
  const qty = Number(n) || 0;
  if (lang === 'en') {
    if (qty <= 0) return 'no receipts';
    if (qty === 1) return '1 receipt';
    return `${qty} receipts`;
  }
  if (qty <= 0) return 'aucun reçu';
  if (qty === 1) return '1 reçu';
  return `${qty} reçus`;
}

// Parsing tolérant d'un nombre saisi par l'utilisateur (retire espaces, points, virgules, lettres)
function parseNombre(str) {
  if (!str) return NaN;
  const nettoye = str.replace(/[^\d]/g, '');
  return nettoye ? parseInt(nettoye, 10) : NaN;
}

// Étapes de conversation faisant partie d'une vente en cours (construction ou modification du panier) :
// PROFIL y est refusé (message cart_guard déjà existant) pour ne jamais faire perdre une vente en cours.
const ETAPES_VENTE_EN_COURS = [
  'CART_ACTIVE', 'CATALOG_BULK_SELECT', 'NEGOTIATE_PRICE', 'NEGOTIATE_PRICE_AMBIGUOUS',
  'CONFIRM_LARGE_ITEM', 'ASK_CLIENT_NAME', 'CONFIRM_SALE',
  'EDIT_SALE_MENU', 'EDIT_SALE_ITEM_ACTION', 'EDIT_SALE_CLIENT_NAME'
];

// Mots-clés reconnus comme commandes ailleurs dans le bot : une valeur de profil (prénom/boutique) qui se
// résume à l'un d'eux est refusée, pour ne pas coincer le routage des commandes derrière un prénom "Menu" etc.
const MOTS_COMMANDE_RESERVES = [
  'menu', 'aide', 'help', 'langue', 'language', 'lang', '/lang', 'vente',
  'catalogue', 'catalog', 'recharge', 'logo', 'passer', 'skip', 'profil', 'profile'
];

// Validation commune prénom/boutique : 1 à 30 caractères après suppression des espaces en début/fin,
// ni vide ni un simple mot de commande. tropLong distingue le cas ">30 caractères" (message dédié pour
// la boutique, qui apparaît en majuscules sur le reçu) du reste (vide ou mot réservé).
function validerNouveauProfil(texteBrut) {
  const valeur = (texteBrut || '').trim();
  if (!valeur || MOTS_COMMANDE_RESERVES.includes(valeur.toLowerCase())) {
    return { valide: false, tropLong: false };
  }
  if (valeur.length > 30) {
    return { valide: false, tropLong: true };
  }
  return { valide: true, valeur };
}

// ==========================================
// MIDDLEWARE DE SÉCURITÉ WEBHOOK (HMAC-SHA256)
// ==========================================
function verifierSignatureMeta(req, res, next) {
  if (!APP_SECRET) {
    return next();
  }

  const signature = req.headers['x-hub-signature-256'];
  if (!signature) {
    console.warn("⚠️ Requête Webhook rejetée : Signature manquante.");
    return res.status(401).send("Signature manquante");
  }

  const elements = signature.split('=');
  const signatureHash = elements[1];

  const expectedHash = crypto
    .createHmac('sha256', APP_SECRET)
    .update(req.rawBody)
    .digest('hex');

  if (signatureHash !== expectedHash) {
    console.warn("❌ Requête Webhook rejetée : Signature invalide.");
    return res.status(403).send("Signature invalide");
  }

  next();
}

// ==========================================
// FONCTIONS HELPERS / WHATSAPP API
// ==========================================

// 1. Envoyer un message texte simple
async function envoyerTexte(to, text, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: to,
        type: 'text',
        text: { body: text }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
    return true;
  } catch (err) {
    console.error("Erreur envoyerTexte:", err.response ? err.response.data : err.message);
    return false;
  }
}

// Message libre à bouton unique (ex: alerte admin avec un bouton d'action) — même forme que les boutons
// interactifs existants, réutilisée par envoyerNotificationFiable pour son chemin "message libre".
async function envoyerBoutonUnique(to, text, boutonId, boutonTitre, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text },
          action: { buttons: [{ type: 'reply', reply: { id: boutonId, title: boutonTitre } }] }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return true;
  } catch (err) {
    console.error("Erreur envoyerBoutonUnique:", err.response ? err.response.data : err.message);
    return false;
  }
}

// Image déjà téléversée (id média Meta) avec légende, en message libre — utilisé par
// envoyerNotificationFiable quand options.imageMediaId est fourni (carte de bienvenue). Ne réutilise pas
// l'appel équivalent déjà inline dans genererEtEnvoyerRecu pour le reçu : signalé en fin de réponse comme
// petite duplication plutôt que refactoré sans qu'on le demande (voir CLAUDE.md, règle 1).
async function envoyerImageAvecLegende(to, mediaId, caption, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'image', image: { id: mediaId, caption } },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` } }
    );
    return true;
  } catch (err) {
    console.error("Erreur envoyerImageAvecLegende:", err.response ? err.response.data : err.message);
    return false;
  }
}

// Envoie un modèle Meta approuvé (obligatoire hors de la fenêtre de session de 24h). parametres est un
// tableau de valeurs pour {{1}}, {{2}}, {{3}}... dans l'ordre ; boutonPayload, si fourni, remplit le
// quick reply du modèle (sous-entend que le modèle a été créé avec un bouton quick reply en position 0) ;
// headerImageId, si fourni, remplit l'en-tête image du modèle (id média Meta déjà téléversé).
async function envoyerModeleMeta(to, phoneId, nomModele, lang, parametres, boutonPayload, headerImageId) {
  try {
    const components = [];
    if (headerImageId) {
      components.push({ type: 'header', parameters: [{ type: 'image', image: { id: headerImageId } }] });
    }
    components.push({ type: 'body', parameters: (parametres || []).map(p => ({ type: 'text', text: String(p) })) });
    if (boutonPayload) {
      components.push({
        type: 'button',
        sub_type: 'quick_reply',
        index: '0',
        parameters: [{ type: 'payload', payload: boutonPayload }]
      });
    }
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: nomModele,
          language: { code: lang === 'en' ? 'en' : 'fr' },
          components
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return true;
  } catch (err) {
    console.error("Erreur envoyerModeleMeta:", nomModele, err.response ? err.response.data : err.message);
    return false;
  }
}

// Point d'entrée unique pour toute notification envoyée hors d'une réponse directe à un webhook entrant
// (alerte admin, bonus de parrainage, confirmation de recharge tardive, crédit mensuel) : message libre
// si le destinataire a écrit au bot il y a moins de 23h (ou si TEMPLATES_ENABLED est désactivé, toujours
// en message libre — comportement actuel), modèle Meta approuvé sinon. Renvoie true/false et journalise
// l'échec ; ne bloque jamais un crédit déjà appliqué en base par l'appelant, qui doit être fait AVANT cet appel.
//
// destinataireUser : l'utilisateur destinataire (objet users, pour que t() substitue {name} correctement),
// ou un objet minimal { language: 'fr' } quand le destinataire n'a pas de ligne users (l'admin).
//
// options :
//   cleTexte          — clé translations pour le texte du message libre
//   remplacements     — tableau de paires [placeholder, valeur] appliquées après t()
//   nomModele         — nom du modèle Meta (une des constantes TEMPLATE_*)
//   parametresModele  — tableau de valeurs pour {{1}}, {{2}}, {{3}}... du modèle
//   boutonPayload     — id du bouton (quick reply en modèle, bouton classique en libre), optionnel
//   boutonLibreTitre  — libellé du bouton côté message libre, optionnel (ignoré si boutonPayload absent)
//   imageMediaId      — id média Meta déjà téléversé (uploaderMediaWhatsApp) : image+légende en message
//                        libre, en-tête image du modèle sinon. Optionnel (carte de bienvenue).
//   forcerLibre       — ignore la vérification de la fenêtre de 24h et envoie toujours en message libre.
//                        Réservé aux appels où l'appelant sait avec certitude que le destinataire vient
//                        d'écrire (ex. juste après son inscription) — jamais pour un envoi différé/en masse.
async function envoyerNotificationFiable(phoneDestinataire, destinataireUser, options, phoneId) {
  const lang = (destinataireUser && destinataireUser.language === 'en') ? 'en' : 'fr';
  const { cleTexte, remplacements, nomModele, parametresModele, boutonPayload, boutonLibreTitre, imageMediaId, forcerLibre } = options;

  let texte = t(destinataireUser, cleTexte);
  (remplacements || []).forEach(([cle, valeur]) => { texte = texte.replace(cle, valeur); });

  const envoyerEnLibre = () => {
    if (imageMediaId) {
      return envoyerImageAvecLegende(phoneDestinataire, imageMediaId, texte, phoneId);
    }
    return (boutonPayload && boutonLibreTitre)
      ? envoyerBoutonUnique(phoneDestinataire, texte, boutonPayload, boutonLibreTitre, phoneId)
      : envoyerTexte(phoneDestinataire, texte, phoneId);
  };

  let dansLaFenetre = true;
  if (TEMPLATES_ENABLED && !forcerLibre) {
    const { data: destinataire } = await supabase.from('users').select('last_inbound_at').eq('phone_number', phoneDestinataire).single();
    dansLaFenetre = !!(destinataire && destinataire.last_inbound_at &&
      (Date.now() - new Date(destinataire.last_inbound_at).getTime()) < 23 * 60 * 60 * 1000);
  }

  const succes = dansLaFenetre
    ? await envoyerEnLibre()
    : await envoyerModeleMeta(phoneDestinataire, phoneId, nomModele, lang, parametresModele, boutonPayload, imageMediaId);

  if (!succes) {
    console.error(`[notification] échec (${dansLaFenetre ? 'message libre' : 'modèle ' + nomModele}) vers ${masquerNumeroPawaPay(phoneDestinataire)} — ${cleTexte}`);
  }
  return succes;
}

//MENU PRINCIPAL
async function envoyerMenuPrincipal(phone, user, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: t(user, 'menu_principal').replace('{solde}', formaterSolde(user.receipt_quota, user.language)) },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'btn_menu_catalog', title: t(user, 'btn_my_catalog') } },
              { type: 'reply', reply: { id: 'btn_menu_sales', title: t(user, 'btn_my_sales') } },
              { type: 'reply', reply: { id: 'btn_menu_help', title: t(user, 'btn_help') } }
            ]
          }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerMenuPrincipal:", err.response ? err.response.data : err.message);
  }
}

// PROFIL : affiche prénom/boutique actuels avec 3 boutons (prénom, boutique, logo)
async function envoyerProfilVendeur(phone, user, phoneId) {
  const body = t(user, 'profil_body')
    .replace('{prenom}', user.first_name || '')
    .replace('{boutique}', user.shop_name || '');
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: body },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'profil_first_name', title: t(user, 'btn_profil_first_name') } },
              { type: 'reply', reply: { id: 'profil_shop_name', title: t(user, 'btn_profil_shop_name') } },
              { type: 'reply', reply: { id: 'profil_logo', title: t(user, 'btn_profil_logo') } }
            ]
          }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerProfilVendeur:", err.response ? err.response.data : err.message);
  }
}

// HISTORIQUE DE VENTE
async function envoyerHistoriqueVentes(phone, user, phoneId) {
  const { data: sales, error } = await supabase
    .from('sales')
    .select('*')
    .eq('user_id', user.phone_number)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !sales || sales.length === 0) {
    return await envoyerTexte(phone, t(user, 'sales_history_empty'), phoneId);
  }

  let msg = `*${t(user, 'sales_history_title')}*\n\n`;
  sales.forEach(s => {
    const date = new Date(s.created_at);
    const jjmm = `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
    msg += t(user, 'sales_history_line')
      .replace('{jjmm}', jjmm)
      .replace('{client}', s.client_name)
      .replace('{total}', s.total_amount.toLocaleString('fr-FR'));
  });
  return await envoyerTexte(phone, msg, phoneId);
}

//AIDE : guide_usage (dans la langue du vendeur) suivi du solde — remplace l'ancien texte d'aide séparé.
async function envoyerAide(phone, user, phoneId) {
  await envoyerTexte(phone, t(user, 'guide_usage'), phoneId);
  return await envoyerTexte(phone, t(user, 'aide_solde').replace('{solde}', formaterSolde(user.receipt_quota, user.language)), phoneId);
}

// 2. Envoyer les boutons de validation du panier
async function envoyerBoutonsCart(phone, user, items, phoneId) {
  const itemWord = t(user, items.length === 1 ? 'cart_item_word_one' : 'cart_item_word_many');
  let recap = `*${t(user, 'cart_title')}* (${items.length} ${itemWord})\n\n`;
  let total = 0;
  items.forEach((item, index) => {
    recap += t(user, 'cart_item_line')
      .replace('{index}', index + 1)
      .replace('{nom}', item.name)
      .replace('{qte}', item.qty)
      .replace('{prix}', item.total_price.toLocaleString('fr-FR'));
    total += item.total_price;
  });
  recap += t(user, 'cart_total_line').replace('{total}', total.toLocaleString('fr-FR'));

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: recap },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'btn_add_more', title: t(user, 'btn_add_article') } },
              { type: 'reply', reply: { id: 'btn_finish_cart', title: t(user, 'btn_confirm_receipt') } },
              { type: 'reply', reply: { id: 'btn_cancel_sale', title: t(user, 'btn_cancel') } }
            ]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error("Erreur envoyerBoutonsCart:", err.response ? err.response.data : err.message);
  }
}

// Demande "quantité ou prix ?" quand le vendeur a tapé un seul nombre ≥ 1000 après avoir choisi un article du catalogue
async function envoyerAmbiguiteQuantitePrix(phone, user, nombre, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: t(user, 'ambiguous_qty_price').replace('{nombre}', nombre.toLocaleString('fr-FR')) },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'ambig_qty', title: t(user, 'btn_its_quantity') } },
              { type: 'reply', reply: { id: 'ambig_price', title: t(user, 'btn_its_price') } }
            ]
          }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerAmbiguiteQuantitePrix:", err.response ? err.response.data : err.message);
  }
}

// Message "quelle quantité, et à quel prix ?" pour un article du catalogue (choix initial ou correction)
async function envoyerDemandeQuantitePrix(phone, user, prod, phoneId) {
  return await envoyerTexte(
    phone,
    t(user, 'catalog_product_chosen')
      .replace('{nom}', prod.name)
      .replace('{prix}', prod.price.toLocaleString('fr-FR')),
    phoneId
  );
}

// Contrôle commun à tous les chemins d'ajout d'articles (catalogue, Mode Express, sélection groupée) : une
// ligne est jugée anormale si son total dépasse 10 000 000 FCFA ou si sa quantité atteint 999.
function depasseSeuilControle(qty, finalPrice) {
  return finalPrice > 10000000 || qty >= 999;
}

// Demande confirmation ("Vérifie ta saisie") pour une ou plusieurs lignes dépassant le seuil de contrôle —
// réutilisée par tous les chemins d'ajout, qu'il s'agisse d'un seul article ou d'un lot.
async function envoyerConfirmationGrandeSaisie(phone, user, items, phoneId) {
  let body = `*${t(user, 'confirm_large_item_header')}*\n`;
  items.forEach((item, i) => {
    body += t(user, 'cart_item_line')
      .replace('{index}', i + 1)
      .replace('{nom}', item.name)
      .replace('{qte}', item.qty)
      .replace('{prix}', item.total_price.toLocaleString('fr-FR'));
  });
  body += t(user, 'confirm_large_item_question');

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: body },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'confirm_large_item_yes', title: t(user, 'btn_confirm_large_item') } },
              { type: 'reply', reply: { id: 'confirm_large_item_edit', title: t(user, 'btn_correct_entry') } }
            ]
          }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerConfirmationGrandeSaisie:", err.response ? err.response.data : err.message);
  }
}

// Finalise l'ajout d'un article : déclenche le contrôle de cohérence (grande ligne) si besoin, sinon ajoute direct au panier
async function finaliserAjoutArticle(phone, user, conv, prod, qty, finalPrice, phoneId) {
  if (!finalPrice || finalPrice <= 0) {
    return await envoyerTexte(phone, t(user, 'catalog_price_error'), phoneId);
  }

  if (depasseSeuilControle(qty, finalPrice)) {
    const item = { name: prod.name, qty, total_price: finalPrice, product_id: prod.id };
    await supabase.from('conversations').update({
      step: 'CONFIRM_LARGE_ITEM',
      data: { ...conv.data, pending_origin: 'single', pending_items: [item] }
    }).eq('phone_number', phone);
    return await envoyerConfirmationGrandeSaisie(phone, user, [item], phoneId);
  }

  return await resoudreArticle(phone, user, conv, { name: prod.name, qty, total_price: finalPrice, product_id: prod.id }, phoneId);
}

// Ajoute effectivement un article au panier (vérifie le quota, met à jour la conversation, renvoie les boutons du panier)
async function ajouterArticleAuPanier(phone, user, conv, item, phoneId) {
  const panierExistant = conv.data.items && conv.data.items.length > 0;
  if (!panierExistant && (!user.receipt_quota || user.receipt_quota <= 0)) {
    return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
  }

  const items = [...(conv.data.items || []), item];
  await supabase.from('conversations').update({ step: 'CART_ACTIVE', data: { items } }).eq('phone_number', phone);
  return await envoyerBoutonsCart(phone, user, items, phoneId);
}

// Dirige un article résolu (quantité/prix validés) vers sa destination : panier normal (comportement
// historique), remplacement d'un article existant depuis "Modifier la vente", ou ajout depuis cette même
// liste — dans ces deux derniers cas, retour au récapitulatif et jamais de débit de crédit (conv.data.cible,
// posé par ouvrirEditionVente / envoyerActionsArticleEdition / ouvrirCatalogueVendeur).
async function resoudreArticle(phone, user, conv, item, phoneId) {
  const cible = conv.data.cible;

  if (cible && cible.mode === 'replace') {
    const items = (conv.data.items || []).slice();
    items[cible.index] = item;
    return await afficherRecuEbauche(phone, user, items, conv.data.client_name, phoneId);
  }

  if (cible && cible.mode === 'append_to_summary') {
    const items = [...(conv.data.items || []), item];
    return await afficherRecuEbauche(phone, user, items, conv.data.client_name, phoneId);
  }

  return await ajouterArticleAuPanier(phone, user, conv, item, phoneId);
}

// Traite la saisie "quantité, prix" (ou quantité seule) pour un article du catalogue, en détectant l'ambiguïté
// d'un nombre seul ≥ 1000 (quantité ou prix ?) avant de finaliser l'ajout au panier.
async function traiterSaisieQuantitePrix(phone, user, conv, prod, text, phoneId) {
  let qty, finalPrice;

  if (text.includes(',')) {
    const parts = text.split(',');
    qty = parseNombre(parts[0]) || 1;
    finalPrice = parseNombre(parts[1]);
  } else {
    const nombre = parseNombre(text);
    if (nombre >= 1000) {
      await supabase.from('conversations').update({
        step: 'NEGOTIATE_PRICE_AMBIGUOUS',
        data: { ...conv.data, ambiguous_number: nombre }
      }).eq('phone_number', phone);
      return await envoyerAmbiguiteQuantitePrix(phone, user, nombre, phoneId);
    }
    qty = nombre || 1;
    finalPrice = prod.price * qty;
  }

  return await finaliserAjoutArticle(phone, user, conv, prod, qty, finalPrice, phoneId);
}

// 3. Ouvrir le catalogue interactif du vendeur
async function ouvrirCatalogueVendeur(phone, user, conv, phoneId, page = 0) {
  const CATALOG_PAGE_SIZE = 8;
  // Tri explicite et stable, fait côté code plutôt qu'en base : alphabétique insensible à la casse
  // (comparaison sur les noms passés en minuscules, indépendante de la collation de la base), avec
  // l'id en départage pour un ordre déterministe même entre deux articles de même nom.
  const { data: tousLesProduits } = await supabase.from('products').select('*').eq('user_phone', phone);
  const produitsTries = (tousLesProduits || []).slice().sort((a, b) => {
    const nomA = (a.name || '').toLowerCase();
    const nomB = (b.name || '').toLowerCase();
    if (nomA < nomB) return -1;
    if (nomA > nomB) return 1;
    return Number(a.id) - Number(b.id);
  });
  const totalProducts = produitsTries.length;
  const products = produitsTries.slice(page * CATALOG_PAGE_SIZE, page * CATALOG_PAGE_SIZE + CATALOG_PAGE_SIZE);

  const rows = [{ id: 'catalog_add', title: t(user, 'catalog_add_row_title'), description: t(user, 'catalog_add_row_desc') }];
  (products || []).forEach(p => rows.push({
    id: `prod_${p.id}`,
    title: p.name.substring(0, 24),
    description: p.price ? `${p.price.toLocaleString('fr-FR')} FCFA` : t(user, 'catalog_flexible_price')
  }));

  const hasMore = (totalProducts || 0) > (page + 1) * CATALOG_PAGE_SIZE;
  if (hasMore) {
    rows.push({ id: `catalog_page_${page + 1}`, title: t(user, 'catalog_more_items') });
  } else if (page > 0) {
    rows.push({ id: 'catalog_page_0', title: t(user, 'catalog_back_to_start') });
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'list',
          header: { type: 'text', text: t(user, 'catalog_header') },
          body: { text: products && products.length > 0 ? t(user, 'catalog_body_filled') : t(user, 'catalog_body_empty') },
          footer: { text: 'B-Ticket' },
          action: {
            button: t(user, 'catalog_list_button'),
            sections: [{ title: 'Produits disponibles', rows: rows }]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error("Erreur ouvrirCatalogueVendeur:", err.response ? err.response.data : err.message);
  }

  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'CATALOG_BULK_SELECT',
    data: {
      items: (conv && conv.data && conv.data.items) ? conv.data.items : [],
      cible: conv && conv.data && conv.data.cible,
      client_name: conv && conv.data && conv.data.client_name
    }
  });
}

async function previsualiserCreditsMensuels() {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const { data: users } = await supabase
    .from('users')
    .select('phone_number')
    .eq('is_approved', true)
    .or(`last_free_credit_month.is.null,last_free_credit_month.neq.${currentMonth}`);
  return { currentMonth, count: users ? users.length : 0, phones: users ? users.map(u => u.phone_number) : [] };
}

async function executerCreditsMensuels(currentMonth, phones, phoneId) {
  for (const phone of phones) {
    const { data: u } = await supabase.from('users').select('*').eq('phone_number', phone).single();
    const newQuota = (u?.receipt_quota || 0) + 15;
    await supabase.from('users').update({ receipt_quota: newQuota, last_free_credit_month: currentMonth }).eq('phone_number', phone);
    if (u) {
      await envoyerNotificationFiable(phone, u, {
        cleTexte: 'monthly_credit_notification',
        remplacements: [['{quota}', 15], ['{total}', newQuota]],
        nomModele: TEMPLATE_CREDIT_MENSUEL,
        parametresModele: [u.first_name || u.shop_name || '', 15, formaterSolde(newQuota, u.language === 'en' ? 'en' : 'fr')]
      }, phoneId);
    }
  }
}

// Aperçu de la commande CARTE (carte de bienvenue, Lot I) — vendeurs non bloqués qui ne l'ont pas encore
// reçue. Pagine comme les autres lectures admin (voir lireToutesLesLignes) pour ne jamais s'arrêter
// silencieusement à 1000 lignes.
async function previsualiserCarteBienvenue() {
  const users = await lireToutesLesLignes((from, to) =>
    supabase.from('users').select('phone_number').eq('is_approved', true).is('welcome_card_sent_at', null).range(from, to)
  );
  return { count: users.length, phones: users.map(u => u.phone_number) };
}

// Envoie la carte de bienvenue en masse (commande CARTE). Une par une, jamais en parallèle (mémoire
// limitée de Render — précision #4), avec une courte pause entre deux envois ; exclut les comptes
// bloqués ou déjà envoyés en relisant chaque vendeur juste avant son envoi (évite d'agir sur un état
// devenu obsolète si l'aperçu date d'un moment plus tôt).
async function executerEnvoiCartesBienvenue(phones, phoneId) {
  let envoyees = 0;
  for (const phone of phones) {
    const { data: u } = await supabase.from('users').select('*').eq('phone_number', phone).single();
    if (!u || !u.is_approved || u.welcome_card_sent_at) continue;
    const ok = await envoyerCarteBienvenue(phone, u, phoneId);
    if (ok) envoyees += 1;
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  return envoyees;
}

// Lit toutes les lignes d'une requête Supabase par tranches de 1000 (l'API s'arrête silencieusement à 1000
// lignes au-delà, sans erreur) — construireRequete(from, to) reçoit les deux bornes et doit y ajouter .range().
async function lireToutesLesLignes(construireRequete) {
  const TAILLE_PAGE = 1000;
  let toutes = [];
  let offset = 0;
  while (true) {
    const { data, error } = await construireRequete(offset, offset + TAILLE_PAGE - 1);
    if (error) {
      console.error("Erreur lireToutesLesLignes:", error);
      break;
    }
    toutes = toutes.concat(data || []);
    if (!data || data.length < TAILLE_PAGE) break;
    offset += TAILLE_PAGE;
  }
  return toutes;
}

// Statistiques de parrainage (PARRAINAGES, et la ligne "Parrainage" de RAPPORT). Rien de nouveau en base :
// tout vient de users.referred_by, users.referral_rewarded et users.created_at.
//
// Règle de comptage (ne pas casser sans y repenser) : un filleul bloqué après avoir été récompensé sort de
// "filleuls inscrits"/"en attente" (comptes bloqués exclus des totaux, comme pour vendeursAZero dans RAPPORT),
// mais reste compté dans "reçus offerts" — le bonus a déjà été versé au moment de la récompense et reste dû
// même si le compte est bloqué ensuite. "reçus offerts" porte donc sur TOUS les filleuls récompensés, bloqués
// ou non, tandis que "filleuls inscrits"/"en attente" ne portent que sur les filleuls non bloqués.
async function calculerStatsParrainage() {
  const tousLesUsers = await lireToutesLesLignes((from, to) =>
    supabase
      .from('users')
      .select('phone_number, shop_name, referred_by, referral_rewarded, is_approved, created_at')
      .order('phone_number', { ascending: true })
      .range(from, to)
  );

  const usersByPhone = new Map(tousLesUsers.map(u => [u.phone_number, u]));
  const tousLesFilleuls = tousLesUsers.filter(u => u.referred_by);
  const filleulsActifs = tousLesFilleuls.filter(u => u.is_approved);

  const filleulsInscrits = filleulsActifs.length;
  const recompensesActifs = filleulsActifs.filter(u => u.referral_rewarded).length;
  const enAttente = filleulsInscrits - recompensesActifs;
  const recompensesTotal = tousLesFilleuls.filter(u => u.referral_rewarded).length;
  const recusOfferts = recompensesTotal * (REFERRAL_BONUS_PARRAIN + REFERRAL_BONUS_FILLEUL);

  // Boutique du parrain à afficher : jamais "undefined" — numéro masqué si le parrain n'existe plus
  // (referred_by orphelin) ou s'il est bloqué.
  function nomParrain(referredBy) {
    const parrain = usersByPhone.get(referredBy);
    if (parrain && parrain.is_approved && parrain.shop_name) return parrain.shop_name;
    return masquerNumeroPawaPay(referredBy);
  }

  const parParrain = {};
  filleulsActifs.forEach(f => {
    if (!parParrain[f.referred_by]) parParrain[f.referred_by] = { phone: f.referred_by, total: 0, recompenses: 0 };
    parParrain[f.referred_by].total += 1;
    if (f.referral_rewarded) parParrain[f.referred_by].recompenses += 1;
  });
  const top5Parrains = Object.values(parParrain)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map(p => ({ nom: nomParrain(p.phone), numero: masquerNumeroPawaPay(p.phone), total: p.total, recompenses: p.recompenses }));

  const derniersFilleuls = filleulsActifs
    .slice()
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 8)
    .map(f => ({
      date: new Date(f.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
      boutiqueParrain: nomParrain(f.referred_by),
      statut: f.referral_rewarded ? 'récompensé' : 'en attente'
    }));

  // Cohorte hebdomadaire (utilisée par la ligne "Parrainage" de RAPPORT) : mêmes règles que ci-dessus,
  // bornées aux 7 derniers jours.
  const depuis7j = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const filleulsSemaineActifs = filleulsActifs.filter(f => new Date(f.created_at) >= depuis7j);
  const filleulsSemaineTous = tousLesFilleuls.filter(f => new Date(f.created_at) >= depuis7j);
  const nouveauxFilleulsSemaine = filleulsSemaineActifs.length;
  const recompensesSemaineActifs = filleulsSemaineActifs.filter(f => f.referral_rewarded).length;
  const recompensesSemaineTotal = filleulsSemaineTous.filter(f => f.referral_rewarded).length;
  const recusOffertsSemaine = recompensesSemaineTotal * (REFERRAL_BONUS_PARRAIN + REFERRAL_BONUS_FILLEUL);

  // Signal d'alerte : parrain ayant plus de 5 filleuls inscrits sur les 7 derniers jours.
  const comptesRecents = {};
  filleulsSemaineActifs.forEach(f => {
    comptesRecents[f.referred_by] = (comptesRecents[f.referred_by] || 0) + 1;
  });
  const aSurveiller = Object.entries(comptesRecents)
    .filter(([, n]) => n > 5)
    .map(([phone]) => ({ nom: nomParrain(phone), numero: masquerNumeroPawaPay(phone) }));

  return {
    filleulsInscrits, recompensesActifs, enAttente, recusOfferts,
    top5Parrains, derniersFilleuls, aSurveiller,
    nouveauxFilleulsSemaine, recompensesSemaineActifs, recusOffertsSemaine
  };
}

// Taux d'activation global (pas limité aux 7 derniers jours, contrairement au reste de RAPPORT) : parmi les
// vendeurs non bloqués, combien ont émis au moins un reçu depuis toujours. Lecture paginée (comme pour
// calculerStatsParrainage) pour rester exacte même au-delà de 1000 lignes.
async function calculerTauxActivation() {
  const usersActifs = await lireToutesLesLignes((from, to) =>
    supabase.from('users').select('phone_number').eq('is_approved', true).order('phone_number', { ascending: true }).range(from, to)
  );
  const totalInscrits = usersActifs.length;

  const toutesLesVentes = await lireToutesLesLignes((from, to) =>
    supabase.from('sales').select('user_id').order('id', { ascending: true }).range(from, to)
  );
  const vendeursAvecVente = new Set(toutesLesVentes.map(v => v.user_id));

  let vendeursActivesCount = 0;
  usersActifs.forEach(u => { if (vendeursAvecVente.has(u.phone_number)) vendeursActivesCount++; });

  const pourcentage = totalInscrits > 0 ? Math.round((vendeursActivesCount / totalInscrits) * 100) : 0;
  return { vendeursActivesCount, totalInscrits, pourcentage };
}

// Attribution publicitaire (Click-to-WhatsApp), sur la même fenêtre de 7 jours que le reste de RAPPORT :
// parmi les vendeurs non bloqués inscrits cette semaine via une pub (users.ad_source_id renseigné), combien
// ont déjà émis au moins un reçu.
async function calculerStatsPub(depuis) {
  const inscritsSemaine = await lireToutesLesLignes((from, to) =>
    supabase.from('users').select('phone_number, ad_source_id').eq('is_approved', true).gte('created_at', depuis)
      .order('phone_number', { ascending: true }).range(from, to)
  );
  const inscritsPub = inscritsSemaine.filter(u => u.ad_source_id);

  if (inscritsPub.length === 0) {
    return { inscritsPub: 0, activesPub: 0 };
  }

  const toutesLesVentes = await lireToutesLesLignes((from, to) =>
    supabase.from('sales').select('user_id').order('id', { ascending: true }).range(from, to)
  );
  const vendeursAvecVente = new Set(toutesLesVentes.map(v => v.user_id));
  const activesPub = inscritsPub.filter(u => vendeursAvecVente.has(u.phone_number)).length;

  return { inscritsPub: inscritsPub.length, activesPub };
}

// Construit le message PARRAINAGES ; limiteDerniersFilleuls permet de raccourcir la liste des derniers
// filleuls (seule section tronquée si le message dépasse 1024 caractères, voir l'appel dans PARRAINAGES).
function construireMessageParrainages(stats, limiteDerniersFilleuls) {
  let msg =
    `*PARRAINAGE*\n\n` +
    `Filleuls inscrits : ${stats.filleulsInscrits}\n` +
    `Récompensés : ${stats.recompensesActifs}\n` +
    `En attente du 1er reçu : ${stats.enAttente}\n` +
    `Reçus offerts : ${stats.recusOfferts}\n`;

  if (stats.aSurveiller.length > 0) {
    msg += `\n*À surveiller* (plus de 5 filleuls en 7 jours)\n`;
    msg += stats.aSurveiller
      .map(p => `- ${p.nom} (${p.numero})`)
      .join('\n');
    msg += `\n`;
  }

  if (stats.top5Parrains.length > 0) {
    msg += `\n*Top 5 parrains*\n`;
    msg += stats.top5Parrains
      .map(p => `- ${p.nom} (${p.numero}) : ${p.total} filleul(s), dont ${p.recompenses} récompensé(s)`)
      .join('\n');
    msg += `\n`;
  }

  const derniers = stats.derniersFilleuls.slice(0, limiteDerniersFilleuls);
  if (derniers.length > 0) {
    msg += `\n*Derniers filleuls*\n`;
    msg += derniers
      .map(f => `- ${f.date} · ${f.boutiqueParrain} · ${f.statut}`)
      .join('\n');
  }

  return msg;
}

// 4. Demander le nom du client
async function envoyerDemandeClient(phone, user, conv, phoneId) {
  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: t(user, 'ask_client_name') },
          action: { buttons: [{ type: 'reply', reply: { id: 'btn_client_default', title: t(user, 'btn_skip') } }] }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerDemandeClient:", err.response ? err.response.data : err.message);
  }
}
// 5. Afficher le récapitulatif avant impression finale
async function afficherRecuEbauche(phone, user, items, clientName, phoneId) {
  let recap = `*${t(user, 'sale_summary_title')}*\n`;
  recap += t(user, 'sale_summary_customer_line').replace('{client}', clientName);

  let total = 0;
  items.forEach((item) => {
    recap += t(user, 'sale_summary_line')
      .replace('{qte}', item.qty)
      .replace('{nom}', item.name)
      .replace('{prix}', item.total_price.toLocaleString('fr-FR'));
    total += item.total_price;
  });

  recap += t(user, 'sale_summary_total_line').replace('{total}', total.toLocaleString('fr-FR'));
  recap += t(user, 'sale_summary_confirm').replace('{solde}', formaterSolde(user.receipt_quota, user.language));

  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'CONFIRM_SALE',
    data: { items: items, client_name: clientName }
  });

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: recap },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'btn_validate_recu', title: t(user, 'btn_generate_receipt') } },
              { type: 'reply', reply: { id: 'btn_edit_sale', title: t(user, 'btn_edit_sale') } },
              { type: 'reply', reply: { id: 'btn_cancel_sale', title: t(user, 'btn_cancel') } }
            ]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error("Erreur afficherRecuEbauche:", err.response ? err.response.data : err.message);
  }
}

// Liste "Modifier la vente" : une ligne Client, une ligne par article (identifiée par son numéro, pas par
// son nom, pour rester correcte même entre deux articles homonymes), une ligne "Ajouter un article".
// Pagine à 7 articles par page au-delà de 8 (laisse une ligne pour "Plus d'articles" sous la limite de 10
// lignes WhatsApp : 1 client + 7 articles + 1 ajout + 1 navigation = 10).
async function ouvrirEditionVente(phone, user, items, clientName, phoneId, page = 0) {
  const pagine = items.length > 8;
  const taillePage = pagine ? 7 : items.length;
  const indexDebut = page * taillePage;
  const itemsPage = items.slice(indexDebut, indexDebut + taillePage);

  const rows = [{
    id: 'edit_client',
    title: t(user, 'edit_client_row_title').slice(0, 24),
    description: String(clientName || 'Client').slice(0, 72)
  }];

  itemsPage.forEach((item, i) => {
    const indexGlobal = indexDebut + i;
    const qty = Math.max(1, Number(item.qty || 1));
    const total = Number(item.total_price || 0);
    rows.push({
      id: `edit_item_${indexGlobal}`,
      title: t(user, 'edit_item_row_title').replace('{n}', indexGlobal + 1).slice(0, 24),
      description: `${qty} x ${String(item.name || '').slice(0, 30)} = ${total.toLocaleString('fr-FR')} FCFA`.slice(0, 72)
    });
  });

  rows.push({ id: 'edit_add_item', title: t(user, 'btn_add_article').slice(0, 24) });

  const hasMore = pagine && items.length > (page + 1) * taillePage;
  if (hasMore) {
    rows.push({ id: `edit_page_${page + 1}`, title: t(user, 'catalog_more_items') });
  } else if (pagine && page > 0) {
    rows.push({ id: 'edit_page_0', title: t(user, 'catalog_back_to_start') });
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'list',
          header: { type: 'text', text: t(user, 'edit_sale_list_header') },
          body: { text: t(user, 'edit_sale_list_body') },
          footer: { text: 'B-Ticket' },
          action: {
            button: t(user, 'btn_choose'),
            sections: [{ title: t(user, 'edit_sale_list_header'), rows }]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error("Erreur ouvrirEditionVente:", err.response ? err.response.data : err.message);
  }

  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'EDIT_SALE_MENU',
    data: { items, client_name: clientName }
  });
}

// Boutons d'action pour un article précis depuis la liste "Modifier la vente"
async function envoyerActionsArticleEdition(phone, user, item, phoneId) {
  const qty = Math.max(1, Number(item.qty || 1));
  const total = Number(item.total_price || 0).toLocaleString('fr-FR');
  const body = t(user, 'edit_item_action_body')
    .replace('{qte}', qty)
    .replace('{nom}', item.name)
    .replace('{total}', total);

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: body },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'edit_item_qtyprice', title: t(user, 'btn_qty_price') } },
              { type: 'reply', reply: { id: 'edit_item_remove', title: t(user, 'btn_remove') } },
              { type: 'reply', reply: { id: 'edit_item_back', title: t(user, 'btn_back') } }
            ]
          }
        }
      },
      {
        headers: {
          Authorization: `Bearer ${META_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error("Erreur envoyerActionsArticleEdition:", err.response ? err.response.data : err.message);
  }
}

// UPLOAD MEDIA WHATSAPP
async function uploaderMediaWhatsApp(imageBuffer, mimeType, phoneId) {
  try {
    const form = new FormData();
    form.append('file', imageBuffer, { filename: 'recu.png', contentType: mimeType });
    form.append('type', 'image');
    form.append('messaging_product', 'whatsapp');

    const res = await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/media`,
      form,
      { headers: { ...form.getHeaders(), Authorization: `Bearer ${META_ACCESS_TOKEN}` } }
    );
    return res;
  } catch (err) {
    console.error("Erreur uploaderMediaWhatsApp:", err.response ? err.response.data : err.message);
    return null;
  }
}
// 6. SAUVEGARDER LOGO
async function sauvegarderLogo(phone, imageBuffer, mimeType) {
  const ext = mimeType && mimeType.includes('png') ? 'png' : 'jpg';
  const filePath = `${phone}.${ext}`;
  const { error } = await supabase.storage.from('logos').upload(filePath, imageBuffer, {
    contentType: mimeType || 'image/jpeg',
    upsert: true
  });
  if (error) {
    console.error("Erreur upload logo:", error);
    return null;
  }
  const { data } = supabase.storage.from('logos').getPublicUrl(filePath);
  return data.publicUrl;
}

// 7. Sauvegarde automatique des produits 
async function autoSaveProducts(userId, items) {
  for (const item of items) {
    const unitPrice = Math.round(item.total_price / item.qty);
    const { data: existing } = await supabase
      .from('products')
      .select('id')
      .eq('user_phone', userId)
      .ilike('name', item.name.trim())
      .maybeSingle();

    if (!existing) {
      await supabase
        .from('products')
        .insert({
          user_phone: userId,
          name: item.name.trim(),
          price: unitPrice
        });
    }
  }
}

// Traite une saisie groupée d'articles depuis le catalogue (Nom, Quantité par ligne)
async function traiterSelectionGroupee(phone, user, text, existingItems) {
  const { data: products } = await supabase.from('products').select('*').eq('user_phone', phone);
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const items = [...existingItems];
  const invalidLines = [];

  for (const line of lines) {
    const parts = line.split(',').map(p => p.trim());
    const nameQuery = parts[0];
    if (!nameQuery) { invalidLines.push(line); continue; }

    const product = (products || []).find(p => p.name.toLowerCase() === nameQuery.toLowerCase())
                  || (products || []).find(p => p.name.toLowerCase().includes(nameQuery.toLowerCase()));

    if (!product) { invalidLines.push(line); continue; }

    const qty = parts[1] ? (parseNombre(parts[1]) || 1) : 1;
    const totalPrice = product.price * qty;

    items.push({ name: product.name, qty, total_price: totalPrice, product_id: product.id });
  }

  return { items, invalidLines };
}

// ==========================================
// PAWAPAY — RECHARGE AUTOMATIQUE PAR MOBILE MONEY
// ==========================================

// Masque un numéro pour les logs : ne garde que les 3 derniers chiffres.
function masquerNumeroPawaPay(numero) {
  if (!numero) return numero;
  const str = String(numero);
  return str.length <= 3 ? str : '*'.repeat(str.length - 3) + str.slice(-3);
}

// Normalise un numéro payeur saisi librement (espaces, tirets, points, parenthèses, "+", préfixe 00237/237)
// vers le format attendu par pawaPay : "237" + 9 chiffres commençant par 6. Renvoie null si invalide.
function normaliserNumeroPaiementPawaPay(saisie) {
  if (!saisie) return null;
  let chiffres = String(saisie).replace(/[\s\-.()+]/g, '');
  if (chiffres.startsWith('00237')) {
    chiffres = chiffres.slice(5);
  } else if (chiffres.startsWith('237')) {
    chiffres = chiffres.slice(3);
  }
  if (/^6\d{8}$/.test(chiffres)) {
    return '237' + chiffres;
  }
  return null;
}

// Prédit l'opérateur (MTN/Orange) à partir d'un numéro, via POST /v2/predict-provider.
// Doc : https://docs.pawapay.io/v2/api-reference/toolkit/predict-provider
// Ne bloque jamais le flux : renvoie null si l'appel échoue ou si le fournisseur n'est pas un des deux attendus.
async function predireOperateurPawaPay(phoneNumber) {
  console.log("[pawapay] predireOperateurPawaPay — variables:", {
    PAWAPAY_API_TOKEN: !!PAWAPAY_API_TOKEN,
    PAWAPAY_BASE_URL: !!PAWAPAY_BASE_URL
  });
  console.log("[pawapay] predireOperateurPawaPay — numéro:", masquerNumeroPawaPay(phoneNumber));
  try {
    const res = await axios.post(
      `${PAWAPAY_BASE_URL}/v2/predict-provider`,
      { phoneNumber },
      { headers: { Authorization: `Bearer ${PAWAPAY_API_TOKEN}`, 'Content-Type': 'application/json' } }
    );
    const provider = res.data && res.data.provider;
    console.log("[pawapay] predireOperateurPawaPay — réponse pawaPay:", res.status, JSON.stringify(res.data));
    if (provider === PAWAPAY_PROVIDERS.MTN) return 'MTN';
    if (provider === PAWAPAY_PROVIDERS.ORANGE) return 'ORANGE';
    return null;
  } catch (err) {
    console.error("[pawapay] predireOperateurPawaPay — erreur:", err.message, err.stack);
    if (err.response) {
      console.error("[pawapay] predireOperateurPawaPay — réponse HTTP:", err.response.status, JSON.stringify(err.response.data));
    }
    return null;
  }
}

// Initie un dépôt pawaPay. depositId doit être un UUIDv4 déjà stocké en base avant cet appel (idempotence).
// Doc : https://docs.pawapay.io/v2/api-reference/deposits/initiate-deposit
async function initierDepotPawaPay(depositId, amount, payerPhone, providerCode) {
  console.log("[pawapay] initierDepotPawaPay — variables:", {
    PAWAPAY_API_TOKEN: !!PAWAPAY_API_TOKEN,
    PAWAPAY_BASE_URL: !!PAWAPAY_BASE_URL
  });
  console.log("[pawapay] initierDepotPawaPay — paramètres:", {
    depositId,
    providerCode,
    numeroMasque: masquerNumeroPawaPay(payerPhone),
    montant: amount,
    devise: PAWAPAY_CURRENCY
  });
  try {
    const res = await axios.post(
      `${PAWAPAY_BASE_URL}/v2/deposits`,
      {
        depositId,
        amount: String(amount),
        currency: PAWAPAY_CURRENCY,
        payer: { type: 'MMO', accountDetails: { phoneNumber: payerPhone, provider: providerCode } },
        customerMessage: 'Recharge BTicket'
      },
      { headers: { Authorization: `Bearer ${PAWAPAY_API_TOKEN}`, 'Content-Type': 'application/json' } }
    );
    console.log("[pawapay] initierDepotPawaPay — réponse pawaPay:", res.status, JSON.stringify(res.data));
    return res.data;
  } catch (err) {
    // Un statut HTTP 500 / UNKNOWN_ERROR ne veut pas dire que le dépôt a échoué : il faut revérifier son statut.
    // Doc : https://docs.pawapay.io/v2/docs/deposits#6-handling-http-500-with-failurecode-unknown_error
    console.error("[pawapay] initierDepotPawaPay — erreur:", err.message, err.stack);
    if (err.response) {
      console.error("[pawapay] initierDepotPawaPay — réponse HTTP:", err.response.status, JSON.stringify(err.response.data));
    }
    return err.response ? err.response.data : null;
  }
}

// Dernier statut pawaPay loggé par depositId, pour n'écrire la ligne de réponse qu'au changement de statut.
const pawapayDernierStatutLogue = new Map();

// Revérifie le statut réel d'un dépôt auprès de pawaPay — jamais de confiance aveugle dans un callback.
// Doc : https://docs.pawapay.io/v2/api-reference/deposits/check-deposit-status
async function verifierStatutDepotPawaPay(depositId) {
  console.log("[pawapay] verifierStatutDepotPawaPay — variables:", {
    PAWAPAY_API_TOKEN: !!PAWAPAY_API_TOKEN,
    PAWAPAY_BASE_URL: !!PAWAPAY_BASE_URL
  });
  console.log("[pawapay] verifierStatutDepotPawaPay — depositId:", depositId);
  try {
    const res = await axios.get(
      `${PAWAPAY_BASE_URL}/v2/deposits/${depositId}`,
      { headers: { Authorization: `Bearer ${PAWAPAY_API_TOKEN}` } }
    );
    const statutComparable = res.data && res.data.status === 'NOT_FOUND' ? 'NOT_FOUND' : (res.data && res.data.data && res.data.data.status);
    if (pawapayDernierStatutLogue.get(depositId) !== statutComparable) {
      console.log("[pawapay] verifierStatutDepotPawaPay — réponse pawaPay:", res.status, JSON.stringify(res.data));
      pawapayDernierStatutLogue.set(depositId, statutComparable);
    }
    return res.data; // { status: 'FOUND'|'NOT_FOUND', data?: { status: 'COMPLETED'|'FAILED'|... , ... } }
  } catch (err) {
    console.error("[pawapay] verifierStatutDepotPawaPay — erreur:", err.message, err.stack);
    if (err.response) {
      console.error("[pawapay] verifierStatutDepotPawaPay — réponse HTTP:", err.response.status, JSON.stringify(err.response.data));
    }
    return null;
  }
}

// Noms d'affichage des opérateurs prédits par pawaPay (clé = retour de predireOperateurPawaPay).
const PAWAPAY_NOM_AFFICHAGE_OPERATEUR = { MTN: 'MTN', ORANGE: 'Orange' };

// Orange Money pawaPay pas encore actif en prod (PAWAPAY_ORANGE_ENABLED=false) : message court + recharge
// manuelle existante (code marchand) ou MTN, sans jamais lancer de dépôt pawaPay pour Orange.
async function refuserOrangeIndisponiblePawaPay(phone, phoneId, user) {
  await envoyerTexte(phone, t(user, 'pawapay_orange_unavailable'), phoneId);
  return await supabase.from('conversations').delete().eq('phone_number', phone);
}

// Une fois le numéro payeur connu (numéro WhatsApp du vendeur ou numéro saisi), prédit l'opérateur sur CE numéro.
// Si la prédiction réussit (MTN ou Orange), demande une confirmation avant de lancer le dépôt (étape
// PAWAPAY_CONFIRM_DEPOSIT, provider déjà fixé). Si elle échoue (numéro inconnu, erreur réseau, hors Cameroun),
// retombe sur les boutons MTN/Orange (étape PAWAPAY_CHOOSE_NETWORK) comme avant. Le crédit, lui, reste
// toujours sur user.phone_number.
async function demarrerChoixReseauPawaPay(phone, phoneId, user, pack, payerPhone) {
  const predicted = await predireOperateurPawaPay(payerPhone);

  if (predicted === 'ORANGE' && !PAWAPAY_ORANGE_ENABLED) {
    return await refuserOrangeIndisponiblePawaPay(phone, phoneId, user);
  }

  if (predicted === 'MTN' || predicted === 'ORANGE') {
    const providerCode = PAWAPAY_PROVIDERS[predicted];
    await supabase.from('conversations').upsert({
      phone_number: phone,
      step: 'PAWAPAY_CONFIRM_DEPOSIT',
      data: { pack, payerPhone, providerCode }
    });

    try {
      await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: {
              text: t(user, 'pawapay_payment_summary')
                .replace('{montant}', pack.amount.toLocaleString('fr-FR'))
                .replace('{reseau}', PAWAPAY_NOM_AFFICHAGE_OPERATEUR[predicted])
                .replace('{numero}', masquerNumeroPawaPay(payerPhone))
            },
            action: {
              buttons: [
                { type: 'reply', reply: { id: 'pawapay_confirm', title: t(user, 'btn_confirm') } },
                { type: 'reply', reply: { id: 'pawapay_cancel', title: t(user, 'btn_cancel') } }
              ]
            }
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
      );
    } catch (err) {
      console.error("Erreur confirmation dépôt pawaPay:", err.response ? err.response.data : err.message);
    }
    return;
  }

  // Prédiction impossible : on retombe sur le choix manuel MTN/Orange, comme avant.
  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'PAWAPAY_CHOOSE_NETWORK',
    data: { pack, payerPhone }
  });

  const boutonMtn = { type: 'reply', reply: { id: 'pawapay_mtn', title: 'MTN Mobile Money' } };
  const boutonOrange = { type: 'reply', reply: { id: 'pawapay_orange', title: 'Orange Money' } };
  const boutons = PAWAPAY_ORANGE_ENABLED ? [boutonMtn, boutonOrange] : [boutonMtn];

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: t(user, 'pawapay_choose_network').replace('{n}', pack.credits).replace('{montant}', pack.amount.toLocaleString('fr-FR')) },
          action: { buttons: boutons }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur choix réseau pawaPay:", err.response ? err.response.data : err.message);
  }
}

// Demande au vendeur quel numéro va payer (boutons "Mon numéro WhatsApp" / "Un autre numéro").
async function demanderNumeroPayeurPawaPay(phone, phoneId, user, pack) {
  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'PAWAPAY_CHOOSE_PAYER',
    data: { pack }
  });

  const boutonSoi = { type: 'reply', reply: { id: 'pawapay_payer_self', title: t(user, 'btn_my_whatsapp_number') } };
  const boutonAutre = { type: 'reply', reply: { id: 'pawapay_payer_other', title: t(user, 'btn_other_number') } };

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: t(user, 'pawapay_ask_payer').replace('{n}', pack.credits).replace('{montant}', pack.amount.toLocaleString('fr-FR')) },
          action: { buttons: [boutonSoi, boutonAutre] }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur choix payeur pawaPay:", err.response ? err.response.data : err.message);
  }
}

// Insère le paiement en attente, lance le dépôt pawaPay avec le provider retenu, et répond au vendeur.
// Le crédit va toujours à user.phone_number ; payerPhone n'est utilisé que pour l'appel pawaPay.
async function lancerDepotPawaPayEtRepondre(phone, phoneId, user, pack, payerPhone, providerCode) {
  if (providerCode === PAWAPAY_PROVIDERS.ORANGE && !PAWAPAY_ORANGE_ENABLED) {
    // Garde-fou : Orange désactivé, on ne lance jamais de dépôt même si ce chemin a été atteint autrement.
    return await refuserOrangeIndisponiblePawaPay(phone, phoneId, user);
  }

  const depositId = crypto.randomUUID();

  await supabase.from('recharge_payments').insert({
    deposit_id: depositId,
    phone_number: user.phone_number,
    payer_phone: payerPhone,
    pack_credits: pack.credits,
    amount: pack.amount,
    currency: PAWAPAY_CURRENCY,
    provider: providerCode,
    status: 'pending'
  });
  await supabase.from('conversations').delete().eq('phone_number', phone);

  const reponse = await initierDepotPawaPay(depositId, pack.amount, payerPhone, providerCode);

  if (reponse && reponse.status === 'REJECTED') {
    console.error("[pawapay] dépôt rejeté — raison exacte:", JSON.stringify(reponse.failureReason || reponse));
    await supabase.from('recharge_payments').update({ status: 'failed' }).eq('deposit_id', depositId);
    return await envoyerTexte(phone,
      t(user, 'pawapay_payment_failed'),
      phoneId);
  }

  // Le dépôt tout juste initié est "pending" sans date de dernière vérification : il sera donc vérifié
  // dès le prochain passage du polling unique (verifierPaiementsPawapayEnAttente, toutes les 60s) —
  // aucun rappel ponctuel séparé n'est nécessaire.

  // ACCEPTED, ou statut incertain (ex: HTTP 500/UNKNOWN_ERROR) : on ne suppose jamais un échec ici,
  // le callback ou le filet de sécurité revérifieront auprès de pawaPay.
  return await envoyerTexte(phone,
    t(user, 'pawapay_deposit_started'),
    phoneId);
}

// Revérifie le statut d'un paiement en attente auprès de pawaPay, puis crédite UNE SEULE FOIS si confirmé.
// Appelée à la fois par le callback /pawapay/callback/deposits/:secret et par le filet de sécurité périodique.
async function traiterDepotFinalise(depositId) {
  const { data: paiement } = await supabase
    .from('recharge_payments')
    .select('*')
    .eq('deposit_id', depositId)
    .single();

  if (!paiement || paiement.status === 'completed' || paiement.status === 'failed') return null; // déjà traité ou inconnu — idempotence

  const verif = await verifierStatutDepotPawaPay(depositId);
  if (!verif) return null; // appel pawaPay en échec (réseau, auth...), pas d'info fiable, on retentera plus tard

  if (verif.status === 'NOT_FOUND') return 'NOT_FOUND';

  if (verif.status !== 'FOUND' || !verif.data) return null; // réponse inattendue, pas d'info fiable, on retentera plus tard

  const statutReel = verif.data.status;

  if (statutReel === 'COMPLETED') {
    pawapayDernierStatutLogue.delete(depositId);
    const { data: nouveauSolde, error } = await supabase.rpc('credit_recharge', { p_deposit_id: depositId });

    if (error) {
      console.error("❌ Erreur credit_recharge pour depositId", depositId, ":", error);
      return statutReel;
    }
    if (nouveauSolde === null) return statutReel; // déjà crédité par un autre appel concurrent

    const { data: vendeur } = await supabase.from('users').select('*').eq('phone_number', paiement.phone_number).single();
    await envoyerNotificationFiable(paiement.phone_number, vendeur, {
      cleTexte: 'recharge_success',
      remplacements: [['{quota}', paiement.pack_credits], ['{total}', nouveauSolde]],
      nomModele: TEMPLATE_RECHARGE_CONFIRMEE,
      parametresModele: [
        vendeur ? (vendeur.first_name || vendeur.shop_name || '') : '',
        paiement.pack_credits,
        formaterSolde(nouveauSolde, vendeur && vendeur.language === 'en' ? 'en' : 'fr')
      ]
    }, WHATSAPP_PHONE_NUMBER_ID);
  } else if (statutReel === 'FAILED') {
    pawapayDernierStatutLogue.delete(depositId);
    const statutOrigine = paiement.status;
    const { data: maj } = await supabase
      .from('recharge_payments')
      .update({ status: 'failed' })
      .eq('deposit_id', depositId)
      .in('status', ['pending', 'expired'])
      .select();

    if (!maj || maj.length === 0) return statutReel;

    if (statutOrigine === 'pending') {
      const { data: vendeur } = await supabase.from('users').select('language').eq('phone_number', paiement.phone_number).single();
      await envoyerTexte(
        paiement.phone_number,
        t(vendeur, 'pawapay_payment_failed'),
        WHATSAPP_PHONE_NUMBER_ID
      );
    }
    // statutOrigine === 'expired' : passage silencieux à 'failed', le vendeur a déjà été prévenu à l'expiration.
  }
  // PROCESSING / ACCEPTED / IN_RECONCILIATION : pas encore de statut final, on laisse pending.

  return statutReel;
}

// Filet de sécurité : pour les paiements pending dont le callback n'est jamais arrivé, revérifie le statut.
// Au-delà de PAWAPAY_EXPIRE_AFTER_MS sans statut final, abandonne proprement (expired) et prévient le vendeur.
const PAWAPAY_NOT_FOUND_TIMEOUT_MS = 30 * 60 * 1000;
const PAWAPAY_RECONCILIATION_RECHECK_MS = 20 * 60 * 1000; // rythme lent (15-30 min) pour un dépôt déjà vu en IN_RECONCILIATION
const PAWAPAY_RECONCILIATION_EXPIRE_MS = 48 * 60 * 60 * 1000;

// Retard entre deux tentatives d'envoi après un échec (vendeur/admin, notification IN_RECONCILIATION) :
// évite de retenter à chaque passage du filet (60s) tant qu'un essai a déjà échoué récemment. En mémoire
// (durée de vie du process) : un redémarrage ne cause qu'un essai immédiat de plus, sans conséquence.
const RECONCILIATION_NOTIF_RETRY_MS = 15 * 60 * 1000;
const dernierEssaiNotificationReconciliation = new Map(); // `${deposit_id}:vendor`/`:admin` -> timestamp du dernier échec

// Protège contre le chevauchement : un passage ne démarre pas si le précédent tourne encore.
let verificationPawapayEnCours = false;

async function verifierPaiementsPawapayEnAttente() {
  if (!PAWAPAY_ENABLED) return;
  if (verificationPawapayEnCours) return;
  verificationPawapayEnCours = true;

  try {
    const { data: enAttente } = await supabase
      .from('recharge_payments')
      .select('*')
      .eq('status', 'pending');

    for (const paiement of (enAttente || [])) {
      // Un dépôt déjà vu en IN_RECONCILIATION (vendor_notified_at renseigné) est relu au rythme lent
      // (20 min) via last_checked_at. Un dépôt pending "normal" (jamais vu en réconciliation) est
      // toujours vérifié à chaque passage, quel que soit son dernier last_checked_at.
      const dejaVuEnReconciliation = !!paiement.vendor_notified_at;
      if (dejaVuEnReconciliation && paiement.last_checked_at && (Date.now() - new Date(paiement.last_checked_at).getTime()) < PAWAPAY_RECONCILIATION_RECHECK_MS) {
        continue;
      }

      const statutReel = await traiterDepotFinalise(paiement.deposit_id);
      await supabase.from('recharge_payments').update({ last_checked_at: new Date().toISOString() }).eq('deposit_id', paiement.deposit_id);
      const { data: vendeurPourLangue } = await supabase.from('users').select('language').eq('phone_number', paiement.phone_number).single();

    if (statutReel === 'NOT_FOUND') {
      const tropVieuxNotFound = Date.now() - new Date(paiement.created_at).getTime() > PAWAPAY_NOT_FOUND_TIMEOUT_MS;
      if (tropVieuxNotFound) {
        await supabase.from('recharge_payments').update({ status: 'failed' }).eq('deposit_id', paiement.deposit_id).eq('status', 'pending');
      }
      continue;
    }

    if (statutReel === 'IN_RECONCILIATION') {
      const tropVieuxReconciliation = Date.now() - new Date(paiement.created_at).getTime() > PAWAPAY_RECONCILIATION_EXPIRE_MS;

      if (tropVieuxReconciliation) {
        const { data: maj } = await supabase
          .from('recharge_payments')
          .update({ status: 'expired' })
          .eq('deposit_id', paiement.deposit_id)
          .eq('status', 'pending')
          .select();

        if (maj && maj.length > 0) {
          await envoyerTexte(
            paiement.phone_number,
            t(vendeurPourLangue, 'pawapay_expired') + (SUPPORT_CONTACT ? t(vendeurPourLangue, 'pawapay_expired_contact').replace('{contact}', SUPPORT_CONTACT) : ''),
            WHATSAPP_PHONE_NUMBER_ID
          );
        }
        continue;
      }

      // Drapeaux posés UNIQUEMENT après un envoi réussi (jamais avant) ; un échec attend
      // RECONCILIATION_NOTIF_RETRY_MS avant de retenter, plutôt que de rejouer à chaque passage (60s).
      const cleVendeur = `${paiement.deposit_id}:vendor`;
      const dernierEchecVendeur = dernierEssaiNotificationReconciliation.get(cleVendeur);
      if (!paiement.vendor_notified_at && (!dernierEchecVendeur || Date.now() - dernierEchecVendeur >= RECONCILIATION_NOTIF_RETRY_MS)) {
        const succesVendeur = await envoyerTexte(
          paiement.phone_number,
          t(vendeurPourLangue, 'pawapay_reconciliation_vendor'),
          WHATSAPP_PHONE_NUMBER_ID
        );
        if (succesVendeur) {
          await supabase.from('recharge_payments').update({ vendor_notified_at: new Date().toISOString() }).eq('deposit_id', paiement.deposit_id);
          dernierEssaiNotificationReconciliation.delete(cleVendeur);
        } else {
          dernierEssaiNotificationReconciliation.set(cleVendeur, Date.now());
        }
      }

      if (ADMIN_PHONE) {
        const cleAdmin = `${paiement.deposit_id}:admin`;
        const dernierEchecAdmin = dernierEssaiNotificationReconciliation.get(cleAdmin);
        if (!paiement.admin_notified_at && (!dernierEchecAdmin || Date.now() - dernierEchecAdmin >= RECONCILIATION_NOTIF_RETRY_MS)) {
          const succesAdmin = await envoyerTexte(
            ADMIN_PHONE,
            `Paiement pawaPay en vérification prolongée (IN_RECONCILIATION)\nDépôt : ${paiement.deposit_id}\nVendeur : ${masquerNumeroPawaPay(paiement.phone_number)}`,
            WHATSAPP_PHONE_NUMBER_ID
          );
          if (succesAdmin) {
            await supabase.from('recharge_payments').update({ admin_notified_at: new Date().toISOString() }).eq('deposit_id', paiement.deposit_id);
            dernierEssaiNotificationReconciliation.delete(cleAdmin);
          } else {
            dernierEssaiNotificationReconciliation.set(cleAdmin, Date.now());
          }
        }
      }

      continue;
    }

    if (statutReel === 'PROCESSING' || statutReel === 'ACCEPTED') continue; // pawaPay traite encore, ne pas expirer

    if (statutReel === 'COMPLETED') {
      const { data: paiementActuel } = await supabase
        .from('recharge_payments')
        .select('status')
        .eq('deposit_id', paiement.deposit_id)
        .single();
      if (paiementActuel && paiementActuel.status === 'pending') continue; // crédit échoué techniquement (credit_recharge en erreur), on retentera au tick suivant
    }

    const tropVieux = Date.now() - new Date(paiement.created_at).getTime() > PAWAPAY_EXPIRE_AFTER_MS;
    if (!tropVieux) continue;

    const { data: maj } = await supabase
      .from('recharge_payments')
      .update({ status: 'expired' })
      .eq('deposit_id', paiement.deposit_id)
      .eq('status', 'pending')
      .select();

    if (maj && maj.length > 0) {
      await envoyerTexte(
        paiement.phone_number,
        t(vendeurPourLangue, 'pawapay_expired') + (SUPPORT_CONTACT ? t(vendeurPourLangue, 'pawapay_expired_contact').replace('{contact}', SUPPORT_CONTACT) : ''),
        WHATSAPP_PHONE_NUMBER_ID
      );
    }
  }

  // Paiements déjà 'expired' chez nous mais encore assez récents : on les revérifie en silence
  // (uniquement COMPLETED -> crédit, ou FAILED -> passage silencieux), sans jamais rejouer
  // la logique ou le message d'expiration. Au-delà de 48h, on ne les relit plus.
  const seuilExpiredMax = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const { data: expiresRecents } = await supabase
    .from('recharge_payments')
    .select('*')
    .eq('status', 'expired')
    .gt('created_at', seuilExpiredMax);

  for (const paiement of (expiresRecents || [])) {
    await traiterDepotFinalise(paiement.deposit_id);
  }
  } finally {
    verificationPawapayEnCours = false;
  }
}

// LA LISTE EN ATTENTE
async function envoyerListeAttente(phone, phoneId) {
  const { data: pendingUsers } = await supabase.from('users').select('*').eq('is_approved', false).limit(5);
  const { data: pendingRecharges } = await supabase.from('recharge_requests').select('*').eq('status', 'pending').limit(5);

  if ((!pendingUsers || pendingUsers.length === 0) && (!pendingRecharges || pendingRecharges.length === 0)) {
    return await envoyerTexte(phone, "Rien en attente.", phoneId);
  }

  const sections = [];
  if (pendingUsers && pendingUsers.length > 0) {
    sections.push({
      title: 'Comptes bloqués',
      rows: pendingUsers.map(u => ({
        id: `unblock_${u.phone_number}`,
        title: u.shop_name.substring(0, 24),
        description: `${u.first_name || ''} · ${u.phone_number}`
      }))
    });
  }
  if (pendingRecharges && pendingRecharges.length > 0) {
    sections.push({
      title: 'Recharges',
      rows: pendingRecharges.map(r => ({
        id: `recharge_${r.id}`,
        title: `${r.amount.toLocaleString('fr-FR')} FCFA`,
        description: `${r.payer_name || 'Sans nom'} · ${r.phone_number}`
      }))
    });
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'list',
          header: { type: 'text', text: 'En attente' },
          body: { text: 'Choisis un élément à traiter :' },
          action: { button: 'Voir la liste', sections }
        }
      },
      { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error("Erreur envoyerListeAttente:", err.response ? err.response.data : err.message);
  }
}

// Approuve un compte vendeur en attente (quota de bienvenue = baseQuota), envoie congrats_approved puis
// guide_usage. Idempotent : renvoie null sans rien faire si le compte est déjà approuvé ou introuvable —
// empêche tout double-traitement si le bouton ATTENTE et la commande VALIDER sont utilisés pour le même
// vendeur. Le bonus de parrainage n'est plus versé ici : il l'est au premier reçu généré par le filleul.
async function approuverVendeur(targetPhone, baseQuota, phoneId) {
  const { data: targetUser } = await supabase.from('users').select('*').eq('phone_number', targetPhone).single();
  if (!targetUser || targetUser.is_approved) return null;

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  await supabase.from('users').update({
    is_approved: true,
    receipt_quota: baseQuota,
    last_free_credit_month: currentMonth
  }).eq('phone_number', targetPhone);

  targetUser.receipt_quota = baseQuota;
  await envoyerTexte(targetPhone, t(targetUser, 'congrats_approved').replace('{quota}', baseQuota), phoneId);
  await envoyerTexte(targetPhone, t(targetUser, 'guide_usage'), phoneId);

  // Carte de bienvenue (Lot I) : jamais bloquante pour l'inscription (voir précision #2) — envoyerCarteBienvenue
  // a déjà son propre try/catch, celui-ci est une seconde protection si un bug imprévu s'y glissait quand même.
  // forcerLibre=true : approuverVendeur n'est appelée qu'à l'inscription (seul appel existant), le vendeur
  // vient donc forcément d'écrire — jamais via le modèle Meta ici, quel que soit TEMPLATES_ENABLED.
  try {
    await envoyerCarteBienvenue(targetPhone, targetUser, phoneId, true);
  } catch (err) {
    console.error(`[carte_bienvenue] erreur imprévue pour ${masquerNumeroPawaPay(targetPhone)} :`, err.message);
  }

  return { welcomeQuota: baseQuota };
}

// Crée le compte vendeur, l'approuve immédiatement (approuverVendeur) et notifie ADMIN_PHONE.
// Utilisée à la fin normale de l'onboarding (ONBOARDING_SHOP_NAME) et pour finaliser une conversation
// restée sur une ancienne étape d'onboarding supprimée (ONBOARDING_CATALOG, ONBOARDING_LOGO).
async function finaliserInscriptionVendeur(phone, firstName, shopName, referredBy, phoneId, language, adSourceId) {
  await supabase.from('users').insert([{
    phone_number: phone,
    first_name: firstName,
    shop_name: shopName,
    logo_url: null,
    is_approved: false,
    receipt_quota: 0,
    referred_by: referredBy || null,
    language: language || 'fr',
    ad_source_id: adSourceId || null,
    // Le vendeur vient littéralement d'écrire (c'est cette conversation qui finalise l'inscription) : sans
    // ça, last_inbound_at reste vide (la mise à jour générique du webhook ne touche aucune ligne tant que
    // ce compte n'existe pas encore), et envoyerNotificationFiable croit la fenêtre de 24h fermée juste
    // après l'inscription — envoie alors la carte de bienvenue via le modèle Meta au lieu du message libre.
    last_inbound_at: new Date().toISOString()
  }]);
  await supabase.from('conversations').delete().eq('phone_number', phone);

  await approuverVendeur(phone, QUOTA_DEFAUT_APPROBATION, phoneId);

  if (ADMIN_PHONE) {
    await envoyerNotificationFiable(ADMIN_PHONE, { language: 'fr' }, {
      cleTexte: 'admin_nouveau_vendeur',
      remplacements: [
        ['{boutique}', shopName],
        ['{numero}', masquerNumeroPawaPay(phone)],
        ['{parraine}', referredBy ? ' · parrainé' : '']
      ],
      nomModele: TEMPLATE_ADMIN_NOUVEAU_VENDEUR,
      parametresModele: [shopName, masquerNumeroPawaPay(phone)],
      boutonPayload: `block_${phone}`,
      boutonLibreTitre: 'Bloquer'
    }, phoneId);
  }
}

// 8. GENERATION ET ENVOI DE L'IMAGE REÇU — format A4/mobile net, hiérarchie pro, footer fixe en bas
async function genererEtEnvoyerRecu(phone, user, items, clientName, phoneId) {
  try {
    // Défense en profondeur : relit is_approved en base au moment même de la génération, indépendamment
    // du contrôle déjà fait en amont dans traiterMessageEntrant (ferme la fenêtre entre les deux).
    const { data: userActuel } = await supabase.from('users').select('is_approved').eq('phone_number', user.phone_number).single();
    if (!userActuel || !userActuel.is_approved) {
      return await envoyerTexte(phone, messageCompteSuspendu(user), phoneId);
    }

    if (!user.receipt_quota || user.receipt_quota <= 0) {
      return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
    }

    const langRecu = user.language === 'en' ? 'en' : 'fr';
    const localeRecu = langRecu === 'en' ? 'en-GB' : 'fr-FR';

    const safeItems = Array.isArray(items) ? items : [];
    const totalAmount = safeItems.reduce((sum, item) => sum + Number(item.total_price || 0), 0);

    const { data: sale } = await supabase
      .from('sales')
      .insert([{ user_id: user.phone_number, client_name: clientName, total_amount: totalAmount, items: safeItems }])
      .select()
      .single();

    const saleId = sale ? sale.id : Date.now().toString().slice(-6);

    const width = 960;
    const padX = 72;
    const contentRight = width - padX;
    const contentWidth = contentRight - padX;
    const itemRowHeight = 78;
    const FOOTER_RESERVE = 128;

    // Colonnes du tableau bien espacées pour éviter toute collision sur les grands montants
    const colQtyX = 535;
    const colUnitRight = 725;
    const colTotalRight = contentRight;
    // Largeur max allouée à chaque montant avant qu'on réduise la taille de police (évite le chevauchement
    // avec la colonne voisine quand le nombre a beaucoup de chiffres, ex. un total à 12 chiffres)
    const colUnitMaxWidth = colUnitRight - (colQtyX + 50);
    const colTotalMaxWidth = (colTotalRight - 8) - (colUnitRight + 20);

    let logoImg = null;
    if (user.logo_url) {
      try {
        const logoRes = await axios.get(user.logo_url, { responseType: 'arraybuffer', timeout: 8000 });
        logoImg = await loadImage(Buffer.from(logoRes.data));
      } catch (e) {
        console.error("Logo introuvable, fallback sans logo:", e.message);
      }
    }

    // Palette B-Ticket raffinée
    const fondPage = '#F9F5EC';
    const fondCarte = '#FFFFFF';
    const vertProfond = '#015E54';
    const vertClairBg = '#EBF5F3';
    const ambre = '#E89B2D';
    const ambreBg = '#FEF5E7';
    const textePrincipal = '#162623';
    const texteSecondaire = '#526863';
    const texteMuet = '#8A857B';
    const bordureDouce = '#E5DEC9';
    const bordureForte = '#015E54';

    const formatFCFA = (n) => `${Number(n || 0).toLocaleString(localeRecu).replace(/\u00a0/g, ' ')} FCFA`;
    const formatNum = (n) => `${Number(n || 0).toLocaleString(localeRecu).replace(/\u00a0/g, ' ')}`;

    // Dessine un montant en r\u00e9duisant la taille de police si besoin pour qu'il tienne dans maxWidth
    // (emp\u00eache un tr\u00e8s grand nombre de chevaucher la colonne voisine)
    function dessinerNombreAjuste(ctx, text, x, y, maxWidth, taillePolice, taillePoliceMin, prefixePolice, famillePolice) {
      let taille = taillePolice;
      ctx.font = `${prefixePolice}${taille}px ${famillePolice}`;
      while (taille > taillePoliceMin && ctx.measureText(text).width > maxWidth) {
        taille -= 1;
        ctx.font = `${prefixePolice}${taille}px ${famillePolice}`;
      }
      ctx.fillText(text, x, y);
    }

    // Même principe que dessinerNombreAjuste (réduit la police jusqu'à tailleMin pour tenir dans maxWidth),
    // mais pour un texte (nom de boutique) plutôt qu'un montant : si le texte déborde encore à tailleMin,
    // il est tronqué avec une ellipse ("…") plutôt que coupé net, pour ne jamais perdre silencieusement
    // la fin du nom sans que ce soit visible.
    function dessinerTexteAjusteAvecEllipse(ctx, text, x, y, maxWidth, taillePolice, taillePoliceMin, prefixePolice, famillePolice) {
      let taille = taillePolice;
      ctx.font = `${prefixePolice}${taille}px ${famillePolice}`;
      while (taille > taillePoliceMin && ctx.measureText(text).width > maxWidth) {
        taille -= 1;
        ctx.font = `${prefixePolice}${taille}px ${famillePolice}`;
      }

      let texteAffiche = text;
      if (ctx.measureText(texteAffiche).width > maxWidth) {
        while (texteAffiche.length > 0 && ctx.measureText(texteAffiche + '…').width > maxWidth) {
          texteAffiche = texteAffiche.slice(0, -1);
        }
        texteAffiche += '…';
      }
      ctx.fillText(texteAffiche, x, y);
    }

    function drawRoundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    // Dessine une coche comme une forme vectorielle (et non le caractère "✓", dont le rendu dépend
    // d'une police système pouvant manquer ce glyphe) ; (x0, y0) = coin haut-gauche de son carré englobant
    function dessinerCoche(ctx, x0, y0, taille, couleur, epaisseur) {
      ctx.save();
      ctx.strokeStyle = couleur;
      ctx.lineWidth = epaisseur;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0 + taille * 0.5);
      ctx.lineTo(x0 + taille * 0.38, y0 + taille * 0.85);
      ctx.lineTo(x0 + taille * 1.0, y0 + taille * 0.12);
      ctx.stroke();
      ctx.restore();
    }

    // Calcul dynamique de la hauteur (minimum ratio A4)
    const topBannerH = 14;
    const headerTopY = 58;
    const headerBottomY = 178;
    const divider1Y = headerBottomY + 26;

    const metaBoxTopY = divider1Y + 24;
    const metaBoxH = 92;
    const metaBoxBottomY = metaBoxTopY + metaBoxH;

    const tableHeaderY = metaBoxBottomY + 42;
    const tableHeaderLineY = tableHeaderY + 18;
    const firstRowY = tableHeaderLineY + 44;
    const afterTableY = firstRowY + itemRowHeight * Math.max(safeItems.length, 1);

    const summaryTopY = afterTableY + 26;
    const summaryBoxH = 112;
    const noteY = summaryTopY + summaryBoxH + 46;
    const contentEndY = noteY + 48;

    const minA4Height = Math.round(width * 1.4142);
    const height = Math.max(minA4Height, contentEndY + FOOTER_RESERVE + 36);

    const footerLineY = height - FOOTER_RESERVE;
    const footerTextY = footerLineY + 44;

    // Rendu à 2x (canvas doublé, tout mis à l'échelle via ctx.scale) pour un rendu net sur téléphone —
    // toutes les coordonnées ci-dessous restent exprimées dans l'espace logique (width x height).
    const RENDER_SCALE = 2;
    const canvas = createCanvas(width * RENDER_SCALE, height * RENDER_SCALE);
    const ctx = canvas.getContext('2d');
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Fond global
    ctx.fillStyle = fondPage;
    ctx.fillRect(0, 0, width, height);

    // Cadre principal subtil
    ctx.fillStyle = fondCarte;
    drawRoundRect(ctx, 24, 24, width - 48, height - 48, 16);
    ctx.fill();
    ctx.strokeStyle = bordureDouce;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bandeau supérieur signature
    ctx.fillStyle = vertProfond;
    drawRoundRect(ctx, 24, 24, width - 48, topBannerH, 16);
    ctx.fill();
    ctx.fillRect(24, 24 + topBannerH / 2, width - 48, topBannerH / 2);

    // --- EN-TÊTE : GAUCHE (Marque / Boutique) ---
    const shopName = (user.shop_name || 'BOUTIQUE').toUpperCase();
    let textStartX = padX;

    if (logoImg) {
      const boxSize = 104;
      ctx.fillStyle = fondCarte;
      drawRoundRect(ctx, padX, headerTopY, boxSize, boxSize, 14);
      ctx.fill();
      ctx.strokeStyle = bordureDouce;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      const boxInner = boxSize - 16;
      drawRoundRect(ctx, padX + 8, headerTopY + 8, boxInner, boxInner, 10);
      ctx.clip();
      // Proportions conservées, sans jamais agrandir au-delà de la taille d'origine du logo (évite le flou).
      const scale = Math.min(boxInner / logoImg.width, boxInner / logoImg.height, 1);
      const lw = logoImg.width * scale;
      const lh = logoImg.height * scale;
      ctx.drawImage(logoImg, padX + 8 + (boxInner - lw) / 2, headerTopY + 8 + (boxInner - lh) / 2, lw, lh);
      ctx.restore();

      textStartX = padX + boxSize + 24;
    } else {
      // Monogramme propre sans effet "coupon percé"
      const badgeSize = 84;
      const initial = shopName.replace(/[^A-Z0-9]/g, '').slice(0, 2) || 'BT';
      ctx.fillStyle = vertProfond;
      drawRoundRect(ctx, padX, headerTopY + 8, badgeSize, badgeSize, 14);
      ctx.fill();

      ctx.fillStyle = ambre;
      ctx.fillRect(padX + 16, headerTopY + badgeSize - 10, badgeSize - 32, 4);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 30px Georgia, serif, Inter';
      ctx.textAlign = 'center';
      ctx.fillText(initial, padX + badgeSize / 2, headerTopY + 8 + badgeSize / 2 + 10);

      textStartX = padX + badgeSize + 22;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = textePrincipal;
    dessinerTexteAjusteAvecEllipse(ctx, shopName, textStartX, headerTopY + 42, 430, 34, 22, 'bold ', 'Georgia, serif, Inter');

    ctx.fillStyle = texteSecondaire;
    ctx.font = '20px sans-serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'Payment receipt' : 'Reçu de paiement', textStartX, headerTopY + 76);

    // --- EN-TÊTE : DROITE (Type de document, N°, Date) ---
    const receiptNum = `#BT-${saleId}`;
    const now = new Date();
    const dateStr = now.toLocaleDateString(localeRecu);
    const timeStr = now.toLocaleTimeString(localeRecu, { hour: '2-digit', minute: '2-digit' });

    ctx.textAlign = 'right';
    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 36px Georgia, serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'RECEIPT' : 'REÇU', contentRight, headerTopY + 38);

    ctx.fillStyle = textePrincipal;
    ctx.font = 'bold 20px ui-monospace, monospace, Inter';
    ctx.fillText(`${langRecu === 'en' ? 'No.' : 'N°'} ${receiptNum}`, contentRight, headerTopY + 70);

    ctx.fillStyle = texteMuet;
    ctx.font = '18px sans-serif, Inter';
    ctx.fillText(`${dateStr} · ${timeStr}`, contentRight, headerTopY + 98);

    // Ligne de séparation
    ctx.strokeStyle = bordureDouce;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, divider1Y);
    ctx.lineTo(contentRight, divider1Y);
    ctx.stroke();

    // --- BLOC CLIENT & STATUT ---
    ctx.fillStyle = fondPage;
    drawRoundRect(ctx, padX, metaBoxTopY, contentWidth, metaBoxH, 12);
    ctx.fill();
    ctx.strokeStyle = bordureDouce;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = texteMuet;
    ctx.font = 'bold 15px sans-serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'CUSTOMER' : 'CLIENT', padX + 24, metaBoxTopY + 30);

    ctx.fillStyle = textePrincipal;
    ctx.font = 'bold 28px Georgia, serif, Inter';
    ctx.fillText(String(clientName || 'Client').slice(0, 34), padX + 24, metaBoxTopY + 66, 520);

    // Badge statut "PAYÉ" à droite dans le bloc
    const badgeW = 126;
    const badgeH = 40;
    const badgeX = contentRight - 24 - badgeW;
    const badgeY = metaBoxTopY + (metaBoxH - badgeH) / 2;

    ctx.fillStyle = vertClairBg;
    drawRoundRect(ctx, badgeX, badgeY, badgeW, badgeH, 20);
    ctx.fill();
    ctx.strokeStyle = vertProfond;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 16px sans-serif, Inter';
    const badgeLabel = langRecu === 'en' ? 'PAID' : 'PAYÉ';
    const badgeLabelW = ctx.measureText(badgeLabel).width;
    const badgeCheckSize = 14;
    const badgeGap = 8;
    const badgeBlockW = badgeCheckSize + badgeGap + badgeLabelW;
    const badgeBlockX = badgeX + (badgeW - badgeBlockW) / 2;
    const badgeCenterY = badgeY + badgeH / 2;

    dessinerCoche(ctx, badgeBlockX, badgeCenterY - badgeCheckSize / 2, badgeCheckSize, vertProfond, 2.5);
    ctx.textAlign = 'left';
    ctx.fillText(badgeLabel, badgeBlockX + badgeCheckSize + badgeGap, badgeCenterY + 6);

    // --- EN-TÊTE DU TABLEAU ---
    ctx.fillStyle = texteSecondaire;
    ctx.font = 'bold 16px sans-serif, Inter';
    ctx.textAlign = 'left';
    ctx.fillText(langRecu === 'en' ? 'DESCRIPTION' : 'DÉSIGNATION', padX, tableHeaderY);
    ctx.textAlign = 'center';
    ctx.fillText(langRecu === 'en' ? 'QTY' : 'QTÉ', colQtyX, tableHeaderY);
    ctx.textAlign = 'right';
    ctx.fillText(langRecu === 'en' ? 'UNIT PRICE' : 'PRIX UNIT.', colUnitRight, tableHeaderY);
    ctx.fillText('TOTAL', colTotalRight, tableHeaderY);

    ctx.strokeStyle = bordureForte;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(padX, tableHeaderLineY);
    ctx.lineTo(contentRight, tableHeaderLineY);
    ctx.stroke();

    // --- LIGNES D'ARTICLES ---
    let rowY = firstRowY;
    safeItems.forEach((item, index) => {
      const qty = Math.max(1, Number(item.qty || 1));
      const lineTotal = Number(item.total_price || 0);
      const unitPrice = Math.round(lineTotal / qty);

      // Légère alternance de fond très subtile
      if (index % 2 === 1) {
        ctx.fillStyle = 'rgba(249, 245, 236, 0.55)';
        ctx.fillRect(padX, rowY - 30, contentWidth, itemRowHeight - 4);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = textePrincipal;
      ctx.font = 'bold 23px Georgia, serif, Inter';
      ctx.fillText(String(item.name || 'Article').slice(0, 28), padX + 8, rowY, 370);

      ctx.textAlign = 'center';
      ctx.fillStyle = texteSecondaire;
      ctx.font = '21px ui-monospace, monospace, Inter';
      ctx.fillText(`${qty}`, colQtyX, rowY);

      ctx.textAlign = 'right';
      ctx.fillStyle = texteSecondaire;
      dessinerNombreAjuste(ctx, formatNum(unitPrice), colUnitRight, rowY, colUnitMaxWidth, 21, 11, '', 'ui-monospace, monospace, Inter');

      ctx.fillStyle = textePrincipal;
      dessinerNombreAjuste(ctx, formatNum(lineTotal), colTotalRight - 8, rowY, colTotalMaxWidth, 22, 11, 'bold ', 'ui-monospace, monospace, Inter');

      ctx.strokeStyle = bordureDouce;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padX, rowY + 26);
      ctx.lineTo(contentRight, rowY + 26);
      ctx.stroke();

      rowY += itemRowHeight;
    });

    // --- BLOC TOTAL ---
    const summaryBoxW = 440;
    const summaryBoxX = contentRight - summaryBoxW;

    ctx.fillStyle = fondPage;
    drawRoundRect(ctx, summaryBoxX, summaryTopY, summaryBoxW, summaryBoxH, 12);
    ctx.fill();
    ctx.strokeStyle = bordureDouce;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = texteSecondaire;
    ctx.font = 'bold 16px sans-serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'TOTAL AMOUNT PAID' : 'MONTANT TOTAL RÉGLÉ', summaryBoxX + 24, summaryTopY + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 32px ui-monospace, monospace, Inter';
    ctx.fillText(formatFCFA(totalAmount), contentRight - 24, summaryTopY + 80, summaryBoxW - 48);

    // --- MESSAGE DE REMERCIEMENT ---
    ctx.textAlign = 'center';
    ctx.fillStyle = textePrincipal;
    ctx.font = 'italic 22px Georgia, serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'Thank you for your trust!' : 'Merci pour votre confiance !', width / 2, noteY);

    ctx.fillStyle = texteMuet;
    ctx.font = '16px sans-serif, Inter';
    ctx.fillText(langRecu === 'en' ? 'Document generated automatically via WhatsApp.' : 'Document généré automatiquement via WhatsApp.', width / 2, noteY + 28);

    // --- PIED DE PAGE FIXE ---
    ctx.strokeStyle = bordureDouce;
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(padX, footerLineY);
    ctx.lineTo(contentRight, footerLineY);
    ctx.stroke();
    ctx.setLineDash([]);

    let iconOk = false;
    try {
      if (!brainiacsIconImg && typeof BRAINIACS_ICON_B64 === 'string' && BRAINIACS_ICON_B64.length > 0) {
        brainiacsIconImg = await loadImage(Buffer.from(BRAINIACS_ICON_B64, 'base64'));
      }
      iconOk = Boolean(brainiacsIconImg);
    } catch (e) {
      console.error("Pictogramme Brainiacs indisponible, signature sans icône:", e.message);
      brainiacsIconImg = null;
    }

    const prefixText = langRecu === 'en' ? 'Made with B-Ticket · a product of' : 'Fait avec B-Ticket · un produit';
    const brandText = 'Brainiacs';

    ctx.font = '17px sans-serif, Inter';
    const wPrefix = ctx.measureText(prefixText).width;
    ctx.font = 'bold 17px sans-serif, Inter';
    const wBrand = ctx.measureText(brandText).width;

    const iconH = 20;
    const iconW = iconOk ? Math.round(iconH * (brainiacsIconImg.width / brainiacsIconImg.height)) : 0;
    const gap = 8;
    const totalFooterW = wPrefix + gap + (iconOk ? iconW + gap : 0) + wBrand;
    let cursorX = (width - totalFooterW) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = texteMuet;
    ctx.font = '17px sans-serif, Inter';
    ctx.fillText(prefixText, cursorX, footerTextY);
    cursorX += wPrefix + gap;

    if (iconOk) {
      ctx.drawImage(brainiacsIconImg, cursorX, footerTextY - iconH + 3, iconW, iconH);
      cursorX += iconW + gap;
    }

    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 17px sans-serif, Inter';
    ctx.fillText(brandText, cursorX, footerTextY);

    const imageBuffer = canvas.toBuffer('image/png');
    const mediaRes = await uploaderMediaWhatsApp(imageBuffer, 'image/png', phoneId);

    if (mediaRes && mediaRes.data && mediaRes.data.id) {
      // Solde affiché dans la légende : quota moins 1, calculé avant la décrémentation (qui reste après l'envoi).
      const newQuota = Math.max(0, user.receipt_quota - 1);
      let caption = t(user, 'receipt_caption').replace('{client}', clientName).replace('{solde}', formaterSolde(newQuota, user.language));
      if (newQuota <= 3) {
        caption += t(user, 'receipt_low_balance');
      }

      await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'image',
          image: {
            id: mediaRes.data.id,
            caption
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` } }
      );

      // Décrémenter le quota uniquement après envoi réussi
      const { data: updateData, error: updateError } = await supabase
        .from('users')
        .update({ receipt_quota: newQuota })
        .eq('phone_number', user.phone_number)
        .select();

      if (updateError) {
        console.error("❌ ÉCHEC MISE À JOUR QUOTA:", updateError);
      } else if (!updateData || updateData.length === 0) {
        console.error(`⚠️ AUCUNE LIGNE TROUVÉE pour phone_number = "${user.phone_number}"`);
      } else {
        user.receipt_quota = newQuota;

        // Bonus de parrainage versé une seule fois, au premier reçu généré avec succès par le filleul.
        // referral_rewarded (sql/referral_rewarded.sql) garantit qu'il n'est jamais versé deux fois.
        if (user.referred_by && !user.referral_rewarded) {
          const { data: majFilleul } = await supabase
            .from('users')
            .update({ referral_rewarded: true, receipt_quota: newQuota + REFERRAL_BONUS_FILLEUL })
            .eq('phone_number', user.phone_number)
            .eq('referral_rewarded', false)
            .select();

          if (majFilleul && majFilleul.length > 0) {
            user.receipt_quota = majFilleul[0].receipt_quota;
            await envoyerTexte(phone,
              t(user, 'referral_welcome_bonus').replace('{bonus}', REFERRAL_BONUS_FILLEUL).replace('{solde}', formaterSolde(user.receipt_quota, user.language)),
              phoneId);
            const { data: referrer } = await supabase.from('users').select('*').eq('phone_number', user.referred_by).single();
            if (referrer) {
              const newReferrerQuota = (referrer.receipt_quota || 0) + REFERRAL_BONUS_PARRAIN;
              await supabase.from('users').update({ receipt_quota: newReferrerQuota }).eq('phone_number', user.referred_by);
              await envoyerNotificationFiable(user.referred_by, referrer, {
                cleTexte: 'referral_bonus_parrain',
                remplacements: [
                  ['{boutique}', user.shop_name],
                  ['{bonus}', REFERRAL_BONUS_PARRAIN],
                  ['{total}', newReferrerQuota]
                ],
                nomModele: TEMPLATE_BONUS_PARRAINAGE,
                parametresModele: [user.shop_name, REFERRAL_BONUS_PARRAIN, formaterSolde(newReferrerQuota, referrer.language === 'en' ? 'en' : 'fr')]
              }, phoneId);
            }
          }
        }
      }

    } else {
      await envoyerTexte(phone, t(user, 'receipt_send_fail'), phoneId);
    }
  } catch (error) {
    console.error("[ERREUR GENERATION RECU]:", error.response?.data || error.message);
    await envoyerTexte(phone, t(user, 'receipt_send_fail'), phoneId);
  }
}

// ==========================================
// CARTE DE BIENVENUE (Lot I) — image personnalisée envoyée après l'inscription, pour le statut WhatsApp
// du vendeur ("chaque achat a son reçu"). Référence visuelle : generer_carte.py / cards.py fournis par Nono.
// ==========================================

// Couleurs reprises du reçu (voir CLAUDE.md : encre, ambre, papier) + deux teintes propres à la carte.
const CARTE_VERT = '#015E54';
const CARTE_VERT_FONCE = '#003E38';
const CARTE_AMBRE = '#F2A63A';
const CARTE_CREME = '#FBF6EC';
const CARTE_ENCRE = '#0F2622';

const CARTE_LARGEUR = 1080;
const CARTE_FORMATS = { statut: 1920, post: 1350 };
// Format envoyé automatiquement après l'inscription et par la commande CARTE (retouche : post par défaut,
// statut reste disponible dans le code pour qui voudrait l'utiliser ailleurs).
const CARTE_FORMAT_DEFAUT = 'post';

const CARTE_TEXTES = {
  fr: { accroche: "C'EST OFFICIEL", sousTitre: "Tu paies, tu reçois ta preuve.", etiquetteQr: "TU VENDS AUSSI ?", appelAction: "Scanne et commence avec 15 reçus offerts" },
  en: { accroche: "IT'S OFFICIAL", sousTitre: "You pay, you get your proof.", etiquetteQr: "YOU SELL TOO?", appelAction: "Scan and start with 15 free receipts" }
};

// Mots par lesquels un nom de boutique "générique" commence : ni répétés après "Chez" dans le titre
// (voir genererTitreCarteBienvenue), ni gardés dans les initiales du reçu miniature.
const CARTE_MOTS_GENERIQUES = [
  'boutique', 'quincaillerie', 'salon', 'pharmacie', 'ets', 'restaurant', 'librairie', 'papeterie',
  'épicerie', 'boulangerie', 'atelier', 'société', 'établissements', 'alimentation', 'supermarché',
  'cosmétiques', 'couture'
];

function carteMotDebut(nom) {
  return (nom.trim().split(/\s+/)[0] || '').toLowerCase().replace(/[.:,]+$/, '');
}

// Titre de la carte. Ne répète jamais "Chez"/"At" si le nom commence déjà par ce mot ; pour un nom qui
// commence par un mot générique (Boutique, Librairie…), ne met jamais "Chez" devant ("Chez Boutique X"
// sonnerait faux) : "{boutique} : chaque achat a son reçu." en FR, "{boutique}: every purchase gets a
// receipt." en EN (confirmé dans les deux langues).
function genererTitreCarteBienvenue(shopName, lang) {
  const nom = (shopName || '').trim();
  const premierMot = carteMotDebut(nom);
  const estGenerique = CARTE_MOTS_GENERIQUES.includes(premierMot);

  if (lang === 'en') {
    if (premierMot === 'chez' || premierMot === 'at' || estGenerique) {
      return `${nom}: every purchase gets a receipt.`;
    }
    return `At ${nom}, every purchase gets a receipt.`;
  }
  if (premierMot === 'chez') return `${nom}, chaque achat a son reçu.`;
  if (estGenerique) return `${nom} : chaque achat a son reçu.`;
  return `Chez ${nom}, chaque achat a son reçu.`;
}

// Initiales du reçu miniature (2 lettres maximum) : on retire d'abord "Chez" ou le mot générique de
// tête, puis on prend la première lettre des deux premiers mots utiles restants (ex. "Univers Mode" →
// "UM"), ou les deux premières lettres du seul mot restant s'il n'y en a qu'un (ex. "Fatou" → "FA",
// "Prestige" → "PR").
function deriverInitialesCarteBienvenue(shopName) {
  const nomBrut = (shopName || '').trim();
  let mots = nomBrut.split(/\s+/).filter(Boolean);
  const premierMot = carteMotDebut(nomBrut);
  if (mots.length > 1 && (premierMot === 'chez' || CARTE_MOTS_GENERIQUES.includes(premierMot))) {
    mots = mots.slice(1);
  }
  if (mots.length === 0) return 'BT';
  if (mots.length === 1) {
    const lettres = mots[0].replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '');
    return (lettres.slice(0, 2) || 'BT').toUpperCase();
  }
  return ((mots[0][0] || '') + (mots[1][0] || '')).toUpperCase();
}

function carteDrawRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// Coche vectorielle (voir dessinerCoche du reçu) : évite de dépendre d'un glyphe "✓" absent des polices embarquées.
function carteDessinerCoche(ctx, x0, y0, taille, couleur, epaisseur) {
  ctx.save();
  ctx.strokeStyle = couleur;
  ctx.lineWidth = epaisseur;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0 + taille * 0.5);
  ctx.lineTo(x0 + taille * 0.38, y0 + taille * 0.85);
  ctx.lineTo(x0 + taille * 1.0, y0 + taille * 0.12);
  ctx.stroke();
  ctx.restore();
}

function carteWrap(ctx, text, maxWidth) {
  const mots = text.split(' ');
  const lignes = [];
  let courante = '';
  for (const mot of mots) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (ctx.measureText(essai).width <= maxWidth) {
      courante = essai;
    } else {
      if (courante) lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes;
}

function carteDessinerTexteMultiligne(ctx, text, x, y, maxWidth, lineHeight) {
  let yy = y;
  for (const ligne of carteWrap(ctx, text, maxWidth)) {
    ctx.fillText(ligne, x, yy);
    yy += lineHeight;
  }
  return yy;
}

// Reproduit headline_font() du script de référence : la plus grande taille (dans la plage donnée) pour
// laquelle le titre tient en au plus maxLignes lignes, en Fraunces gras.
function carteChoisirTaillePolice(ctx, text, maxWidth, maxLignes, tailleMax, tailleMin) {
  for (let taille = tailleMax; taille > tailleMin; taille -= 4) {
    ctx.font = `bold ${taille}px Fraunces`;
    if (carteWrap(ctx, text, maxWidth).length <= maxLignes) return taille;
  }
  return tailleMin;
}

// Petite marque "B·Ticket" (celle du bot, pas la boutique du vendeur) en haut de la carte.
function carteDessinerLogoMarque(ctx, x, y) {
  const w = 206, h = 72;
  ctx.fillStyle = CARTE_VERT;
  carteDrawRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = CARTE_AMBRE;
  ctx.font = 'bold 32px Gelasio';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', x + 22, y + h / 2);
  ctx.strokeStyle = 'rgba(251, 246, 236, 0.5)';
  ctx.lineWidth = 2;
  for (let yy = y + 14; yy < y + h - 14; yy += 9) {
    ctx.beginPath();
    ctx.moveTo(x + 58, yy);
    ctx.lineTo(x + 58, yy + 4);
    ctx.stroke();
  }
  ctx.fillStyle = CARTE_CREME;
  ctx.fillText('Ticket', x + 70, y + h / 2);
  ctx.textBaseline = 'alphabetic';
}

// Hauteur du mini-reçu pour une largeur donnée : le cadre "MONTANT TOTAL RÉGLÉ" se termine à 366 (unité
// de référence 560px, voir S() ci-dessous) + ~40px de marge basse — on raccourcit la feuille elle-même
// (moins de blanc vide en dessous), pas son contenu, qui reste à la même échelle.
function carteHauteurMiniRecu(largeur) {
  return Math.round(largeur * (406 / 560));
}

// Position du bas de l'encadré "MONTANT TOTAL RÉGLÉ" (bas du vrai contenu, avant la marge/le fondu), pour
// une largeur donnée — sert à placer le reçu derrière le ticket sans jamais cacher ce contenu.
function carteContenuOffsetMiniRecu(largeur) {
  return Math.round(largeur * (366 / 560));
}

// Mini reçu B-Ticket (voir receipt() du script de référence) : carré initiales, bandeau ambre, pastille
// PAYÉ, un article, total encadré. Pas de logo vendeur ici (exemple générique, cf. LISEZ-MOI : reçu
// d'illustration fixe sauf boutique/initiales).
function carteDessinerMiniRecu(shopName, initiales, lang, largeur) {
  const fr = lang !== 'en';
  const hauteur = carteHauteurMiniRecu(largeur);
  const canvas = createCanvas(largeur, hauteur);
  const ctx = canvas.getContext('2d');
  const s = largeur / 560;
  const S = (v) => Math.round(v * s);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, largeur, hauteur);

  ctx.fillStyle = CARTE_VERT;
  carteDrawRoundRect(ctx, S(24), S(24), S(52), S(52), S(10));
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${initiales.length <= 2 ? S(20) : S(16)}px Inter`;
  ctx.fillText(initiales, S(50), S(50));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.strokeStyle = CARTE_AMBRE;
  ctx.lineWidth = Math.max(2, S(3));
  ctx.beginPath();
  ctx.moveTo(S(36), S(66));
  ctx.lineTo(S(64), S(66));
  ctx.stroke();

  const nomAffiche = (shopName || 'BOUTIQUE').toUpperCase();
  let tailleNom = S(21);
  ctx.font = `bold ${tailleNom}px Inter`;
  while (ctx.measureText(nomAffiche).width > S(300) && tailleNom > S(12)) {
    tailleNom -= 1;
    ctx.font = `bold ${tailleNom}px Inter`;
  }
  let nomAffiche2 = nomAffiche;
  if (ctx.measureText(nomAffiche2).width > S(300)) {
    while (nomAffiche2.length > 0 && ctx.measureText(nomAffiche2 + '…').width > S(300)) {
      nomAffiche2 = nomAffiche2.slice(0, -1);
    }
    nomAffiche2 += '…';
  }
  ctx.fillStyle = CARTE_ENCRE;
  ctx.fillText(nomAffiche2, S(90), S(30) + Math.round(tailleNom * 0.8));

  ctx.font = `${S(13)}px Inter`;
  ctx.fillStyle = 'rgb(90, 100, 98)';
  ctx.fillText(fr ? 'Reçu de paiement' : 'Payment receipt', S(90), S(58) + S(10));

  ctx.textAlign = 'right';
  ctx.fillStyle = CARTE_VERT;
  ctx.font = `bold ${S(22)}px Inter`;
  ctx.fillText(fr ? 'REÇU' : 'RECEIPT', largeur - S(24), S(30) + S(16));
  ctx.fillStyle = CARTE_ENCRE;
  ctx.font = `bold ${S(12)}px Inter`;
  ctx.fillText('N° #BT-000001', largeur - S(24), S(58) + S(9));
  ctx.textAlign = 'left';

  ctx.strokeStyle = 'rgb(225, 220, 210)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(S(24), S(96));
  ctx.lineTo(largeur - S(24), S(96));
  ctx.stroke();

  ctx.fillStyle = 'rgb(246, 242, 234)';
  carteDrawRoundRect(ctx, S(24), S(110), largeur - S(48), S(56), S(10));
  ctx.fill();
  ctx.fillStyle = 'rgb(120, 125, 120)';
  ctx.font = `bold ${S(10)}px Inter`;
  ctx.fillText(fr ? 'CLIENT' : 'CUSTOMER', S(40), S(120) + S(9));
  ctx.fillStyle = CARTE_ENCRE;
  ctx.font = `bold ${S(17)}px Inter`;
  ctx.fillText(fr ? 'Ma cliente' : 'My customer', S(40), S(136) + S(13));

  const pw = S(84);
  const px0 = largeur - S(40) - pw;
  ctx.strokeStyle = CARTE_VERT;
  ctx.lineWidth = 2;
  carteDrawRoundRect(ctx, px0, S(126), pw, S(26), S(13));
  ctx.stroke();
  carteDessinerCoche(ctx, px0 + S(14), S(132), S(13), CARTE_VERT, Math.max(2, S(2)));
  ctx.fillStyle = CARTE_VERT;
  ctx.font = `bold ${S(12)}px Inter`;
  ctx.fillText(fr ? 'PAYÉ' : 'PAID', px0 + S(32), S(139) + S(4));

  const y = S(186);
  const cols = [S(40), S(300), S(400), largeur - S(40)];
  const heads = fr ? ['DÉSIGNATION', 'QTÉ', 'PRIX UNIT.', 'TOTAL'] : ['ITEM', 'QTY', 'UNIT PRICE', 'TOTAL'];
  ctx.fillStyle = 'rgb(90, 100, 98)';
  ctx.font = `bold ${S(10)}px Inter`;
  heads.forEach((texte, i) => {
    ctx.textAlign = i === 3 ? 'right' : 'left';
    ctx.fillText(texte, cols[i], y);
  });
  ctx.textAlign = 'left';
  ctx.strokeStyle = CARTE_VERT;
  ctx.lineWidth = Math.max(2, S(3));
  ctx.beginPath();
  ctx.moveTo(S(24), y + S(18));
  ctx.lineTo(largeur - S(24), y + S(18));
  ctx.stroke();

  const yRow = y + S(32);
  const row = [fr ? 'Article' : 'Item', '1', '5 000', '5 000'];
  ctx.fillStyle = CARTE_ENCRE;
  row.forEach((texte, i) => {
    ctx.textAlign = i === 3 ? 'right' : 'left';
    ctx.font = `${i === 0 || i === 3 ? 'bold ' : ''}${S(15)}px Inter`;
    ctx.fillText(texte, cols[i], yRow);
  });
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgb(225, 220, 210)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(S(24), yRow + S(30));
  ctx.lineTo(largeur - S(24), yRow + S(30));
  ctx.stroke();

  const bx0 = largeur - S(250);
  ctx.fillStyle = 'rgb(246, 242, 234)';
  carteDrawRoundRect(ctx, bx0, S(300), largeur - S(24) - bx0, S(66), S(10));
  ctx.fill();
  ctx.fillStyle = 'rgb(90, 100, 98)';
  ctx.font = `bold ${S(10)}px Inter`;
  ctx.fillText(fr ? 'MONTANT TOTAL RÉGLÉ' : 'TOTAL AMOUNT PAID', bx0 + S(16), S(310) + S(9));
  ctx.textAlign = 'right';
  ctx.fillStyle = CARTE_VERT;
  ctx.font = `bold ${S(22)}px Inter`;
  ctx.fillText('5 000 FCFA', largeur - S(40), S(352) + S(8));
  ctx.textAlign = 'left';

  // Léger dégradé qui estompe le bas de la feuille (vers transparent) : le reçu est placé derrière le
  // ticket (voir genererImageCarteBienvenue) et dépasse parfois légèrement sur ses côtés à cause de
  // l'inclinaison — ce fondu évite une coupure nette du papier blanc là où il n'est pas couvert. Ne
  // commence jamais avant S(366) (bas de l'encadré "MONTANT TOTAL RÉGLÉ") : le montant doit rester net,
  // jamais même légèrement assombri par le fondu.
  const degradeDebut = S(366);
  if (degradeDebut < hauteur) {
    const degrade = ctx.createLinearGradient(0, degradeDebut, 0, hauteur);
    degrade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    degrade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = degrade;
    ctx.fillRect(0, degradeDebut, largeur, hauteur - degradeDebut);
    ctx.restore();
  }

  return canvas;
}

// Fond (dégradé ambre + grain papier) : identique pour tous les vendeurs, ne dépend que du format — donc
// calculé une seule fois par format et mis en cache (voir précision #3 : objectif < 2s par carte générée).
const carteFondCache = {};
function obtenirFondCarteBienvenue(hauteur) {
  if (carteFondCache[hauteur]) return carteFondCache[hauteur];

  const canvas = createCanvas(CARTE_LARGEUR, hauteur);
  const ctx = canvas.getContext('2d');

  const degrade = ctx.createLinearGradient(0, 0, 0, hauteur);
  degrade.addColorStop(0, 'rgb(246, 182, 88)');
  degrade.addColorStop(1, 'rgb(230, 146, 40)');
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, CARTE_LARGEUR, hauteur);

  // Grain léger (texture papier), reproduit grain() du script de référence par un bruit semi-transparent.
  const bruit = ctx.createImageData(CARTE_LARGEUR, hauteur);
  for (let i = 0; i < bruit.data.length; i += 4) {
    const v = Math.floor(Math.random() * 256);
    bruit.data[i] = v; bruit.data[i + 1] = v; bruit.data[i + 2] = v; bruit.data[i + 3] = 255;
  }
  const canvasBruit = createCanvas(CARTE_LARGEUR, hauteur);
  canvasBruit.getContext('2d').putImageData(bruit, 0, 0);
  ctx.save();
  ctx.globalAlpha = 0.035;
  ctx.drawImage(canvasBruit, 0, 0);
  ctx.restore();

  carteFondCache[hauteur] = canvas;
  return canvas;
}

// Ticket du bas (QR de parrainage + accroche) : rectangle arrondi à encoches semi-circulaires, comme un
// vrai ticket détaché. qrImage est optionnel (voir précision #4 : pas de faux QR si BOT_WHATSAPP_NUMBER
// est vide — le ticket est alors dessiné sans QR, texte recentré).
function carteDessinerTicket(ctx, x, y, w, h, qrImage, etiquette, texteAppel, fondCanvas) {
  const r = 28, encoche = 26;
  const tracerForme = () => {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0, 30, 26, 0.4)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 9;
  tracerForme();
  ctx.fillStyle = CARTE_VERT;
  ctx.fill();
  ctx.restore();

  // Encoches : révèlent le fond de la carte à mi-hauteur, gauche et droite (ticket "détaché"). Le canvas
  // n'a pas de calques : un "destination-out" ici effacerait vers du transparent (aplati en noir/blanc à
  // l'export), pas vers le dégradé déjà dessiné dessous. On redessine donc le fond déjà calculé
  // (obtenirFondCarteBienvenue), restreint à ces deux cercles par un clip.
  if (fondCanvas) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y + h / 2, encoche, 0, Math.PI * 2);
    ctx.arc(x + w, y + h / 2, encoche, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(fondCanvas, 0, 0);
    ctx.restore();
  }

  ctx.save();
  tracerForme();
  ctx.clip();

  let curseurX = x + 40;
  if (qrImage) {
    // Taille du QR dérivée de la hauteur réelle du ticket (h peut être réduite en format post, voir
    // genererImageCarteBienvenue) : garde toujours 24px de marge en haut et en bas du cadre blanc, sur
    // tous les formats, plutôt qu'une taille fixe qui débordait du ticket quand h rétrécissait.
    const margeQr = 24;
    const q = Math.max(150, h - 2 * margeQr - 20);
    const qrTop = y + margeQr;
    ctx.fillStyle = '#FFFFFF';
    carteDrawRoundRect(ctx, x + 40, qrTop, q + 20, q + 20, 16);
    ctx.fill();
    ctx.drawImage(qrImage, x + 50, qrTop + 10, q, q);
    curseurX = x + 40 + q + 60;
    ctx.strokeStyle = CARTE_AMBRE;
    ctx.lineWidth = 3;
    for (let yy = y + 36; yy < y + h - 36; yy += 16) {
      ctx.beginPath();
      ctx.moveTo(curseurX - 20, yy);
      ctx.lineTo(curseurX - 20, yy + 8);
      ctx.stroke();
    }
  }

  // Centre verticalement le bloc étiquette + accroche dans la hauteur du ticket (h), plutôt que des
  // décalages fixes depuis le haut : topPad/ligneHauteur reprennent les proportions de l'ancien calcul
  // (étiquette à +70, première ligne d'accroche à +118, soit un pas de 48px) pour le même rendu visuel
  // quand le texte tient en une ligne, mais le bloc entier se recentre si l'accroche s'étend sur 2 lignes.
  const largeurTexteDispo = x + w - curseurX - 30;
  ctx.font = 'bold 44px Fraunces';
  const lignesAppel = carteWrap(ctx, texteAppel, largeurTexteDispo);
  const topPad = 30;
  const ligneHauteur = 48;
  const hauteurBloc = topPad + (1 + lignesAppel.length) * ligneHauteur;
  const yBlocHaut = y + (h - hauteurBloc) / 2;

  ctx.fillStyle = 'rgb(170, 210, 200)';
  ctx.font = '28px Inter';
  const yEtiquette = yBlocHaut + topPad;
  ctx.fillText(etiquette, curseurX, yEtiquette);

  ctx.fillStyle = CARTE_CREME;
  ctx.font = 'bold 44px Fraunces';
  carteDessinerTexteMultiligne(ctx, texteAppel, curseurX, yEtiquette + ligneHauteur, largeurTexteDispo, ligneHauteur);

  ctx.restore();
}

// Compose la carte complète pour un format donné et renvoie son Buffer, au format le plus léger possible
// (JPEG qualité ~88, ou PNG si plus léger que 500 Ko — voir précision #3 : connexions faibles).
async function genererImageCarteBienvenue(shopName, qrData, lang, format) {
  const hauteur = CARTE_FORMATS[format] || CARTE_FORMATS.statut;
  const estStatut = hauteur === CARTE_FORMATS.statut;
  const largeur = CARTE_LARGEUR;
  const texte = CARTE_TEXTES[lang === 'en' ? 'en' : 'fr'];
  const haut = estStatut ? 150 : 70;
  // Format statut : ~200px réservés en bas (zone couverte par l'interface du statut WhatsApp), le reste
  // de la hauteur se répartit au-dessus via le centrage du mini-reçu ci-dessous.
  const bas = estStatut ? 200 : 60;

  const canvas = createCanvas(largeur, hauteur);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(obtenirFondCarteBienvenue(hauteur), 0, 0);

  carteDessinerLogoMarque(ctx, 70, haut);

  ctx.textAlign = 'right';
  ctx.fillStyle = CARTE_VERT_FONCE;
  ctx.font = 'bold 26px Inter';
  ctx.fillText(texte.accroche, largeur - 70, haut + 38);
  ctx.textAlign = 'left';

  const y0 = haut + 160 + (estStatut ? 110 : 0);
  const titre = genererTitreCarteBienvenue(shopName, lang);
  const maxLignesTitre = estStatut ? 4 : 3;
  const tailleTitreIdeale = carteChoisirTaillePolice(ctx, titre, largeur - 140, maxLignesTitre, estStatut ? 96 : 84, 52);

  // Mesure (sans rien dessiner) où se termine le sous-titre pour une taille de titre donnée — sert à la
  // boucle ci-dessous, qui ne réduit le titre qu'en dernier recours.
  function mesurerFinSousTitre(taille) {
    ctx.font = `bold ${taille}px Fraunces`;
    const nbLignesTitre = carteWrap(ctx, titre, largeur - 140).length;
    let yy = y0 + nbLignesTitre * Math.round(taille * 1.04);
    ctx.font = 'italic 52px Fraunces';
    const nbLignesSousTitre = carteWrap(ctx, texte.sousTitre, largeur - 160).length;
    return yy + 10 + nbLignesSousTitre * Math.round(52 * 1.12);
  }

  const initiales = deriverInitialesCarteBienvenue(shopName);
  const angleRecu = 5 * Math.PI / 180;
  const LARGEUR_RECU_DEFAUT = 660; // échelle 1,1
  const LARGEUR_RECU_MIN = 540;    // échelle 0,9 : jamais en dessous (le titre rétrécit si ça ne suffit pas)
  const MARGE_CONTENU_TICKET = 30; // le bas de "MONTANT TOTAL RÉGLÉ" reste au moins 30px au-dessus du ticket
  const BH_DEFAUT = 290;

  const bh = BH_DEFAUT;
  const by = hauteur - bas - bh - 40;

  // Le reçu est volontairement placé derrière le ticket (sa zone blanche vide passe dessous, comme dans
  // le script de référence) : seul le contenu réel (jusqu'au bas de l'encadré total) doit rester visible,
  // avec au moins MARGE_CONTENU_TICKET au-dessus du ticket. Si l'échelle par défaut (1,1) ne laisse pas
  // assez de place pour ça entre le sous-titre et le ticket, elle redescend jusqu'à 0,9 ; en dernier
  // recours seulement, le titre rétrécit pour libérer de la place (jamais le reçu sous 0,9).
  let tailleTitre = tailleTitreIdeale;
  let y, largeurRecu;
  for (let tentative = 0; tentative < 25; tentative++) {
    y = mesurerFinSousTitre(tailleTitre);
    const disponible = by - MARGE_CONTENU_TICKET - y;
    largeurRecu = LARGEUR_RECU_DEFAUT;
    if (carteContenuOffsetMiniRecu(largeurRecu) > disponible) {
      while (largeurRecu > LARGEUR_RECU_MIN && carteContenuOffsetMiniRecu(largeurRecu) > disponible) {
        largeurRecu -= 5;
      }
    }
    if (carteContenuOffsetMiniRecu(largeurRecu) <= disponible || tailleTitre <= 52) break;
    tailleTitre -= 2;
  }
  // Position : un écart naturel de 48px sous le sous-titre quand il y a de la place (le reçu remonte,
  // moins de recouvrement avec le ticket — typiquement le cas en statut) ; sinon, le plus bas possible en
  // respectant MARGE_CONTENU_TICKET (recouvrement réduit au minimum légal — typiquement le cas en post,
  // où l'échelle réduit déjà vers 0,9 dans la boucle ci-dessus avant d'en arriver là). Jamais au-dessus du
  // sous-titre.
  const receiptTopMax = (by - MARGE_CONTENU_TICKET) - carteContenuOffsetMiniRecu(largeurRecu);
  const receiptTop = Math.max(y, Math.min(y + 48, receiptTopMax));

  ctx.font = `bold ${tailleTitre}px Fraunces`;
  ctx.fillStyle = CARTE_VERT_FONCE;
  let yDessin = carteDessinerTexteMultiligne(ctx, titre, 70, y0, largeur - 140, Math.round(tailleTitre * 1.04));
  ctx.font = 'italic 52px Fraunces';
  ctx.fillStyle = CARTE_ENCRE;
  carteDessinerTexteMultiligne(ctx, texte.sousTitre, 70, yDessin + 10, largeur - 160, Math.round(52 * 1.12));

  const recuCanvas = carteDessinerMiniRecu(shopName, initiales, lang, largeurRecu);
  // Bord droit du reçu à 40px du bord de l'image (inchangé) ; centreYRecu place son haut NON pivoté à
  // receiptTop — la rotation se fait ensuite autour de ce centre, donc autour du même point.
  const centreYRecu = receiptTop + recuCanvas.height / 2;
  ctx.save();
  ctx.translate(largeur - 40 - recuCanvas.width / 2, centreYRecu);
  ctx.rotate(angleRecu); // sens horaire (le bord haut descend vers la droite, comme la référence)
  ctx.shadowColor = 'rgba(0, 30, 26, 0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 18;
  ctx.drawImage(recuCanvas, -recuCanvas.width / 2, -recuCanvas.height / 2);
  ctx.restore();

  let qrImage = null;
  if (qrData) {
    try {
      const qrBuffer = await QRCode.toBuffer(qrData, { type: 'png', errorCorrectionLevel: 'M', margin: 0, width: 420, color: { dark: CARTE_VERT_FONCE, light: '#FFFFFFFF' } });
      qrImage = await loadImage(qrBuffer);
    } catch (e) {
      console.error("QR de la carte de bienvenue non généré (carte envoyée sans QR) :", e.message);
    }
  } else {
    console.error("[carte_bienvenue] BOT_WHATSAPP_NUMBER est vide : carte envoyée sans QR de parrainage.");
  }
  carteDessinerTicket(ctx, 70, by, largeur - 140, bh, qrImage, texte.etiquetteQr, texte.appelAction, obtenirFondCarteBienvenue(hauteur));

  const png = canvas.toBuffer('image/png');
  if (png.length <= 500 * 1024) return { buffer: png, mimeType: 'image/png' };
  return { buffer: canvas.toBuffer('image/jpeg', 88), mimeType: 'image/jpeg' };
}

// Génère et envoie la carte à un destinataire donné, sans jamais toucher welcome_card_sent_at — c'est à
// l'appelant de gérer ce garde-fou. Partagé par l'envoi réel (envoyerCarteBienvenue, ci-dessous) et par
// la commande de test CARTE <numéro>, qui ne doit jamais marquer un vrai vendeur comme déjà servi.
// forcerLibre : à passer uniquement quand l'appelant sait avec certitude que le destinataire vient
// d'écrire (ex. juste après son inscription — voir envoyerCarteBienvenue depuis approuverVendeur) ;
// jamais pour l'envoi en masse (CARTE) ni la commande de test CARTE <numéro>, qui doivent pouvoir
// emprunter le vrai chemin modèle si la fenêtre est réellement fermée.
async function genererEtEnvoyerCarteBienvenue(phone, destinataireUser, phoneId, forcerLibre) {
  const lang = destinataireUser.language === 'en' ? 'en' : 'fr';
  const qrData = BOT_WHATSAPP_NUMBER ? `https://wa.me/${BOT_WHATSAPP_NUMBER}?text=PARRAIN%20${phone}` : null;
  const { buffer, mimeType } = await genererImageCarteBienvenue(destinataireUser.shop_name, qrData, lang, CARTE_FORMAT_DEFAUT);

  const mediaRes = await uploaderMediaWhatsApp(buffer, mimeType, phoneId);
  if (!mediaRes || !mediaRes.data || !mediaRes.data.id) {
    console.error(`[carte_bienvenue] échec de téléversement pour ${masquerNumeroPawaPay(phone)}`);
    return false;
  }

  const lienParrainage = qrData || `https://wa.me/${BOT_WHATSAPP_NUMBER}?text=PARRAIN%20${phone}`;
  const succesImage = await envoyerNotificationFiable(phone, destinataireUser, {
    cleTexte: 'welcome_card_caption',
    remplacements: [
      ['{boutique}', destinataireUser.shop_name || ''],
      ['{quota}', QUOTA_DEFAUT_APPROBATION],
      ['{lien}', lienParrainage]
    ],
    nomModele: TEMPLATE_CARTE_BIENVENUE,
    parametresModele: [destinataireUser.first_name || destinataireUser.shop_name || '', lienParrainage, REFERRAL_BONUS_PARRAIN],
    imageMediaId: mediaRes.data.id,
    forcerLibre
  }, phoneId);

  // Second message (bonus/aide/"On est ensemble.") : seulement si l'image est partie en message libre.
  // Hors fenêtre de 24h, envoyerNotificationFiable est passée par le modèle Meta pour l'image — on ne peut
  // pas enchaîner un message libre derrière un modèle quand la fenêtre est fermée (non livrable), et il
  // n'existe pas de modèle approuvé pour ce second texte. Reproduit ici le même test que
  // envoyerNotificationFiable (TEMPLATES_ENABLED + last_inbound_at + forcerLibre) faute d'un moyen de
  // connaître après coup quel chemin elle a emprunté.
  if (succesImage) {
    let dansLaFenetre = true;
    if (TEMPLATES_ENABLED && !forcerLibre) {
      const { data: d } = await supabase.from('users').select('last_inbound_at').eq('phone_number', phone).single();
      dansLaFenetre = !!(d && d.last_inbound_at && (Date.now() - new Date(d.last_inbound_at).getTime()) < 23 * 60 * 60 * 1000);
    }
    if (dansLaFenetre) {
      await envoyerTexte(phone, t(destinataireUser, 'welcome_card_message_vendeur').replace('{bonusParrain}', REFERRAL_BONUS_PARRAIN), phoneId);
    }
  }

  return succesImage;
}

// Point d'entrée : génère la carte et l'envoie via envoyerNotificationFiable (message libre + image si la
// fenêtre de 24h est ouverte, modèle Meta avec image en en-tête sinon). N'écrit welcome_card_sent_at
// qu'après un envoi réussi, et ne renvoie jamais la carte à un compte qui l'a déjà reçue (précision #2 et #4).
//
// Non bloquant par construction (try/catch interne) : un échec (police manquante, Meta indisponible) ne
// doit jamais empêcher le vendeur de recevoir son message de bienvenue et son menu habituels.
async function envoyerCarteBienvenue(phone, user, phoneId, forcerLibre) {
  try {
    if (user.welcome_card_sent_at) return false;
    const succes = await genererEtEnvoyerCarteBienvenue(phone, user, phoneId, forcerLibre);
    if (succes) {
      await supabase.from('users').update({ welcome_card_sent_at: new Date().toISOString() }).eq('phone_number', phone);
    }
    return succes;
  } catch (err) {
    console.error(`[carte_bienvenue] échec non bloquant pour ${masquerNumeroPawaPay(phone)} :`, err.response ? err.response.data : err.message);
    return false;
  }
}

// ==========================================
// ROUTER DE CONVERSATION ET GESTION DU BOT
// ==========================================

async function traiterMessageEntrant(phone, text, interactiveId, phoneId, imageId, referral) {
  // Identifiant de la pub Click-to-WhatsApp à l'origine du premier message (jamais pour un post organique,
  // source_type === 'post') — capturé seulement au tout début de l'inscription (voir plus bas).
  const adSourceId = (referral && referral.source_type === 'ad' && referral.source_id) ? referral.source_id : null;

  const textUpper = text ? text.toUpperCase().trim() : '';

  // ------------------------------------------
  // MODULE ADMINISTRATEUR
  // ------------------------------------------
  if (phone === ADMIN_PHONE) {
if (interactiveId && interactiveId.startsWith('unblock_')) {
  const targetPhone = interactiveId.replace('unblock_', '');
  const { data: maj } = await supabase.from('users').update({ is_approved: true }).eq('phone_number', targetPhone).select();
  if (!maj || maj.length === 0) {
    return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${targetPhone}.`, phoneId);
  }
  return await envoyerTexte(phone, `Compte ${targetPhone} débloqué.`, phoneId);
}

    if (interactiveId && interactiveId.startsWith('block_')) {
      const targetPhone = interactiveId.replace('block_', '');
      const { data: maj } = await supabase.from('users').update({ is_approved: false }).eq('phone_number', targetPhone).select();
      if (!maj || maj.length === 0) {
        return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${targetPhone}.`, phoneId);
      }
      return await envoyerTexte(phone, `Compte ${targetPhone} bloqué.`, phoneId);
    }

    if (interactiveId && interactiveId.startsWith('recharge_')) {
      const reqId = interactiveId.replace('recharge_', '');
      const { data: reqData } = await supabase.from('recharge_requests').select('*').eq('id', reqId).single();
      if (!reqData || reqData.status !== 'pending') {
        return await envoyerTexte(phone, "Demande introuvable ou déjà traitée.", phoneId);
      }
      const creditsCalcules = Math.round(reqData.amount / TARIF_REF_FCFA);

      await supabase.from('conversations').upsert({
        phone_number: phone,
        step: 'CONFIRM_RECHARGE',
        data: { request_id: reqData.id, target_phone: reqData.phone_number, credits: creditsCalcules }
      });

      return await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: `*${reqData.payer_name || 'Sans nom'}* : ${reqData.amount.toLocaleString('fr-FR')} FCFA\nVendeur : ${reqData.phone_number}\n\nSoit environ *${creditsCalcules} reçus* (à ${TARIF_REF_FCFA} FCFA le reçu)` },
            action: { buttons: [{ type: 'reply', reply: { id: 'confirm_recharge', title: `Créditer ${creditsCalcules}` } }] }
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
      );
    }
    if (interactiveId === 'confirm_credits_mensuels') {
      const { data: adminConv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();
      if (adminConv && adminConv.step === 'CONFIRM_CREDITS_MENSUELS') {
        const { currentMonth, phones } = adminConv.data;
        await executerCreditsMensuels(currentMonth, phones, phoneId);
        await supabase.from('conversations').delete().eq('phone_number', phone);
        return await envoyerTexte(phone, `${phones.length} vendeurs crédités pour ${currentMonth}.`, phoneId);
      }
    }

    if (interactiveId === 'confirm_carte_bienvenue') {
      const { data: adminConv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();
      if (adminConv && adminConv.step === 'CONFIRM_CARTE_BIENVENUE') {
        const { phones } = adminConv.data;
        await supabase.from('conversations').delete().eq('phone_number', phone);
        const envoyees = await executerEnvoiCartesBienvenue(phones, phoneId);
        return await envoyerTexte(phone, `${envoyees} carte(s) de bienvenue envoyée(s) sur ${phones.length} vendeur(s) ciblé(s).`, phoneId);
      }
    }

    if (interactiveId === 'confirm_recharge') {
      const { data: adminConv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();
      if (adminConv && adminConv.step === 'CONFIRM_RECHARGE') {
        const { request_id, target_phone, credits } = adminConv.data;
        await supabase.from('recharge_requests').update({ status: 'done', validated_at: new Date().toISOString() }).eq('id', request_id);
        const { data: u } = await supabase.from('users').select('*').eq('phone_number', target_phone).single();
        const newQ = (u.receipt_quota || 0) + credits;
        await supabase.from('users').update({ receipt_quota: newQ }).eq('phone_number', target_phone);
        await supabase.from('conversations').delete().eq('phone_number', phone);

        await envoyerNotificationFiable(target_phone, u, {
          cleTexte: 'recharge_success',
          remplacements: [['{quota}', credits], ['{total}', newQ]],
          nomModele: TEMPLATE_RECHARGE_CONFIRMEE,
          parametresModele: [u.first_name || u.shop_name || '', credits, formaterSolde(newQ, u.language === 'en' ? 'en' : 'fr')]
        }, phoneId);
        return await envoyerTexte(phone, `Recharge confirmée. Nouveau solde : ${newQ}.`, phoneId);
      }
    }
    if (textUpper === 'ADMIN' || textUpper === 'DASHBOARD') {
      const { count: totalUsers } = await supabase.from('users').select('*', { count: 'exact', head: true });
      const { count: pendingUsers } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_approved', false);
      const { count: totalProducts } = await supabase.from('products').select('*', { count: 'exact', head: true });

      const adminMsg =
        `*Tableau de bord B-Ticket*\n\n` +
        `Commerçants inscrits : *${totalUsers || 0}*\n` +
        `Comptes bloqués : *${pendingUsers || 0}*\n` +
        `Articles au catalogue : *${totalProducts || 0}*\n\n` +
        `*Commandes*\n` +
        `- *ATTENTE* : comptes bloqués et recharges à traiter\n` +
        `- *CREDITS* : distribuer les 15 reçus gratuits du mois\n` +
        `- *RECHARGE <numéro> <quota>* : ajouter des reçus\n` +
        `- *BLOQUER <numéro>* / *DEBLOQUER <numéro>* : suspendre ou réactiver\n` +
        `- *RAPPORT* : rapport hebdomadaire\n` +
        `- *PARRAINAGES* : vue d'ensemble du parrainage\n` +
        `- *CARTE* : envoyer la carte de bienvenue aux vendeurs qui ne l'ont pas encore reçue`;

      return await envoyerTexte(phone, adminMsg, phoneId);
    }

    if (textUpper === 'RAPPORT') {
      const depuis = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const { count: nouveauxInscrits } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', depuis);

      const { data: ventesSemaine } = await supabase
        .from('sales')
        .select('user_id')
        .gte('created_at', depuis);

      const ventesParVendeur = {};
      (ventesSemaine || []).forEach(v => {
        ventesParVendeur[v.user_id] = (ventesParVendeur[v.user_id] || 0) + 1;
      });
      const vendeursActifs = Object.values(ventesParVendeur).filter(n => n >= 5).length;
      const totalRecus = (ventesSemaine || []).length;

      const { count: vendeursAZero } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })
        .eq('is_approved', true)
        .eq('receipt_quota', 0);

      const { data: rechargesSemaine } = await supabase
        .from('recharge_payments')
        .select('pack_credits, amount, phone_number')
        .eq('status', 'completed')
        .gte('credited_at', depuis);

      const { data: rechargesManuellesSemaine } = await supabase
        .from('recharge_requests')
        .select('amount, phone_number')
        .eq('status', 'done')
        .gte('validated_at', depuis);

      const parPack = {};
      let montantTotal = 0;
      const vendeursPayeurs = new Set();
      (rechargesSemaine || []).forEach(r => {
        montantTotal += Number(r.amount || 0);
        parPack[r.pack_credits] = (parPack[r.pack_credits] || 0) + 1;
        vendeursPayeurs.add(r.phone_number);
      });
      let montantManuel = 0;
      (rechargesManuellesSemaine || []).forEach(r => {
        montantManuel += Number(r.amount || 0);
        vendeursPayeurs.add(r.phone_number);
      });
      const repartition = Object.keys(parPack)
        .sort((a, b) => Number(a) - Number(b))
        .map(pack => `- ${pack} reçus : ${parPack[pack]}`)
        .join('\n');

      const statsParrainage = await calculerStatsParrainage();
      const activation = await calculerTauxActivation();
      const statsPub = await calculerStatsPub(depuis);

      const rapportMsg =
        `RAPPORT HEBDOMADAIRE (7 derniers jours)\n\n` +
        `1. Nouveaux inscrits : ${nouveauxInscrits || 0}\n` +
        `2. Vendeurs actifs (5 reçus ou plus) : ${vendeursActifs}\n` +
        `3. Reçus générés : ${totalRecus}\n` +
        `4. Vendeurs à 0 reçu (solde actuel) : ${vendeursAZero || 0}\n` +
        `5. Recharges pawaPay payées : ${(rechargesSemaine || []).length} pour ${montantTotal.toLocaleString('fr-FR')} FCFA` +
        (repartition ? `\n${repartition}` : '') + `\n` +
        `   Recharges manuelles validées : ${(rechargesManuellesSemaine || []).length} pour ${montantManuel.toLocaleString('fr-FR')} FCFA\n` +
        `   Vendeurs distincts ayant payé : ${vendeursPayeurs.size}\n` +
        `6. Parrainage : ${statsParrainage.nouveauxFilleulsSemaine} nouveau(x) filleul(s), ${statsParrainage.recompensesSemaineActifs} récompensé(s), ${statsParrainage.recusOffertsSemaine} reçus offerts\n` +
        `7. Vendeurs ayant émis au moins 1 reçu : ${activation.vendeursActivesCount} sur ${activation.totalInscrits} inscrits (${activation.pourcentage} %)\n` +
        `8. Publicité : ${statsPub.inscritsPub} inscrit(s) par pub, ${statsPub.activesPub} activé(s)`;

      return await envoyerTexte(phone, rapportMsg, phoneId);
    }

    if (textUpper === 'PARRAINAGES') {
      const stats = await calculerStatsParrainage();

      // Limite volontaire de 1024 caractères : si dépassée, on réduit la liste des derniers filleuls
      // (la section la plus compressible, sans perte d'information sur les totaux ni le top 5) jusqu'à
      // tenir dans la limite, au besoin jusqu'à la supprimer entièrement.
      let limiteDerniersFilleuls = stats.derniersFilleuls.length;
      let msg = construireMessageParrainages(stats, limiteDerniersFilleuls);
      while (msg.length > 1024 && limiteDerniersFilleuls > 0) {
        limiteDerniersFilleuls -= 1;
        msg = construireMessageParrainages(stats, limiteDerniersFilleuls);
      }

      return await envoyerTexte(phone, msg, phoneId);
    }

    if (textUpper === 'CREDITS') {
  const { currentMonth, count, phones } = await previsualiserCreditsMensuels();
  if (count === 0) {
    return await envoyerTexte(phone, `Tout le monde a déjà été crédité pour ${currentMonth}.`, phoneId);
  }
  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'CONFIRM_CREDITS_MENSUELS',
    data: { currentMonth, phones }
  });
  return await axios.post(
    `https://graph.facebook.com/v18.0/${phoneId}/messages`,
    {
      messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: `*Crédit mensuel gratuit* (${currentMonth})\n${count} vendeurs vont recevoir +15 reçus.` },
        action: { buttons: [{ type: 'reply', reply: { id: 'confirm_credits_mensuels', title: `Créditer les ${count}` } }] }
      }
    },
    { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
  );
}

    // CARTE <numéro> : envoi ciblé à un seul compte, sans confirmation et sans jamais toucher
    // welcome_card_sent_at (même si ce numéro est un vrai vendeur déjà servi ou non) — pour tester le
    // modèle Meta sans rien abîmer en base, et pouvoir rejouer le test autant de fois que nécessaire.
    const carteCibleMatch = text && text.match(/^CARTE\s+(\d{8,15})/i);
    if (carteCibleMatch) {
      const cartePhoneCible = carteCibleMatch[1];
      const { data: carteUserCible } = await supabase.from('users').select('*').eq('phone_number', cartePhoneCible).single();
      if (!carteUserCible) {
        return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${cartePhoneCible}.`, phoneId);
      }
      try {
        const ok = await genererEtEnvoyerCarteBienvenue(cartePhoneCible, carteUserCible, phoneId);
        return await envoyerTexte(phone, ok ? `Carte envoyée (test) à ${cartePhoneCible}.` : `Échec de l'envoi test à ${cartePhoneCible}.`, phoneId);
      } catch (err) {
        console.error(`[carte_bienvenue_test] échec pour ${masquerNumeroPawaPay(cartePhoneCible)} :`, err.response ? err.response.data : err.message);
        return await envoyerTexte(phone, `Échec de l'envoi test à ${cartePhoneCible}.`, phoneId);
      }
    }

    if (textUpper === 'CARTE') {
      const { count, phones } = await previsualiserCarteBienvenue();
      if (count === 0) {
        return await envoyerTexte(phone, "Tous les vendeurs actifs ont déjà reçu leur carte de bienvenue.", phoneId);
      }
      await supabase.from('conversations').upsert({
        phone_number: phone,
        step: 'CONFIRM_CARTE_BIENVENUE',
        data: { phones }
      });
      return await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: `*Carte de bienvenue*\n${count} vendeur(s) vont la recevoir (envoi un par un, ça peut prendre un moment).` },
            action: { buttons: [{ type: 'reply', reply: { id: 'confirm_carte_bienvenue', title: `Envoyer aux ${count}` } }] }
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
      );
    }

    if (textUpper === 'ATTENTE') {
      return await envoyerListeAttente(phone, phoneId);
    }

    if (textUpper.startsWith('RECHARGE')) {
      const parts = text.split(' ');
      if (parts.length >= 3) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const addQuota = parseInt(parts[2], 10);
        if (!isNaN(addQuota)) {
          const { data: u } = await supabase.from('users').select('*').eq('phone_number', targetPhone).single();
          if (u) {
            const newQ = (u.receipt_quota || 0) + addQuota;
            await supabase.from('users').update({ receipt_quota: newQ }).eq('phone_number', targetPhone);
            const rechargeText = t(u, 'recharge_success').replace('{quota}', addQuota).replace('{total}', newQ);
            await envoyerTexte(targetPhone, rechargeText, phoneId);
            return await envoyerTexte(phone, `Recharge effectuée pour ${targetPhone} : +${addQuota}. Nouveau total : ${newQ}.`, phoneId);
          }
          return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${targetPhone}.`, phoneId);
        }
      }
    }

    if (textUpper.startsWith('BLOQUER')) {
      const parts = text.split(' ');
      if (parts.length >= 2) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const { data: maj } = await supabase.from('users').update({ is_approved: false }).eq('phone_number', targetPhone).select();
        if (!maj || maj.length === 0) {
          return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${targetPhone}.`, phoneId);
        }
        return await envoyerTexte(phone, `Compte ${targetPhone} bloqué.`, phoneId);
      }
    }

    if (textUpper.startsWith('DEBLOQUER') || textUpper.startsWith('VALIDER')) {
      // VALIDER est un alias de DEBLOQUER (le quota éventuellement passé en 2e argument est ignoré).
      const parts = text.split(' ');
      if (parts.length >= 2) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const { data: maj } = await supabase.from('users').update({ is_approved: true }).eq('phone_number', targetPhone).select();
        if (!maj || maj.length === 0) {
          return await envoyerTexte(phone, `Aucun vendeur trouvé avec le numéro ${targetPhone}.`, phoneId);
        }
        return await envoyerTexte(phone, `Compte ${targetPhone} débloqué.`, phoneId);
      }
    }
  }
  // ------------------------------------------
  // CHARGEMENT PROFIL UTILISATEUR + CONVERSATION
  // ------------------------------------------
  let { data: user } = await supabase.from('users').select('*').eq('phone_number', phone).single();
  const { data: conv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();

  // Contrôle is_approved tout en haut, avant tout traitement (texte, bouton, liste, image) et avant tout
  // bloc conv.step ou le Mode Express : un compte bloqué ne doit jamais atteindre une autre logique,
  // quel que soit son état de conversation.
  if (user && !user.is_approved) {
    return await envoyerTexte(phone, messageCompteSuspendu(user), phoneId);
  }

  // --- Détection du lien de parrainage, AVANT toute autre logique ---
  const parrainMatch = text && text.match(/^PARRAIN\s+(\d{8,15})/i);
  if (parrainMatch) {
    if (user) {
      return await envoyerTexte(phone,
        t(user, 'referral_already_registered'),
        phoneId);
    }
    if (parrainMatch[1] === phone) {
      return await envoyerTexte(phone, "Tu ne peux pas utiliser ton propre lien de parrainage 😉\n_You can't use your own referral link._", phoneId);
    }
    await supabase.from('conversations').upsert({
      phone_number: phone,
      step: 'ONBOARDING_FIRST_NAME',
      data: { referred_by: parrainMatch[1], ad_source_id: adSourceId }
    });
    return await envoyerTexte(phone, MESSAGE_BIENVENUE_PRENOM, phoneId);
  }

  // ⬇️ NOUVEAU : réception d'une image pendant AWAITING_LOGO — à placer juste après le chargement de conv
  if (imageId && conv && conv.step === 'AWAITING_LOGO') {
    await supabase.from('conversations').delete().eq('phone_number', phone);
    try {
      const mediaInfo = await axios.get(`https://graph.facebook.com/v18.0/${imageId}`,
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` } });
      const mediaRes = await axios.get(mediaInfo.data.url,
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` }, responseType: 'arraybuffer' });
      const buffer = Buffer.from(mediaRes.data);
      const logoUrl = await sauvegarderLogo(phone, buffer, mediaInfo.data.mime_type);

      if (logoUrl) {
        await supabase.from('users').update({ logo_url: logoUrl }).eq('phone_number', phone);
        return await envoyerTexte(phone, t(user, 'logo_saved'), phoneId);
      }
      return await envoyerTexte(phone, t(user, 'logo_save_error'), phoneId);
    } catch (err) {
      console.error("Erreur traitement logo:", err.response?.data || err.message);
      return await envoyerTexte(phone, t(user, 'logo_fetch_error'), phoneId);
    }
  }
  // ⬆️ FIN NOUVEAU

  if (!user) {
    if (!conv) {
      await supabase.from('conversations').upsert({
        phone_number: phone,
        step: 'ONBOARDING_FIRST_NAME',
        data: { ad_source_id: adSourceId }
      });
      return await envoyerTexte(phone, MESSAGE_BIENVENUE_PRENOM, phoneId);
    }

    // Reconnaissance de la langue aux étapes prénom/boutique uniquement — jamais "lang" seul (peut être un
    // prénom), jamais MENU/AIDE/etc. (pour ne pas empêcher un prénom ou un nom de boutique qui leur ressemble).
    if (text && ['language', 'langue', '/lang'].includes(text.toLowerCase().trim()) &&
        (conv.step === 'ONBOARDING_FIRST_NAME' || conv.step === 'ONBOARDING_SHOP_NAME')) {
      const newLang = (conv.data && conv.data.language) === 'en' ? 'fr' : 'en';
      const newData = { ...conv.data, language: newLang };
      await supabase.from('conversations').update({ data: newData }).eq('phone_number', phone);
      if (conv.step === 'ONBOARDING_FIRST_NAME') {
        return await envoyerTexte(phone, t({ language: newLang }, 'onboarding_first_name_question'), phoneId);
      }
      return await envoyerTexte(phone, t({ language: newLang }, 'onboarding_shop_name_question').replace('{prenom}', newData.first_name || ''), phoneId);
    }

    if (conv.step === 'ONBOARDING_FIRST_NAME') {
      const lang = (conv.data && conv.data.language) || 'fr';
      await supabase.from('conversations').update({
        step: 'ONBOARDING_SHOP_NAME',
        data: { ...conv.data, first_name: text.trim() }
      }).eq('phone_number', phone);
      return await envoyerTexte(phone, t({ language: lang }, 'onboarding_shop_name_question').replace('{prenom}', text.trim()), phoneId);
    }

    if (conv.step === 'ONBOARDING_SHOP_NAME') {
      await finaliserInscriptionVendeur(phone, conv.data.first_name, text.trim(), conv.data.referred_by, phoneId, conv.data.language, conv.data.ad_source_id);
      return;
    }

    // Conversations restées sur d'anciennes étapes d'onboarding supprimées (ONBOARDING_CATALOG,
    // ONBOARDING_LOGO) : prénom et boutique étaient déjà connus à ce stade, on finalise directement
    // au lieu de perdre cette saisie en relançant depuis zéro.
    if ((conv.step === 'ONBOARDING_CATALOG' || conv.step === 'ONBOARDING_LOGO') && conv.data && conv.data.first_name && conv.data.shop_name) {
      await finaliserInscriptionVendeur(phone, conv.data.first_name, conv.data.shop_name, conv.data.referred_by, phoneId, conv.data.language, conv.data.ad_source_id);
      return;
    }

    // Cas de repli : conv existe mais avec un step inconnu (ou données incomplètes) — on relance proprement
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerTexte(phone, MESSAGE_BIENVENUE_PRENOM, phoneId);
  }

  // Nouveau prénom / nouvelle boutique saisis depuis PROFIL — vérifiés avant tout raccourci de commande
  // générique (logo/langue/menu/aide/...), pour qu'un mot réservé tapé ici soit bien refusé par
  // validerNouveauProfil plutôt que de faire sortir la conversation de cette étape.
  if (conv && conv.step === 'EDIT_PROFILE_FIRST_NAME' && text) {
    const r = validerNouveauProfil(text);
    if (!r.valide) {
      return await envoyerTexte(phone, t(user, 'edit_profile_invalid'), phoneId);
    }
    await supabase.from('users').update({ first_name: r.valeur }).eq('phone_number', user.phone_number);
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerTexte(phone, t(user, 'edit_profile_first_name_saved').replace('{valeur}', r.valeur), phoneId);
  }

  if (conv && conv.step === 'EDIT_PROFILE_SHOP_NAME' && text) {
    const r = validerNouveauProfil(text);
    if (!r.valide) {
      return await envoyerTexte(phone, t(user, r.tropLong ? 'edit_profile_shop_name_too_long' : 'edit_profile_invalid'), phoneId);
    }
    await supabase.from('users').update({ shop_name: r.valeur }).eq('phone_number', user.phone_number);
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerTexte(phone, t(user, 'edit_profile_shop_name_saved').replace('{valeur}', r.valeur), phoneId);
  }

  if (text && text.toLowerCase().trim() === 'logo') {
    await supabase.from('conversations').upsert({ phone_number: phone, step: 'AWAITING_LOGO' });
    return await envoyerTexte(phone, t(user, 'logo_request'), phoneId);
  }

  if (text && ['profil', 'profile'].includes(text.toLowerCase().trim())) {
    if (conv && ETAPES_VENTE_EN_COURS.includes(conv.step)) {
      return await envoyerTexte(phone, t(user, 'cart_guard'), phoneId);
    }
    return await envoyerProfilVendeur(phone, user, phoneId);
  }

  // ------------------------------------------
  // CLIC SUR LES BOUTONS INTERACTIFS
  // ------------------------------------------
  if (interactiveId) {
    if (interactiveId === 'btn_validate_recu') {
      if (conv && conv.step === 'CONFIRM_SALE') {
        const { items, client_name } = conv.data;
        await supabase.from('conversations').delete().eq('phone_number', phone);
        return await genererEtEnvoyerRecu(phone, user, items, client_name, phoneId);
      }
    }

    if (interactiveId === 'btn_edit_sale') {
      if (conv && conv.step === 'CONFIRM_SALE') {
        return await ouvrirEditionVente(phone, user, conv.data.items, conv.data.client_name, phoneId);
      }
    }

    if (interactiveId === 'edit_client') {
      if (conv && conv.step === 'EDIT_SALE_MENU') {
        await supabase.from('conversations').update({
          step: 'EDIT_SALE_CLIENT_NAME',
          data: { items: conv.data.items, client_name: conv.data.client_name }
        }).eq('phone_number', phone);
        return await envoyerTexte(phone, t(user, 'edit_client_name_prompt'), phoneId);
      }
    }

    if (interactiveId.startsWith('edit_item_')) {
      const suffixe = interactiveId.replace('edit_item_', '');
      if (conv && conv.step === 'EDIT_SALE_MENU' && conv.data && Array.isArray(conv.data.items) && /^\d+$/.test(suffixe)) {
        const index = parseInt(suffixe, 10);
        const item = conv.data.items[index];
        if (item) {
          await supabase.from('conversations').update({
            step: 'EDIT_SALE_ITEM_ACTION',
            data: { items: conv.data.items, client_name: conv.data.client_name, edit_item_index: index }
          }).eq('phone_number', phone);
          return await envoyerActionsArticleEdition(phone, user, item, phoneId);
        }
      }
      // suite des actions sur un article précis (Qté/prix, Retirer, Retour), traitée plus bas
    }

    if (interactiveId === 'edit_add_item') {
      if (conv && conv.step === 'EDIT_SALE_MENU') {
        const convPourCatalogue = {
          data: { items: conv.data.items, cible: { mode: 'append_to_summary' }, client_name: conv.data.client_name }
        };
        return await ouvrirCatalogueVendeur(phone, user, convPourCatalogue, phoneId);
      }
    }

    if (interactiveId.startsWith('edit_page_')) {
      if (conv && conv.step === 'EDIT_SALE_MENU' && conv.data && Array.isArray(conv.data.items)) {
        const page = parseInt(interactiveId.replace('edit_page_', ''), 10) || 0;
        return await ouvrirEditionVente(phone, user, conv.data.items, conv.data.client_name, phoneId, page);
      }
    }

    if (interactiveId === 'edit_item_qtyprice') {
      if (conv && conv.step === 'EDIT_SALE_ITEM_ACTION' && conv.data && typeof conv.data.edit_item_index === 'number') {
        const item = conv.data.items[conv.data.edit_item_index];
        if (item) {
          const prixUnitaire = Math.round(Number(item.total_price || 0) / Math.max(1, Number(item.qty || 1)));
          const prodRef = { id: item.product_id || null, name: item.name, price: prixUnitaire };
          await supabase.from('conversations').update({
            step: 'NEGOTIATE_PRICE',
            data: {
              items: conv.data.items,
              current_product: prodRef,
              cible: { mode: 'replace', index: conv.data.edit_item_index },
              client_name: conv.data.client_name
            }
          }).eq('phone_number', phone);
          return await envoyerDemandeQuantitePrix(phone, user, prodRef, phoneId);
        }
      }
    }

    if (interactiveId === 'edit_item_remove') {
      if (conv && conv.step === 'EDIT_SALE_ITEM_ACTION' && conv.data && typeof conv.data.edit_item_index === 'number') {
        const items = (conv.data.items || []).slice();
        items.splice(conv.data.edit_item_index, 1);
        if (items.length === 0) {
          await supabase.from('conversations').delete().eq('phone_number', phone);
          await envoyerTexte(phone, t(user, 'edit_item_removed_last'), phoneId);
          return await envoyerMenuPrincipal(phone, user, phoneId);
        }
        return await afficherRecuEbauche(phone, user, items, conv.data.client_name, phoneId);
      }
    }

    if (interactiveId === 'edit_item_back') {
      if (conv && conv.step === 'EDIT_SALE_ITEM_ACTION' && conv.data) {
        return await ouvrirEditionVente(phone, user, conv.data.items, conv.data.client_name, phoneId);
      }
    }

    if (interactiveId === 'btn_cancel_sale') {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      return await envoyerTexte(phone, t(user, 'sale_cancelled'), phoneId);
    }
    if (interactiveId === 'btn_menu_catalog'){
      return await ouvrirCatalogueVendeur(phone, user, conv, phoneId);
    }
    if (interactiveId === 'btn_menu_sales'){
      return await envoyerHistoriqueVentes(phone, user, phoneId);
    }
    if (interactiveId === 'btn_menu_help'){
      return await envoyerAide(phone, user, phoneId);
    }

    if (interactiveId === 'profil_first_name') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'EDIT_PROFILE_FIRST_NAME' });
      return await envoyerTexte(phone, t(user, 'edit_profile_first_name_prompt'), phoneId);
    }

    if (interactiveId === 'profil_shop_name') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'EDIT_PROFILE_SHOP_NAME' });
      return await envoyerTexte(phone, t(user, 'edit_profile_shop_name_prompt'), phoneId);
    }

    if (interactiveId === 'profil_logo') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'AWAITING_LOGO' });
      return await envoyerTexte(phone, t(user, 'logo_request'), phoneId);
    }

    if (interactiveId === 'btn_client_default') {
      if (conv && conv.step === 'ASK_CLIENT_NAME') {
        const items = conv.data.items;
        return await afficherRecuEbauche(phone, user, items, 'Client Comptoir', phoneId);
      }
    }
    if (interactiveId === 'catalog_add') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'ADD_PRODUCTS_BULK' });
      return await envoyerTexte(phone, t(user, 'catalog_add_prompt'), phoneId);
    }

    if (interactiveId === 'btn_add_more') {
      return await ouvrirCatalogueVendeur(phone, user, conv, phoneId);
    }

    if (interactiveId.startsWith('catalog_page_')) {
      const page = parseInt(interactiveId.replace('catalog_page_', ''), 10) || 0;
      return await ouvrirCatalogueVendeur(phone, user, conv, phoneId, page);
    }

    if (interactiveId === 'btn_finish_cart') {
      if (conv && conv.data && conv.data.items && conv.data.items.length > 0) {
        await supabase.from('conversations').upsert({ phone_number: phone, step: 'ASK_CLIENT_NAME', data: conv.data });
        return await envoyerDemandeClient(phone, user, conv, phoneId);
      }
    }

if (interactiveId.startsWith('prod_')) {
  const prodId = interactiveId.replace('prod_', '');
  const { data: prod } = await supabase.from('products').select('*').eq('id', prodId).single();

  if (prod) {
    const existingItems = (conv && conv.data && conv.data.items) ? conv.data.items : [];
    await supabase.from('conversations').upsert({
      phone_number: phone,
      step: 'NEGOTIATE_PRICE',
      data: {
        items: existingItems,
        current_product: prod,
        cible: conv && conv.data && conv.data.cible,
        client_name: conv && conv.data && conv.data.client_name
      }
    });
    return await envoyerDemandeQuantitePrix(phone, user, prod, phoneId);
  }
}

if (interactiveId === 'ambig_qty' || interactiveId === 'ambig_price') {
  if (conv && conv.step === 'NEGOTIATE_PRICE_AMBIGUOUS' && conv.data && conv.data.current_product && conv.data.ambiguous_number) {
    const prod = conv.data.current_product;
    const nombre = conv.data.ambiguous_number;
    const qty = interactiveId === 'ambig_qty' ? nombre : 1;
    const finalPrice = interactiveId === 'ambig_qty' ? prod.price * nombre : nombre;
    return await finaliserAjoutArticle(phone, user, conv, prod, qty, finalPrice, phoneId);
  }
}

if (interactiveId === 'confirm_large_item_yes' || interactiveId === 'confirm_large_item_edit') {
  if (conv && conv.step === 'CONFIRM_LARGE_ITEM' && conv.data && Array.isArray(conv.data.pending_items)) {
    const origin = conv.data.pending_origin;
    const confirme = interactiveId === 'confirm_large_item_yes';

    // Mode Express (une ou plusieurs lignes "Nom, Quantité, Prix" saisies d'un coup)
    if (origin === 'mode_express') {
      if (!confirme) {
        await supabase.from('conversations').delete().eq('phone_number', phone);
        return await envoyerTexte(phone, t(user, 'confirm_large_retry_generic'), phoneId);
      }
      if (!user.receipt_quota || user.receipt_quota <= 0) {
        await supabase.from('conversations').delete().eq('phone_number', phone);
        return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
      }
      await autoSaveProducts(user.phone_number, conv.data.pending_items);
      await supabase.from('conversations').delete().eq('phone_number', phone);
      return await afficherRecuEbauche(phone, user, conv.data.pending_items, conv.data.pending_client_name, phoneId);
    }

    // Sélection groupée depuis le catalogue (plusieurs articles tapés par leur nom)
    if (origin === 'bulk_select') {
      if (!confirme) {
        await supabase.from('conversations').update({
          step: 'CATALOG_BULK_SELECT',
          data: { items: conv.data.pending_existing_items, cible: conv.data.cible, client_name: conv.data.client_name }
        }).eq('phone_number', phone);
        return await envoyerTexte(phone, t(user, 'confirm_large_retry_generic'), phoneId);
      }
      const items = conv.data.pending_full_items;
      if (conv.data.pending_invalid_lines && conv.data.pending_invalid_lines.length > 0) {
        await envoyerTexte(phone, t(user, 'catalog_select_partial').replace('{lignes}', conv.data.pending_invalid_lines.join(', ')), phoneId);
      }
      if (conv.data.cible && conv.data.cible.mode === 'append_to_summary') {
        return await afficherRecuEbauche(phone, user, items, conv.data.client_name, phoneId);
      }
      const panierExistant = (conv.data.pending_existing_items || []).length > 0;
      if (!panierExistant && (!user.receipt_quota || user.receipt_quota <= 0)) {
        return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
      }
      await supabase.from('conversations').update({ step: 'CART_ACTIVE', data: { items } }).eq('phone_number', phone);
      return await envoyerBoutonsCart(phone, user, items, phoneId);
    }

    // Article unique choisi dans le catalogue (comportement historique)
    if (confirme) {
      return await resoudreArticle(phone, user, conv, conv.data.pending_items[0], phoneId);
    }
    const prod = conv.data.current_product;
    await supabase.from('conversations').update({
      step: 'NEGOTIATE_PRICE',
      data: { items: conv.data.items || [], current_product: prod, cible: conv.data.cible, client_name: conv.data.client_name }
    }).eq('phone_number', phone);
    return await envoyerDemandeQuantitePrix(phone, user, prod, phoneId);
  }
}

if (interactiveId.startsWith('pawapay_pack_') && PAWAPAY_ENABLED) {
  const credits = parseInt(interactiveId.replace('pawapay_pack_', ''), 10);
  const pack = PAWAPAY_PACKS.find(p => p.credits === credits);
  if (pack) {
    await demanderNumeroPayeurPawaPay(phone, phoneId, user, pack);
    return;
  }
}

if ((interactiveId === 'pawapay_payer_self' || interactiveId === 'pawapay_payer_other') && PAWAPAY_ENABLED) {
  if (conv && conv.step === 'PAWAPAY_CHOOSE_PAYER' && conv.data && conv.data.pack) {
    const pack = conv.data.pack;

    if (interactiveId === 'pawapay_payer_other') {
      await supabase.from('conversations').update({
        step: 'PAWAPAY_CUSTOM_PAYER_PHONE',
        data: { pack, attempts: 0 }
      }).eq('phone_number', phone);
      return await envoyerTexte(phone,
        t(user, 'pawapay_ask_number'),
        phoneId);
    }

    const payerPhone = normaliserNumeroPaiementPawaPay(user.phone_number);
    if (!payerPhone) {
      await supabase.from('conversations').update({
        step: 'PAWAPAY_CUSTOM_PAYER_PHONE',
        data: { pack, attempts: 0 }
      }).eq('phone_number', phone);
      return await envoyerTexte(phone,
        t(user, 'pawapay_own_number_invalid'),
        phoneId);
    }

    return await demarrerChoixReseauPawaPay(phone, phoneId, user, pack, payerPhone);
  }
}

if (interactiveId === 'pawapay_cancel' && PAWAPAY_ENABLED) {
  await supabase.from('conversations').delete().eq('phone_number', phone);
  return await envoyerMenuPrincipal(phone, user, phoneId);
}

if (interactiveId === 'pawapay_confirm' && PAWAPAY_ENABLED) {
  if (conv && conv.step === 'PAWAPAY_CONFIRM_DEPOSIT' && conv.data && conv.data.pack && conv.data.payerPhone && conv.data.providerCode) {
    return await lancerDepotPawaPayEtRepondre(phone, phoneId, user, conv.data.pack, conv.data.payerPhone, conv.data.providerCode);
  }
}

if ((interactiveId === 'pawapay_mtn' || interactiveId === 'pawapay_orange') && PAWAPAY_ENABLED) {
  if (conv && conv.step === 'PAWAPAY_CHOOSE_NETWORK' && conv.data && conv.data.pack) {
    const pack = conv.data.pack;
    const providerCode = interactiveId === 'pawapay_mtn' ? PAWAPAY_PROVIDERS.MTN : PAWAPAY_PROVIDERS.ORANGE;
    const payerPhone = conv.data.payerPhone || normaliserNumeroPaiementPawaPay(user.phone_number); // sécurité si absent

    return await lancerDepotPawaPayEtRepondre(phone, phoneId, user, pack, payerPhone, providerCode);
  }
}
  }

  // --------------------------------------
  // COMMANDE POUR CHANGER DE LANGUE
  // ---------------------------------------
  if (text && ['/lang', 'langue', 'language', 'lang'].includes(text.toLowerCase().trim())) {
    const newLang = user.language === 'en' ? 'fr' : 'en';
    await supabase.from('users').update({ language: newLang }).eq('phone_number', user.phone_number);
    user.language = newLang;
    return await envoyerTexte(phone, t(user, 'lang_changed'), phoneId);
  }

  if (text && ['vente', 'menu', 'catalogue', 'catalog'].includes(text.toLowerCase().trim())) {
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerMenuPrincipal(phone, user, phoneId);
}
  if (text && ['aide', 'help'].includes(text.toLowerCase().trim())) {
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerAide(phone, user, phoneId);
}
  // ⬇️ ENCORE NOUVEAU : déclencheur de demande de recharge
  if (text && text.toLowerCase().trim() === 'recharge') {
    if (PAWAPAY_ENABLED) {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      try {
        await axios.post(
          `https://graph.facebook.com/v18.0/${phoneId}/messages`,
          {
            messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
            type: 'interactive',
            interactive: {
              type: 'list',
              header: { type: 'text', text: t(user, 'pawapay_list_header') },
              body: { text: t(user, 'pawapay_list_body') },
              action: {
                button: t(user, 'pawapay_list_button'),
                sections: [{
                  title: 'Packs disponibles',
                  rows: PAWAPAY_PACKS.map(p => ({
                    id: `pawapay_pack_${p.credits}`,
                    title: t(user, 'pawapay_pack_row_title').replace('{n}', p.credits),
                    description: t(user, 'pawapay_pack_row_desc').replace('{amount}', p.amount.toLocaleString('fr-FR')).replace('{x}', Math.round(p.amount / p.credits))
                  }))
                }]
              }
            }
          },
          { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
        );
      } catch (err) {
        console.error("Erreur liste packs pawaPay:", err.response ? err.response.data : err.message);
      }
      return;
    }

    if (!ORANGE_MERCHANT_CODE) {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      await envoyerTexte(phone, t(user, 'manual_topup_unavailable') + (SUPPORT_CONTACT ? t(user, 'manual_topup_unavailable_contact').replace('{contact}', SUPPORT_CONTACT) : '.'), phoneId);
      return;
    }

    await envoyerTexte(phone,
      t(user, 'manual_topup_instructions').replace('{code}', ORANGE_MERCHANT_CODE),
      phoneId
    );
    await supabase.from('conversations').upsert({ phone_number: phone, step: 'AWAITING_RECHARGE_PROOF' });
    return;
  }
  // ⬆️ FIN NOUVEAU

  if (text && ['parrainage', 'referral'].includes(text.toLowerCase().trim())) {
    const { count: filleuls } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('referred_by', user.phone_number).eq('is_approved', true);
    const lien = `https://wa.me/${BOT_WHATSAPP_NUMBER}?text=PARRAIN%20${user.phone_number}`;

    await envoyerTexte(phone,
      t(user, 'referral_intro')
        .replace('{n}', filleuls || 0)
        .replace('{bonusParrain}', REFERRAL_BONUS_PARRAIN)
        .replace('{bonusFilleul}', REFERRAL_BONUS_FILLEUL),
      phoneId);

    return await envoyerTexte(phone,
      t(user, 'referral_shareable').replace('{lien}', lien),
      phoneId);
  }
   // ⬇️ NOUVEAU : réception de la quantité / prix négocié
  if (conv && conv.step === 'NEGOTIATE_PRICE' && text) {
    const prod = conv.data.current_product;
    return await traiterSaisieQuantitePrix(phone, user, conv, prod, text, phoneId);
  }

  // Nouveau nom de client saisi depuis "Modifier la vente"
  if (conv && conv.step === 'EDIT_SALE_CLIENT_NAME' && text) {
    return await afficherRecuEbauche(phone, user, conv.data.items, text.trim(), phoneId);
  }

    // ------------------------------------------
  // LOGO EN ATTENTE (commande LOGO, hors onboarding) : PASSER/SKIP sort de l'étape, sinon on attend une photo
  // ------------------------------------------
  if (conv && conv.step === 'AWAITING_LOGO' && text) {
    if (['passer', 'skip'].includes(text.trim().toLowerCase())) {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      await envoyerTexte(phone, t(user, 'logo_skip_confirm'), phoneId);
      return await envoyerMenuPrincipal(phone, user, phoneId);
    }
    return await envoyerTexte(phone, t(user, 'logo_awaiting_prompt_error'), phoneId);
  }

    // ------------------------------------------
  // SAISIE DU NOM DU CLIENT DEPUIS LE MODE CLASSIQUE
  // ------------------------------------------
  if (conv && conv.step === 'ASK_CLIENT_NAME' && text) {
    const items = conv.data.items;
    return await afficherRecuEbauche(phone, user, items, text.trim(), phoneId);
  }
    // Réception de la preuve de recharge
  if (conv && conv.step === 'AWAITING_RECHARGE_PROOF' && text) {
    const parts = text.split(',').map(p => p.trim());
    const payerName = parts.length >= 2 ? parts[0] : null;
    const amountRaw = parts.length >= 2 ? parts[1] : parts[0];
    const amount = parseNombre(amountRaw);

    if (!amount || amount <= 0) {
      return await envoyerTexte(phone, t(user, 'manual_topup_format_error'), phoneId);
    }

    await supabase.from('conversations').delete().eq('phone_number', phone);
    await supabase.from('recharge_requests').insert({ phone_number: phone, payer_name: payerName, amount });
    return await envoyerTexte(phone, t(user, 'manual_topup_sent'), phoneId);
  }
  
  // 4. Ajout d'articles en masse au catalogue
  if (conv && conv.step === 'ADD_PRODUCTS_BULK' && text) {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const items = [];
    const invalidLines = [];
    for (const line of lines) {
      const parts = line.split(',').map(p => p.trim());
      const price = parts.length === 2 ? parseNombre(parts[1]) : NaN;
      if (parts.length === 2 && parts[0] && price > 0) {
        items.push({ user_phone: phone, name: parts[0], price });
      } else {
        invalidLines.push(line);
      }
    }

    if (items.length === 0) {
      return await envoyerTexte(phone, t(user, 'catalog_bulk_fail'), phoneId);
    }

    await supabase.from('products').insert(items);
    await supabase.from('conversations').delete().eq('phone_number', phone);

    let msg = items.length === 1
      ? t(user, 'catalog_bulk_success_one')
      : t(user, 'catalog_bulk_success_many').replace('{n}', items.length);
    if (invalidLines.length > 0) msg += '\n' + t(user, 'catalog_bulk_skipped').replace('{n}', invalidLines.length);
    return await envoyerTexte(phone, msg, phoneId);
  }

  // Sélection groupée d'articles depuis la liste catalogue
  if (conv && conv.step === 'CATALOG_BULK_SELECT' && text && !text.toLowerCase().startsWith('client:')) {
    const existingItems = conv.data && conv.data.items ? conv.data.items : [];
    const { items, invalidLines } = await traiterSelectionGroupee(phone, user, text, existingItems);

    if (items.length === existingItems.length) {
      const { data: sesArticles } = await supabase.from('products').select('name').eq('user_phone', phone).limit(2);
      const exemple = (sesArticles || []).map(a => a.name).join(', ') || t(user, 'catalog_fallback_example');
      return await envoyerTexte(phone,
        t(user, 'catalog_select_fail').replace('{exemple}', exemple),
        phoneId);
    }

    // Contrôle commun (total > 10 000 000 FCFA ou quantité >= 999), uniquement sur les articles nouvellement
    // ajoutés (ne re-questionne jamais ceux déjà présents dans le panier) ; pas d'ambiguïté quantité/prix ici,
    // le nom et la quantité sont toujours saisis explicitement.
    const nouveaux = items.slice(existingItems.length);
    if (nouveaux.some(it => depasseSeuilControle(it.qty, it.total_price))) {
      await supabase.from('conversations').update({
        step: 'CONFIRM_LARGE_ITEM',
        data: {
          pending_origin: 'bulk_select',
          pending_items: nouveaux,
          pending_full_items: items,
          pending_existing_items: existingItems,
          pending_invalid_lines: invalidLines,
          cible: conv.data.cible,
          client_name: conv.data.client_name
        }
      }).eq('phone_number', phone);
      return await envoyerConfirmationGrandeSaisie(phone, user, nouveaux, phoneId);
    }

    if (conv.data && conv.data.cible && conv.data.cible.mode === 'append_to_summary') {
      if (invalidLines.length > 0) {
        await envoyerTexte(phone, t(user, 'catalog_select_partial').replace('{lignes}', invalidLines.join(', ')), phoneId);
      }
      return await afficherRecuEbauche(phone, user, items, conv.data.client_name, phoneId);
    }

    const panierExistant = existingItems.length > 0;
    if (!panierExistant && (!user.receipt_quota || user.receipt_quota <= 0)) {
      return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
    }

    await supabase.from('conversations').update({ step: 'CART_ACTIVE', data: { items } }).eq('phone_number', phone);

    if (invalidLines.length > 0) {
      await envoyerTexte(phone, t(user, 'catalog_select_partial').replace('{lignes}', invalidLines.join(', ')), phoneId);
    }
    return await envoyerBoutonsCart(phone, user, items, phoneId);
  }

  // Numéro payeur pawaPay saisi librement par le vendeur
  if (conv && conv.step === 'PAWAPAY_CUSTOM_PAYER_PHONE' && text && PAWAPAY_ENABLED) {
    const pack = conv.data && conv.data.pack;
    if (!pack) {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      return await envoyerMenuPrincipal(phone, user, phoneId);
    }

    const payerPhone = normaliserNumeroPaiementPawaPay(text);
    if (payerPhone) {
      return await demarrerChoixReseauPawaPay(phone, phoneId, user, pack, payerPhone);
    }

    const attempts = ((conv.data && conv.data.attempts) || 0) + 1;
    if (attempts >= 3) {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      try {
        await axios.post(
          `https://graph.facebook.com/v18.0/${phoneId}/messages`,
          {
            messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
            type: 'interactive',
            interactive: {
              type: 'button',
              body: { text: t(user, 'pawapay_too_many_attempts') },
              action: { buttons: [{ type: 'reply', reply: { id: 'pawapay_cancel', title: t(user, 'btn_cancel') } }] }
            }
          },
          { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
        );
      } catch (err) {
        console.error("Erreur annulation pawaPay:", err.response ? err.response.data : err.message);
      }
      return;
    }

    await supabase.from('conversations').update({
      step: 'PAWAPAY_CUSTOM_PAYER_PHONE',
      data: { pack, attempts }
    }).eq('phone_number', phone);
    return await envoyerTexte(phone,
      t(user, 'pawapay_number_invalid_retry'),
      phoneId);
  }

  // Panier catalogue en cours (CART_ACTIVE) : ne jamais basculer en Mode Express ni effacer la conversation
  if (conv && conv.step === 'CART_ACTIVE' && text && text.includes(',')) {
    await envoyerTexte(phone, t(user, 'cart_guard'), phoneId);
    return await envoyerBoutonsCart(phone, user, conv.data.items, phoneId);
  }

  // ------------------------------------------
  // GESTION DU MODE EXPRESS MULTI-ARTICLES (SÉPARATEUR VIRGULE)
  // ------------------------------------------
  if (text && text.includes(',')) {
    if (conv && conv.step !== 'CONFIRM_SALE') {
      await supabase.from('conversations').delete().eq('phone_number', phone);
    }

    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const items = [];
    let clientName = 'Client Comptoir';

    for (const line of lines) {
      if (line.toLowerCase().startsWith('client:')) {
        clientName = line.substring(7).trim() || 'Client Comptoir';
        continue;
      }

      const parts = line.split(',').map(p => p.trim());
      if (parts.length >= 3) {
        const prodName = parts[0];
        const qty = parseNombre(parts[1]);
        const totalPrice = parseNombre(parts[2]);

        if (prodName && !isNaN(qty) && !isNaN(totalPrice) && qty > 0 && totalPrice > 0) {
          items.push({ name: prodName, qty: qty, total_price: totalPrice });
        }
      }
    }

    if (items.length > 0) {
      // Contrôle commun (total > 10 000 000 FCFA ou quantité >= 999) : pas d'ambiguïté quantité/prix ici,
      // le format "Nom, Quantité, Prix" du Mode Express est toujours explicite.
      if (items.some(it => depasseSeuilControle(it.qty, it.total_price))) {
        await supabase.from('conversations').upsert({
          phone_number: phone,
          step: 'CONFIRM_LARGE_ITEM',
          data: { pending_origin: 'mode_express', pending_items: items, pending_client_name: clientName }
        });
        return await envoyerConfirmationGrandeSaisie(phone, user, items, phoneId);
      }

      if (user.receipt_quota <= 0) {
        return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
      }
      await autoSaveProducts(user.phone_number, items);
      return await afficherRecuEbauche(phone, user, items, clientName, phoneId);
    } else {
      const { data: sesArticles } = await supabase.from('products').select('name').eq('user_phone', phone).limit(2);
      const exemple = (sesArticles || []).map(a => a.name).join(', ');
      return await envoyerTexte(phone,
        t(user, 'express_format_error').replace('{exemple}', exemple || t(user, 'catalog_fallback_example')),
        phoneId);
    }
  }

  // MENU PAR DÉFAUT SI AUCUNE COMMANDE N'EST RECONNUE
  return await envoyerTexte(phone, t(user, 'default_message'), phoneId);
}

// ==========================================
// ROUTES WEBHOOK META WHATSAPP
// ==========================================

// GET : Verification du Webhook
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === WEBHOOK_VERIFY_TOKEN) {
      console.log('WEBHOOK_VERIFIED');
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  } else {
    res.sendStatus(400);
  }
});

// POST : Réception des événements WhatsApp
app.post('/webhook', verifierSignatureMeta, (req, res) => {
  const body = req.body;

  if (body.object === 'whatsapp_business_account') {
    // 1. Envoi immédiat du 200 OK à Meta pour éviter les timeouts et renvois multiples
    res.status(200).send('EVENT_RECEIVED');

    // 2. Traitement asynchrone en arrière-plan
    if (
      body.entry &&
      body.entry[0].changes &&
      body.entry[0].changes[0].value.messages &&
      body.entry[0].changes[0].value.messages[0]
    ) {
      const message = body.entry[0].changes[0].value.messages[0];
      const phoneId = body.entry[0].changes[0].value.metadata.phone_number_id;
      const phone = message.from;
            if (messagesTraites.has(message.id)) {
        console.log("Doublon ignoré :", message.id);
        return;
      }
      messagesTraites.add(message.id);
      if (messagesTraites.size > 500) {
        messagesTraites.clear();
      }

      // Fenêtre de session WhatsApp (24h) : date du dernier message reçu de ce numéro, utilisée par
      // la fonction de notification fiable pour choisir message libre ou modèle Meta. Sans attendre
      // le résultat (n'affecte jamais le traitement du message), et sans effet si le vendeur n'existe pas encore.
      supabase.from('users').update({ last_inbound_at: new Date().toISOString() }).eq('phone_number', phone)
        .then(({ error }) => { if (error) console.error("Erreur mise à jour last_inbound_at:", error); });

      let text = null;
      let interactiveId = null;
      let imageId = null;

      if (message.type === 'text') {
        text = message.text.body;
      } else if (message.type === 'interactive') {
        if (message.interactive.type === 'button_reply') {
          interactiveId = message.interactive.button_reply.id;
        } else if (message.interactive.type === 'list_reply') {
          interactiveId = message.interactive.list_reply.id;
        }
      } else if (message.type === 'image') {
        imageId = message.image.id;
      } else if (message.type === 'document' && message.document && message.document.mime_type && message.document.mime_type.startsWith('image/')) {
        // Une image envoyée en tant que document (qualité d'origine préservée) est traitée comme une image classique.
        imageId = message.document.id;
      }

      // Présent uniquement sur le tout premier message d'une conversation ouverte depuis une publicité
      // Click-to-WhatsApp (ou un post organique, exclu ci-dessous) : source_id est l'identifiant de la pub.
      const referral = message.referral || null;

      traiterMessageEntrant(phone, text, interactiveId, phoneId, imageId, referral).catch(err => {
        console.error("❌ Erreur traitement message entrant:", err);
      });
    }
  } else {
    res.sendStatus(404);
  }
});

// ==========================================
// ROUTES CALLBACK PAWAPAY
// ==========================================
// Aucune de ces routes ne passe par verifierSignatureMeta (propre à Meta) — l'authentification
// se fait uniquement en comparant :secret à PAWAPAY_CALLBACK_SECRET.

// POST : callback de dépôt — seul callback qui revérifie le statut et crédite (idempotent)
app.post('/pawapay/callback/deposits/:secret', (req, res) => {
  if (!PAWAPAY_CALLBACK_SECRET || req.params.secret !== PAWAPAY_CALLBACK_SECRET) {
    return res.sendStatus(404);
  }
  res.sendStatus(200);

  const depositId = req.body && req.body.depositId;
  if (!depositId) {
    console.error("Callback dépôt pawaPay reçu sans depositId:", req.body);
    return;
  }
  traiterDepotFinalise(depositId).catch(err => {
    console.error("❌ Erreur traitement callback dépôt pawaPay:", err);
  });
});

// POST : callback de checkout — journalisé uniquement, ne crédite rien (le flux de recharge n'utilise pas les Checkouts pawaPay)
app.post('/pawapay/callback/checkouts/:secret', (req, res) => {
  if (!PAWAPAY_CALLBACK_SECRET || req.params.secret !== PAWAPAY_CALLBACK_SECRET) {
    return res.sendStatus(404);
  }
  console.log("Callback checkout pawaPay reçu (journalisation uniquement):", JSON.stringify(req.body));
  res.sendStatus(200);
});

// POST : callback de remboursement — journalisé uniquement, ne crédite rien
app.post('/pawapay/callback/refunds/:secret', (req, res) => {
  if (!PAWAPAY_CALLBACK_SECRET || req.params.secret !== PAWAPAY_CALLBACK_SECRET) {
    return res.sendStatus(404);
  }
  console.log("Callback refund pawaPay reçu (journalisation uniquement):", JSON.stringify(req.body));
  res.sendStatus(200);
});

// Filet de sécurité : seul mécanisme de minuterie pour les paiements pawaPay en attente (si aucun
// callback n'arrive). verifierPaiementsPawapayEnAttente protège elle-même contre le chevauchement.
if (PAWAPAY_ENABLED) {
  setInterval(() => {
    verifierPaiementsPawapayEnAttente().catch(err => {
      console.error("❌ Erreur filet de sécurité pawaPay:", err);
    });
  }, 60 * 1000);
}

// START SERVER
app.listen(PORT, () => {
  console.log(`Serveur B-Ticket démarré sur le port ${PORT}`);
});
