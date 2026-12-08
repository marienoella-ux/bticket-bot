const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const FormData = require('form-data');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { createClient } = require('@supabase/supabase-js');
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
const MESSAGE_COMPTE_SUSPENDU = "Ton compte est suspendu." + (SUPPORT_CONTACT ? `\nSi tu penses que c'est une erreur, écris-nous : ${SUPPORT_CONTACT}` : '');

// --- INITIALISATION SUPABASE ---
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const messagesTraites = new Set();

// ==========================================
// SYSTEME DE TRADUCTIONS ET HELPERS MULTI-LANGUES
// ==========================================

const translations = {
  fr: {
    lang_changed: "Langue changée en Français 🇫🇷",
    welcome: "Salut {name} ! 👋\n\nChoisis une option ci-dessous, ou vends directement en Express.",
    express_prompt: "⚡ *Mode Express*\n\n`Nom du produit, Quantité, Prix total`\n\n_Exemple :_ Sac de riz, 2, 30000",
    quota_warning: "⚠️ {name}, ton solde est à *0 reçu*.\n\nEnvoie *RECHARGE* pour continuer.",
    btn_catalog: "Mon catalogue",
    btn_sales: "Mes ventes",
    btn_help: "❓ Aide",
    welcome_new: "Bienvenue sur B-Ticket Express {name} !\n\nTon compte est en cours d'activation par notre équipe administrative. Tu recevras une notification très rapidement.",
    congrats_approved: "Bienvenue {name} ! Ton compte B-Ticket est prêt.\nTu as *{quota} reçus offerts* pour démarrer. On est ensemble.",
    recharge_success: "💳 *Recharge confirmée {name} !*\n\n+{quota} reçus\nNouveau solde : *{total} reçus*",
    guide_usage: "*Ta première vente en 10 secondes*\n" +
      "Écris : Produit, Quantité, Prix\n" +
      "Exemple : Sac de riz, 2, 30000\n" +
      "Ton reçu arrive en quelques secondes.\n\n" +
      "*Pour aller plus loin, tape*\n" +
      "MENU : pour vendre depuis ton catalogue\n" +
      "CATALOGUE : pour ajouter tes articles\n" +
      "LOGO : pour mettre ton logo sur tes reçus\n" +
      "RECHARGE : pour recharger ton solde\n" +
      "PARRAINAGE : pour inviter et gagner des reçus\n" +
      "AIDE : pour revoir ce message\n\n" +
      "15 reçus offerts chaque 1er du mois."
  },
  en: {
    lang_changed: "Language changed to English 🇬🇧",
    welcome: "Welcome {name}! Choose an option below or send a message in Express format (e.g., Product, 2, 5000).",
    express_prompt: "*Express Mode*: Send your items directly using the format:\n`Product name, Quantity, Total price`\n\nExample:\n*Bag of rice, 2, 30000*",
    quota_warning: "{name}, your receipt quota is exhausted (0 remaining). Please top up your account.",
    btn_catalog: "My catalog",
    btn_sales: "My sales",
    btn_help: "❓ Help",
    welcome_new: "Welcome to B-Ticket Express {name}!\n\nYour account is being activated by our team. You will receive a notification shortly.",
    congrats_approved: "Welcome {name}! Your B-Ticket account is ready.\nYou have *{quota} free receipts* to get started. We're in this together.",
    recharge_success: "{name} Your account has been topped up with {quota} receipts! New balance: {total} receipts.",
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
      "HELP: to see this message again\n\n" +
      "15 free receipts every 1st of the month."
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

// Parsing tolérant d'un nombre saisi par l'utilisateur (retire espaces, points, virgules, lettres)
function parseNombre(str) {
  if (!str) return NaN;
  const nettoye = str.replace(/[^\d]/g, '');
  return nettoye ? parseInt(nettoye, 10) : NaN;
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
  } catch (err) {
    console.error("Erreur envoyerTexte:", err.response ? err.response.data : err.message);
  }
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
          body: { text: `Salut *${user.first_name}* ! 👋\n\n💳 Solde : *${user.receipt_quota} reçus*\n\nQue veux-tu faire ?` },
          action: {
            buttons: [
              { type: 'reply', reply: { id: 'btn_menu_catalog', title: 'Mon catalogue' } },
              { type: 'reply', reply: { id: 'btn_menu_sales', title: 'Mes ventes' } },
              { type: 'reply', reply: { id: 'btn_menu_help', title: '❓ Aide' } }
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

// HISTORIQUE DE VENTE
async function envoyerHistoriqueVentes(phone, user, phoneId) {
  const { data: sales, error } = await supabase
    .from('sales')
    .select('*')
    .eq('user_id', user.phone_number)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !sales || sales.length === 0) {
    return await envoyerTexte(phone, "Aucune vente enregistrée pour le moment.", phoneId);
  }

  let msg = `*TES 5 DERNIÈRES VENTES*\n\n`;
  sales.forEach(s => {
    const date = new Date(s.created_at).toLocaleDateString('fr-FR');
    msg += `• ${date} — ${s.client_name} : *${s.total_amount.toLocaleString('fr-FR')} FCFA*\n`;
  });
  return await envoyerTexte(phone, msg, phoneId);
}

//AIDE
async function envoyerAide(phone, user, phoneId) {
  const msg = `❓ *AIDE B-TICKET*\n\n` +
    `*Pour vendre*\n` +
    `👉 \`Produit, Quantité, Prix\` — reçu en quelques secondes\n` +
    `_Exemple :_ Sac de riz, 2, 30000\n\n` +
    `Ou tape *MENU* pour choisir dans ton catalogue.\n\n` +
    `*Pour gérer ton compte*\n` +
    `LOGO — ajouter ton logo aux reçus\n` +
    `RECHARGE — recharger ton solde\n` +
    `PARRAINAGE — invite et gagne des reçus\n` +
    `LANGUE — changer la langue\n\n` +
    `Solde actuel : *${user.receipt_quota} reçus*`;
  return await envoyerTexte(phone, msg, phoneId);
}

// 2. Envoyer les boutons de validation du panier
async function envoyerBoutonsCart(phone, items, phoneId) {
  let recap = `*TON PANIER ACTUEL (${items.length} article(s)) :*\n\n`;
  let total = 0;
  items.forEach((item, index) => {
    recap += `${index + 1}. *${item.name}* (x${item.qty}) - ${item.total_price.toLocaleString('fr-FR')} FCFA\n`;
    total += item.total_price;
  });
  recap += `\n*Total temporaire :* ${total.toLocaleString('fr-FR')} FCFA`;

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
              { type: 'reply', reply: { id: 'btn_add_more', title: '➕ Ajouter article' } },
              { type: 'reply', reply: { id: 'btn_finish_cart', title: '✅ Valider reçu' } },
              { type: 'reply', reply: { id: 'btn_cancel_sale', title: '❌ Annuler' } }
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

// 3. Ouvrir le catalogue interactif du vendeur
async function ouvrirCatalogueVendeur(phone, user, conv, phoneId) {
  const { data: products } = await supabase.from('products').select('*').eq('user_phone', phone).limit(9);

  const rows = [{ id: 'catalog_add', title: '➕ Ajouter un article', description: 'Nouveau produit ou service' }];
  (products || []).forEach(p => rows.push({
    id: `prod_${p.id}`,
    title: p.name.substring(0, 24),
    description: p.price ? `${p.price.toLocaleString('fr-FR')} FCFA` : 'Prix flexible'
  }));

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
          header: { type: 'text', text: 'CATALOGUE B-TICKET' },
          body: { text: products && products.length > 0 ? 'Tape tes articles d\'un coup : Nom, Quantité, Prix (optionnel) — un par ligne. Ou choisis-en un seul ci-dessous.' : "Ton catalogue est vide — ajoute ton premier article." },
          footer: { text: 'B-Ticket Express' },
          action: {
            button: 'Choisir un produit',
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
    data: { items: (conv && conv.data && conv.data.items) ? conv.data.items : [] }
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

async function executerCreditsMensuels(currentMonth, phones) {
  for (const phone of phones) {
    const { data: u } = await supabase.from('users').select('receipt_quota').eq('phone_number', phone).single();
    const newQuota = (u?.receipt_quota || 0) + 15;
    await supabase.from('users').update({ receipt_quota: newQuota, last_free_credit_month: currentMonth }).eq('phone_number', phone);
  }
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
          body: { text: "Dernière étape. À quel nom est ce reçu ? Écris le nom de ton client, ou appuie sur Passer." },
          action: { buttons: [{ type: 'reply', reply: { id: 'btn_client_default', title: 'Passer' } }] }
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
  let recap = `*RÉCAPITULATIF DE LA VENTE*\n`;
  recap += `Boutique : *${user.shop_name}*\n`;
  recap += `👤 Client : *${clientName}*\n`;
  recap += `-----------------------------------\n`;

  let total = 0;
  items.forEach((item, i) => {
    recap += `${i + 1}. *${item.name}* (x${item.qty}) : ${item.total_price.toLocaleString('fr-FR')} FCFA\n`;
    total += item.total_price;
  });

  recap += `-----------------------------------\n`;
  recap += `💰 *TOTAL À PAYER : ${total.toLocaleString('fr-FR')} FCFA*\n\n`;
  recap += `On génère le reçu ? (Il te reste ${user.receipt_quota} reçus)`;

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
              { type: 'reply', reply: { id: 'btn_validate_recu', title: '📄 Générer le Reçu' } },
              { type: 'reply', reply: { id: 'btn_cancel_sale', title: '❌ Annuler' } }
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

    items.push({ name: product.name, qty, total_price: totalPrice });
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
async function refuserOrangeIndisponiblePawaPay(phone, phoneId) {
  await envoyerTexte(phone,
    `Le paiement automatique par Orange Money n'est pas encore disponible.\n` +
    `Pour recharger maintenant, utilise un numéro MTN Mobile Money (le tien ou celui d'un proche) :\n` +
    `1. Tape RECHARGE\n` +
    `2. Choisis ton pack\n` +
    `3. Touche « Un autre numéro » et écris le numéro MTN\n` +
    `Orange Money arrive bientôt.`,
    phoneId);
  return await supabase.from('conversations').delete().eq('phone_number', phone);
}

// Une fois le numéro payeur connu (numéro WhatsApp du vendeur ou numéro saisi), prédit l'opérateur sur CE numéro.
// Si la prédiction réussit (MTN ou Orange), demande une confirmation avant de lancer le dépôt (étape
// PAWAPAY_CONFIRM_DEPOSIT, provider déjà fixé). Si elle échoue (numéro inconnu, erreur réseau, hors Cameroun),
// retombe sur les boutons MTN/Orange (étape PAWAPAY_CHOOSE_NETWORK) comme avant. Le crédit, lui, reste
// toujours sur user.phone_number.
async function demarrerChoixReseauPawaPay(phone, phoneId, pack, payerPhone) {
  const predicted = await predireOperateurPawaPay(payerPhone);

  if (predicted === 'ORANGE' && !PAWAPAY_ORANGE_ENABLED) {
    return await refuserOrangeIndisponiblePawaPay(phone, phoneId);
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
              text: `Tu vas payer *${pack.amount.toLocaleString('fr-FR')} FCFA* avec *${PAWAPAY_NOM_AFFICHAGE_OPERATEUR[predicted]}*, depuis le numéro ${masquerNumeroPawaPay(payerPhone)}.\n\nTu recevras une demande de code PIN sur ton téléphone.`
            },
            action: {
              buttons: [
                { type: 'reply', reply: { id: 'pawapay_confirm', title: 'Confirmer' } },
                { type: 'reply', reply: { id: 'pawapay_change_number', title: 'Changer de numéro' } },
                { type: 'reply', reply: { id: 'pawapay_cancel', title: 'Annuler' } }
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
          body: { text: `💳 *${pack.credits} reçus — ${pack.amount.toLocaleString('fr-FR')} FCFA*\n\nTu paies avec quel réseau ?` },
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
// Appelée après le choix du pack, et depuis "Changer de numéro" lors de la confirmation du dépôt.
async function demanderNumeroPayeurPawaPay(phone, phoneId, pack) {
  await supabase.from('conversations').upsert({
    phone_number: phone,
    step: 'PAWAPAY_CHOOSE_PAYER',
    data: { pack }
  });

  const boutonSoi = { type: 'reply', reply: { id: 'pawapay_payer_self', title: 'Mon numéro WhatsApp' } };
  const boutonAutre = { type: 'reply', reply: { id: 'pawapay_payer_other', title: 'Un autre numéro' } };

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp', recipient_type: 'individual', to: phone,
        type: 'interactive',
        interactive: {
          type: 'button',
          body: { text: `💳 *${pack.credits} reçus — ${pack.amount.toLocaleString('fr-FR')} FCFA*\n\nQuel numéro va payer ?` },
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
    return await refuserOrangeIndisponiblePawaPay(phone, phoneId);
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
      "Le paiement n'a pas pu être lancé. Aucun montant n'a été débité.\n\nTape *RECHARGE* pour réessayer.",
      phoneId);
  }

  // Le dépôt tout juste initié est "pending" sans date de dernière vérification : il sera donc vérifié
  // dès le prochain passage du polling unique (verifierPaiementsPawapayEnAttente, toutes les 60s) —
  // aucun rappel ponctuel séparé n'est nécessaire.

  // ACCEPTED, ou statut incertain (ex: HTTP 500/UNKNOWN_ERROR) : on ne suppose jamais un échec ici,
  // le callback ou le filet de sécurité revérifieront auprès de pawaPay.
  return await envoyerTexte(phone,
    "💳 Vérifie ton téléphone et confirme avec ton code secret.",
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
    await envoyerTexte(
      paiement.phone_number,
      t(vendeur, 'recharge_success').replace('{quota}', paiement.pack_credits).replace('{total}', nouveauSolde),
      WHATSAPP_PHONE_NUMBER_ID
    );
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
      await envoyerTexte(
        paiement.phone_number,
        "Le paiement n'a pas abouti. Aucun montant n'a été débité.\n\nTape *RECHARGE* pour réessayer.",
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
            "On n'a pas reçu de confirmation de ton paiement. Si ton compte a été débité, ton solde sera crédité dès que la confirmation arrive. Sinon, tape *RECHARGE* pour réessayer.",
            WHATSAPP_PHONE_NUMBER_ID
          );
        }
        continue;
      }

      const { data: majVendeurNotif } = await supabase
        .from('recharge_payments')
        .update({ vendor_notified_at: new Date().toISOString() })
        .eq('deposit_id', paiement.deposit_id)
        .is('vendor_notified_at', null)
        .select();

      if (majVendeurNotif && majVendeurNotif.length > 0) {
        await envoyerTexte(
          paiement.phone_number,
          "Ton paiement est en cours de vérification, on revient vers toi.",
          WHATSAPP_PHONE_NUMBER_ID
        );
      }

      if (ADMIN_PHONE) {
        const { data: majAdminNotif } = await supabase
          .from('recharge_payments')
          .update({ admin_notified_at: new Date().toISOString() })
          .eq('deposit_id', paiement.deposit_id)
          .is('admin_notified_at', null)
          .select();

        if (majAdminNotif && majAdminNotif.length > 0) {
          await envoyerTexte(
            ADMIN_PHONE,
            `⚠️ Paiement pawaPay en vérification prolongée (IN_RECONCILIATION) — depositId ${paiement.deposit_id}, vendeur ${masquerNumeroPawaPay(paiement.phone_number)}.`,
            WHATSAPP_PHONE_NUMBER_ID
          );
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
        "On n'a pas reçu de confirmation de ton paiement. Si ton compte a été débité, ton solde sera crédité dès que la confirmation arrive. Sinon, tape *RECHARGE* pour réessayer.",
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
    return await envoyerTexte(phone, "✅ Rien en attente.", phoneId);
  }

  const sections = [];
  if (pendingUsers && pendingUsers.length > 0) {
    sections.push({
      title: 'Inscriptions',
      rows: pendingUsers.map(u => ({
        id: `approve_${u.phone_number}`,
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
          header: { type: 'text', text: '⏳ EN ATTENTE' },
          body: { text: 'Sélectionnez un élément à traiter :' },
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

  return { welcomeQuota: baseQuota };
}

// Crée le compte vendeur, l'approuve immédiatement (approuverVendeur) et notifie ADMIN_PHONE.
// Utilisée à la fin normale de l'onboarding (ONBOARDING_SHOP_NAME) et pour finaliser une conversation
// restée sur une ancienne étape d'onboarding supprimée (ONBOARDING_CATALOG, ONBOARDING_LOGO).
async function finaliserInscriptionVendeur(phone, firstName, shopName, referredBy, phoneId) {
  await supabase.from('users').insert([{
    phone_number: phone,
    first_name: firstName,
    shop_name: shopName,
    logo_url: null,
    is_approved: false,
    receipt_quota: 0,
    referred_by: referredBy || null
  }]);
  await supabase.from('conversations').delete().eq('phone_number', phone);

  await approuverVendeur(phone, QUOTA_DEFAUT_APPROBATION, phoneId);

  if (ADMIN_PHONE) {
    try {
      await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp', recipient_type: 'individual', to: ADMIN_PHONE,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: `Nouveau vendeur : ${shopName} (${masquerNumeroPawaPay(phone)})${referredBy ? ', parrainé' : ''}.` },
            action: { buttons: [{ type: 'reply', reply: { id: `block_${phone}`, title: 'Bloquer' } }] }
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
      );
    } catch (err) {
      console.error("Erreur notification nouveau vendeur:", err.response ? err.response.data : err.message);
    }
  }
}

// 8. GENERATION ET ENVOI DE L'IMAGE REÇU — format A4, HD, footer fixe en bas
// 8. GENERATION ET ENVOI DE L'IMAGE REÇU — format A4/mobile net, hiérarchie pro, footer fixe en bas
async function genererEtEnvoyerRecu(phone, user, items, clientName, phoneId) {
  try {
    // Défense en profondeur : relit is_approved en base au moment même de la génération, indépendamment
    // du contrôle déjà fait en amont dans traiterMessageEntrant (ferme la fenêtre entre les deux).
    const { data: userActuel } = await supabase.from('users').select('is_approved').eq('phone_number', user.phone_number).single();
    if (!userActuel || !userActuel.is_approved) {
      return await envoyerTexte(phone, MESSAGE_COMPTE_SUSPENDU, phoneId);
    }

    if (!user.receipt_quota || user.receipt_quota <= 0) {
      return await envoyerTexte(
        phone,
        `⚠️ *Solde épuisé (0 reçu restant).*\n\nRecharge ton compte pour continuer à générer des reçus.`,
        phoneId
      );
    }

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

    const formatFCFA = (n) => `${Number(n || 0).toLocaleString('fr-FR').replace(/\u00a0/g, ' ')} FCFA`;
    const formatNum = (n) => `${Number(n || 0).toLocaleString('fr-FR').replace(/\u00a0/g, ' ')}`;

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

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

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
      drawRoundRect(ctx, padX + 8, headerTopY + 8, boxSize - 16, boxSize - 16, 10);
      ctx.clip();
      const scale = Math.max((boxSize - 16) / logoImg.width, (boxSize - 16) / logoImg.height);
      const lw = logoImg.width * scale;
      const lh = logoImg.height * scale;
      ctx.drawImage(logoImg, padX + 8 + (boxSize - 16 - lw) / 2, headerTopY + 8 + (boxSize - 16 - lh) / 2, lw, lh);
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
      ctx.font = 'bold 30px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(initial, padX + badgeSize / 2, headerTopY + 8 + badgeSize / 2 + 10);

      textStartX = padX + badgeSize + 22;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = textePrincipal;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(shopName.slice(0, 22), textStartX, headerTopY + 42, 430);

    ctx.fillStyle = texteSecondaire;
    ctx.font = '20px sans-serif';
    ctx.fillText('Reçu de paiement officiel', textStartX, headerTopY + 76);

    // --- EN-TÊTE : DROITE (Type de document, N°, Date) ---
    const receiptNum = `#BT-${saleId}`;
    const now = new Date();
    const dateStr = now.toLocaleDateString('fr-FR');
    const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    ctx.textAlign = 'right';
    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 36px Georgia, serif';
    ctx.fillText('REÇU', contentRight, headerTopY + 38);

    ctx.fillStyle = textePrincipal;
    ctx.font = 'bold 20px ui-monospace, monospace';
    ctx.fillText(`N° ${receiptNum}`, contentRight, headerTopY + 70);

    ctx.fillStyle = texteMuet;
    ctx.font = '18px sans-serif';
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
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('CLIENT / BÉNÉFICIAIRE', padX + 24, metaBoxTopY + 30);

    ctx.fillStyle = textePrincipal;
    ctx.font = 'bold 28px Georgia, serif';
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
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ PAYÉ', badgeX + badgeW / 2, badgeY + 25);

    // --- EN-TÊTE DU TABLEAU ---
    ctx.fillStyle = texteSecondaire;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DÉSIGNATION', padX, tableHeaderY);
    ctx.textAlign = 'center';
    ctx.fillText('QTÉ', colQtyX, tableHeaderY);
    ctx.textAlign = 'right';
    ctx.fillText('PRIX UNIT.', colUnitRight, tableHeaderY);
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
      ctx.font = 'bold 23px Georgia, serif';
      ctx.fillText(String(item.name || 'Article').slice(0, 28), padX + 8, rowY, 370);

      ctx.textAlign = 'center';
      ctx.fillStyle = texteSecondaire;
      ctx.font = '21px ui-monospace, monospace';
      ctx.fillText(`${qty}`, colQtyX, rowY);

      ctx.textAlign = 'right';
      ctx.fillStyle = texteSecondaire;
      ctx.font = '21px ui-monospace, monospace';
      ctx.fillText(formatNum(unitPrice), colUnitRight, rowY);

      ctx.fillStyle = textePrincipal;
      ctx.font = 'bold 22px ui-monospace, monospace';
      ctx.fillText(formatNum(lineTotal), colTotalRight - 8, rowY);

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
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('MONTANT TOTAL RÉGLÉ', summaryBoxX + 24, summaryTopY + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 32px ui-monospace, monospace';
    ctx.fillText(formatFCFA(totalAmount), contentRight - 24, summaryTopY + 80, summaryBoxW - 48);

    // --- MESSAGE DE REMERCIEMENT ---
    ctx.textAlign = 'center';
    ctx.fillStyle = textePrincipal;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Merci pour votre confiance !', width / 2, noteY);

    ctx.fillStyle = texteMuet;
    ctx.font = '16px sans-serif';
    ctx.fillText('Document généré automatiquement via WhatsApp.', width / 2, noteY + 28);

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

    const prefixText = 'Fait avec B-Ticket · un produit';
    const brandText = 'Brainiacs';

    ctx.font = '17px sans-serif';
    const wPrefix = ctx.measureText(prefixText).width;
    ctx.font = 'bold 17px sans-serif';
    const wBrand = ctx.measureText(brandText).width;

    const iconH = 20;
    const iconW = iconOk ? Math.round(iconH * (brainiacsIconImg.width / brainiacsIconImg.height)) : 0;
    const gap = 8;
    const totalFooterW = wPrefix + gap + (iconOk ? iconW + gap : 0) + wBrand;
    let cursorX = (width - totalFooterW) / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = texteMuet;
    ctx.font = '17px sans-serif';
    ctx.fillText(prefixText, cursorX, footerTextY);
    cursorX += wPrefix + gap;

    if (iconOk) {
      ctx.drawImage(brainiacsIconImg, cursorX, footerTextY - iconH + 3, iconW, iconH);
      cursorX += iconW + gap;
    }

    ctx.fillStyle = vertProfond;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(brandText, cursorX, footerTextY);

    const imageBuffer = canvas.toBuffer('image/png');
    const mediaRes = await uploaderMediaWhatsApp(imageBuffer, 'image/png', phoneId);

    if (mediaRes && mediaRes.data && mediaRes.data.id) {
      await axios.post(
        `https://graph.facebook.com/v18.0/${phoneId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'image',
          image: {
            id: mediaRes.data.id,
            caption: `Voici le reçu pour *${clientName}* ! Prêt à être transféré. 🧾`
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}` } }
      );

      // Décrémenter le quota uniquement après envoi réussi
      const newQuota = Math.max(0, user.receipt_quota - 1);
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
            const { data: referrer } = await supabase.from('users').select('*').eq('phone_number', user.referred_by).single();
            if (referrer) {
              const newReferrerQuota = (referrer.receipt_quota || 0) + REFERRAL_BONUS_PARRAIN;
              await supabase.from('users').update({ receipt_quota: newReferrerQuota }).eq('phone_number', user.referred_by);
              await envoyerTexte(user.referred_by,
                `🎉 ${user.shop_name} a rejoint B-Ticket grâce à toi ! +${REFERRAL_BONUS_PARRAIN} reçus offerts, nouveau solde : ${newReferrerQuota}. On est ensemble 🤝`,
                phoneId);
            }
          }
        }
      }

      await envoyerTexte(
        phone,
        `Solde restant : *${user.receipt_quota} reçu${user.receipt_quota > 1 ? 's' : ''}*`,
        phoneId
      );
    } else {
      await envoyerTexte(phone, "⚠️ Erreur lors de l'envoi de l'image du reçu sur WhatsApp.", phoneId);
    }
  } catch (error) {
    console.error("[ERREUR GENERATION RECU]:", error.response?.data || error.message);
    await envoyerTexte(phone, "❌ Erreur lors de la création de l'image du reçu.", phoneId);
  }
}

// ==========================================
// ROUTER DE CONVERSATION ET GESTION DU BOT
// ==========================================

async function traiterMessageEntrant(phone, text, interactiveId, phoneId, imageId) {
  const textUpper = text ? text.toUpperCase().trim() : '';

  // ------------------------------------------
  // MODULE ADMINISTRATEUR
  // ------------------------------------------
  if (phone === ADMIN_PHONE) {
if (interactiveId && interactiveId.startsWith('approve_')) {
  const targetPhone = interactiveId.replace('approve_', '');
  const resultat = await approuverVendeur(targetPhone, QUOTA_DEFAUT_APPROBATION, phoneId);
  if (!resultat) {
    return await envoyerTexte(phone, `⚠️ ${targetPhone} déjà approuvé ou introuvable.`, phoneId);
  }
  return await envoyerTexte(phone, `✅ ${targetPhone} validé avec ${resultat.welcomeQuota} reçus.`, phoneId);
}

    if (interactiveId && interactiveId.startsWith('block_')) {
      const targetPhone = interactiveId.replace('block_', '');
      const { data: maj } = await supabase.from('users').update({ is_approved: false }).eq('phone_number', targetPhone).select();
      if (!maj || maj.length === 0) {
        return await envoyerTexte(phone, "Aucun vendeur trouvé avec ce numéro.", phoneId);
      }
      return await envoyerTexte(phone, `🚫 Compte ${targetPhone} bloqué.`, phoneId);
    }

    if (interactiveId && interactiveId.startsWith('recharge_')) {
      const reqId = interactiveId.replace('recharge_', '');
      const { data: reqData } = await supabase.from('recharge_requests').select('*').eq('id', reqId).single();
      if (!reqData || reqData.status !== 'pending') {
        return await envoyerTexte(phone, "⚠️ Demande introuvable ou déjà traitée.", phoneId);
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
            body: { text: `💰 ${reqData.payer_name || 'Sans nom'} — ${reqData.amount.toLocaleString('fr-FR')} FCFA\nVendeur : ${reqData.phone_number}\n\n≈ *${creditsCalcules} reçus* (à ${TARIF_REF_FCFA} FCFA/reçu)` },
            action: { buttons: [{ type: 'reply', reply: { id: 'confirm_recharge', title: `✅ Créditer ${creditsCalcules}` } }] }
          }
        },
        { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
      );
    }
    if (interactiveId === 'confirm_credits_mensuels') {
      const { data: adminConv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();
      if (adminConv && adminConv.step === 'CONFIRM_CREDITS_MENSUELS') {
        const { currentMonth, phones } = adminConv.data;
        await executerCreditsMensuels(currentMonth, phones);
        await supabase.from('conversations').delete().eq('phone_number', phone);
        return await envoyerTexte(phone, `✅ ${phones.length} vendeur(s) crédités pour ${currentMonth}.`, phoneId);
      }
    }

    if (interactiveId === 'confirm_recharge') {
      const { data: adminConv } = await supabase.from('conversations').select('*').eq('phone_number', phone).single();
      if (adminConv && adminConv.step === 'CONFIRM_RECHARGE') {
        const { request_id, target_phone, credits } = adminConv.data;
        await supabase.from('recharge_requests').update({ status: 'done' }).eq('id', request_id);
        const { data: u } = await supabase.from('users').select('*').eq('phone_number', target_phone).single();
        const newQ = (u.receipt_quota || 0) + credits;
        await supabase.from('users').update({ receipt_quota: newQ }).eq('phone_number', target_phone);
        await supabase.from('conversations').delete().eq('phone_number', phone);

        await envoyerTexte(target_phone, t(u, 'recharge_success').replace('{quota}', credits).replace('{total}', newQ), phoneId);
        return await envoyerTexte(phone, `✅ Recharge confirmée. Nouveau solde : ${newQ}.`, phoneId);
      }
    }
    if (textUpper === 'ADMIN' || textUpper === 'DASHBOARD') {
      const { count: totalUsers } = await supabase.from('users').select('*', { count: 'exact', head: true });
      const { count: pendingUsers } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_approved', false);
      const { count: totalProducts } = await supabase.from('products').select('*', { count: 'exact', head: true });

      const adminMsg = 
        `📊 *TABLEAU DE BORD ADMIN B-TICKET*\n` +
        `-----------------------------------\n` +
        `*Commerçants inscrits :* ${totalUsers || 0}\n` +
        `*En attente de validation :* ${pendingUsers || 0}\n` +
        `*Articles au catalogue :* ${totalProducts || 0}\n\n` +
        `*COMMANDES DISPONIBLES :*\n` +
        `• *ATTENTE* : Voir les comptes non approuvés.\n` +
        `• *CREDITS* : Distribuer les 15 reçus gratuits du mois.\n` + 
        `• *VALIDER <numéro> <quota>* : Approuver un compte.\n` +
        `• *RECHARGE <numéro> <quota>* : Ajouter des reçus.\n` +
        `• *BLOQUER <numéro>* / *DEBLOQUER <numéro>* : Suspendre / réactiver un compte.`;

      return await envoyerTexte(phone, adminMsg, phoneId);
    }

    if (textUpper === 'CREDITS') {
  const { currentMonth, count, phones } = await previsualiserCreditsMensuels();
  if (count === 0) {
    return await envoyerTexte(phone, `✅ Tout le monde a déjà été crédité pour ${currentMonth}.`, phoneId);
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
        body: { text: `📅 Crédit mensuel gratuit (${currentMonth})\n\n${count} vendeur(s) vont recevoir +15 reçus.` },
        action: { buttons: [{ type: 'reply', reply: { id: 'confirm_credits_mensuels', title: `✅ Créditer les ${count}` } }] }
      }
    },
    { headers: { Authorization: `Bearer ${META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' } }
  );
}

    if (textUpper === 'ATTENTE') {
      return await envoyerListeAttente(phone, phoneId);
    }

    if (textUpper.startsWith('VALIDER')) {
      const parts = text.split(' ');
      if (parts.length >= 3) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const quota = parseInt(parts[2], 10);
        if (!isNaN(quota)) {
          const resultat = await approuverVendeur(targetPhone, quota, phoneId);
          if (!resultat) {
            return await envoyerTexte(phone, `⚠️ ${targetPhone} déjà approuvé ou introuvable.`, phoneId);
          }
          return await envoyerTexte(phone, `✅ Compte ${targetPhone} approuvé avec ${resultat.welcomeQuota} reçus.`, phoneId);
        }
      }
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
            return await envoyerTexte(phone, `✅ Recharge effectuée pour ${targetPhone}. Nouveau total : ${newQ}`, phoneId);
          }
        }
      }
    }

    if (textUpper.startsWith('BLOQUER')) {
      const parts = text.split(' ');
      if (parts.length >= 2) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const { data: maj } = await supabase.from('users').update({ is_approved: false }).eq('phone_number', targetPhone).select();
        if (!maj || maj.length === 0) {
          return await envoyerTexte(phone, "Aucun vendeur trouvé avec ce numéro.", phoneId);
        }
        return await envoyerTexte(phone, `🚫 Compte ${targetPhone} bloqué.`, phoneId);
      }
    }

    if (textUpper.startsWith('DEBLOQUER')) {
      const parts = text.split(' ');
      if (parts.length >= 2) {
        const targetPhone = parts[1].replace(/[^0-9]/g, '');
        const { data: maj } = await supabase.from('users').update({ is_approved: true }).eq('phone_number', targetPhone).select();
        if (!maj || maj.length === 0) {
          return await envoyerTexte(phone, "Aucun vendeur trouvé avec ce numéro.", phoneId);
        }
        return await envoyerTexte(phone, `✅ Compte ${targetPhone} débloqué.`, phoneId);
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
    return await envoyerTexte(phone, MESSAGE_COMPTE_SUSPENDU, phoneId);
  }

  // --- Détection du lien de parrainage, AVANT toute autre logique ---
  const parrainMatch = text && text.match(/^PARRAIN\s+(\d{8,15})/i);
  if (parrainMatch) {
    if (user) {
      return await envoyerTexte(phone,
        "Tu es déjà inscrit sur B-Ticket — ce lien est réservé aux nouveaux commerçants. Envoie *MENU* pour voir tes options.",
        phoneId);
    }
    if (parrainMatch[1] === phone) {
      return await envoyerTexte(phone, "Tu ne peux pas utiliser ton propre lien de parrainage 😉", phoneId);
    }
    await supabase.from('conversations').upsert({
      phone_number: phone,
      step: 'ONBOARDING_FIRST_NAME',
      data: { referred_by: parrainMatch[1] }
    });
    return await envoyerTexte(phone, "Bienvenue sur *B-Ticket* ! 🧾\n\nC'est quoi ton prénom ?", phoneId);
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
        return await envoyerTexte(phone, "✅ Logo enregistré ! Il apparaîtra sur tes prochains reçus.", phoneId);
      }
      return await envoyerTexte(phone, "❌ Erreur lors de l'enregistrement, réessaie.", phoneId);
    } catch (err) {
      console.error("Erreur traitement logo:", err.response?.data || err.message);
      return await envoyerTexte(phone, "❌ Erreur lors du téléchargement, réessaie.", phoneId);
    }
  }
  // ⬆️ FIN NOUVEAU

  if (!user) {
    if (!conv) {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'ONBOARDING_FIRST_NAME' });
      return await envoyerTexte(phone, "Bienvenue sur *B-Ticket* ! 🧾\n\nC'est quoi ton prénom ?", phoneId);
    }

    if (conv.step === 'ONBOARDING_FIRST_NAME') {
      await supabase.from('conversations').update({
        step: 'ONBOARDING_SHOP_NAME',
        data: { ...conv.data, first_name: text.trim() }
      }).eq('phone_number', phone);
      return await envoyerTexte(phone, `Enchanté ${text.trim()} ! 👋\n\nC'est quoi le nom de ta boutique ?`, phoneId);
    }

    if (conv.step === 'ONBOARDING_SHOP_NAME') {
      await finaliserInscriptionVendeur(phone, conv.data.first_name, text.trim(), conv.data.referred_by, phoneId);
      return;
    }

    // Conversations restées sur d'anciennes étapes d'onboarding supprimées (ONBOARDING_CATALOG,
    // ONBOARDING_LOGO) : prénom et boutique étaient déjà connus à ce stade, on finalise directement
    // au lieu de perdre cette saisie en relançant depuis zéro.
    if ((conv.step === 'ONBOARDING_CATALOG' || conv.step === 'ONBOARDING_LOGO') && conv.data && conv.data.first_name && conv.data.shop_name) {
      await finaliserInscriptionVendeur(phone, conv.data.first_name, conv.data.shop_name, conv.data.referred_by, phoneId);
      return;
    }

    // Cas de repli : conv existe mais avec un step inconnu (ou données incomplètes) — on relance proprement
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerTexte(phone, "Bienvenue sur *B-Ticket* ! 🧾\n\nC'est quoi ton prénom ?", phoneId);
  }

  if (text && text.toLowerCase().trim() === 'logo') {
    await supabase.from('conversations').upsert({ phone_number: phone, step: 'AWAITING_LOGO' });
    return await envoyerTexte(phone, "📷 Envoie une photo de ton logo (idéalement carrée).", phoneId);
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

    if (interactiveId === 'btn_cancel_sale') {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      return await envoyerTexte(phone, "❌ Vente annulée.", phoneId);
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

    if (interactiveId === 'btn_client_default') {
      if (conv && conv.step === 'ASK_CLIENT_NAME') {
        const items = conv.data.items;
        return await afficherRecuEbauche(phone, user, items, 'Client Comptoir', phoneId);
      }
    }
    if (interactiveId === 'catalog_add') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'ADD_PRODUCTS_BULK' });
      return await envoyerTexte(phone,
        "Envoie tes articles à ajouter, un par ligne, au format *Nom, Prix* :\n\n_Exemple :_\nRobe, 5000\nChaussures, 8000",
        phoneId);
    }

    if (interactiveId === 'btn_add_more') {
      await supabase.from('conversations').upsert({ phone_number: phone, step: 'BUILDING_CART', data: conv ? conv.data : { items: [] } });
      return await ouvrirCatalogueVendeur(phone, user, conv, phoneId);
    }

    if (interactiveId === 'btn_finish_cart') {
      if (conv && conv.data && conv.data.items && conv.data.items.length > 0) {
        await supabase.from('conversations').upsert({ phone_number: phone, step: 'ASK_CLIENT_NAME', data: conv.data });
        return await envoyerDemandeClient(phone, user, conv, phoneId);
      }
    }

    if (interactiveId === 'client_recent_0' || interactiveId === 'client_recent_1') {
      if (conv && conv.step === 'ASK_CLIENT_NAME') {
        const idx = interactiveId === 'client_recent_0' ? 0 : 1;
        const clientName = conv.data.frequents ? conv.data.frequents[idx] : null;
        if (clientName) {
          return await afficherRecuEbauche(phone, user, conv.data.items, clientName, phoneId);
        }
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
      data: { items: existingItems, current_product: prod }
    });
    return await envoyerTexte(
      phone,
      `📦 *${prod.name}*\n💰 Prix catalogue : *${prod.price.toLocaleString('fr-FR')} FCFA*\n\n` +
      `Quantité et prix convenu ?\n_Exemple :_ 2, 4500\n\nOu juste la quantité si le prix catalogue s'applique.`,
      phoneId
    );
  }
}

if (interactiveId.startsWith('pawapay_pack_') && PAWAPAY_ENABLED) {
  const credits = parseInt(interactiveId.replace('pawapay_pack_', ''), 10);
  const pack = PAWAPAY_PACKS.find(p => p.credits === credits);
  if (pack) {
    await demanderNumeroPayeurPawaPay(phone, phoneId, pack);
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
        "Écris le numéro qui va payer :\n_Exemple :_ 6XX XX XX XX",
        phoneId);
    }

    const payerPhone = normaliserNumeroPaiementPawaPay(user.phone_number);
    if (!payerPhone) {
      await supabase.from('conversations').update({
        step: 'PAWAPAY_CUSTOM_PAYER_PHONE',
        data: { pack, attempts: 0 }
      }).eq('phone_number', phone);
      return await envoyerTexte(phone,
        "Ton numéro enregistré n'est pas valide pour le paiement. Écris le numéro qui va payer :\n_Exemple :_ 6XX XX XX XX",
        phoneId);
    }

    return await demarrerChoixReseauPawaPay(phone, phoneId, pack, payerPhone);
  }
}

if (interactiveId === 'pawapay_cancel' && PAWAPAY_ENABLED) {
  await supabase.from('conversations').delete().eq('phone_number', phone);
  return await envoyerMenuPrincipal(phone, user, phoneId);
}

if (interactiveId === 'pawapay_change_number' && PAWAPAY_ENABLED) {
  if (conv && conv.step === 'PAWAPAY_CONFIRM_DEPOSIT' && conv.data && conv.data.pack) {
    await demanderNumeroPayeurPawaPay(phone, phoneId, conv.data.pack);
    return;
  }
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
  if (text && (text.toLowerCase() === '/lang' || text.toLowerCase() === 'langue')) {
    const newLang = user.language === 'en' ? 'fr' : 'en';
    await supabase.from('users').update({ language: newLang }).eq('phone_number', user.phone_number);
    user.language = newLang;
    return await envoyerTexte(phone, t(user, 'lang_changed'), phoneId);
  }

  if (text && ['vente', 'menu', 'catalogue', 'catalog', 'aide', 'help'].includes(text.toLowerCase().trim())) {
    await supabase.from('conversations').delete().eq('phone_number', phone);
    return await envoyerMenuPrincipal(phone, user, phoneId);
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
              header: { type: 'text', text: 'RECHARGE B-TICKET' },
              body: { text: 'Choisis ton pack de reçus :' },
              action: {
                button: 'Voir les packs',
                sections: [{
                  title: 'Packs disponibles',
                  rows: PAWAPAY_PACKS.map(p => ({
                    id: `pawapay_pack_${p.credits}`,
                    title: `${p.credits} reçus`,
                    description: `${p.amount.toLocaleString('fr-FR')} FCFA`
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
      await envoyerTexte(phone, "La recharge est momentanément indisponible. Réessaie un peu plus tard.", phoneId);
      return;
    }

    await envoyerTexte(phone,
      `💳 *Recharger ton compte*\n\n` +
      `1️⃣ Paie au code marchand Orange Money : *${ORANGE_MERCHANT_CODE}*\n` +
      `2️⃣ Réponds avec : *Nom du payeur, Montant*\n` +
      `_Exemple :_ Jean Mballa, 5000\n\n` +
      `Ta demande sera traitée rapidement.`,
      phoneId
    );
    await supabase.from('conversations').upsert({ phone_number: phone, step: 'AWAITING_RECHARGE_PROOF' });
    return;
  }
  // ⬆️ FIN NOUVEAU

  if (text && text.toLowerCase().trim() === 'parrainage') {
    const { count: filleuls } = await supabase.from('users').select('*', { count: 'exact', head: true }).eq('referred_by', user.phone_number).eq('is_approved', true);
    const lien = `https://wa.me/${BOT_WHATSAPP_NUMBER}?text=PARRAIN%20${user.phone_number}`;

    await envoyerTexte(phone,
      `🤝 *Ton parrainage*\n\n👥 Déjà parrainés : *${filleuls || 0}*\n🎁 +${REFERRAL_BONUS_PARRAIN} reçus dès le premier reçu généré par ton filleul\n\n👇 Transfère le message suivant :`,
      phoneId);

    return await envoyerTexte(phone,
      `🧾 J'utilise *B-Ticket* pour mes reçus, directement sur WhatsApp. Essaie, tu démarres avec des reçus offerts 👇\n\n${lien}`,
      phoneId);
  }
   // ⬇️ NOUVEAU : réception de la quantité / prix négocié
  if (conv && conv.step === 'NEGOTIATE_PRICE' && text) {
    const prod = conv.data.current_product;
    let qty, finalPrice;

    if (text.includes(',')) {
      const parts = text.split(',');
      qty = parseNombre(parts[0]) || 1;
      finalPrice = parseNombre(parts[1]);
    } else {
      qty = parseNombre(text) || 1;
      finalPrice = prod.price * qty;
    }

    if (!finalPrice || finalPrice <= 0) {
      return await envoyerTexte(phone, "Montant invalide. Exemple : `2, 4500` ou juste `2`.\n\n💡 Tape AIDE si tu es perdu.", phoneId);
    }

    const panierExistant = conv.data.items && conv.data.items.length > 0;
    if (!panierExistant && (!user.receipt_quota || user.receipt_quota <= 0)) {
      return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
    }

    const items = [...(conv.data.items || []), { name: prod.name, qty, total_price: finalPrice }];
    await supabase.from('conversations').update({ step: 'CART_ACTIVE', data: { items } }).eq('phone_number', phone);
    return await envoyerBoutonsCart(phone, items, phoneId);
  }
    // ------------------------------------------
  // LOGO EN ATTENTE (commande LOGO, hors onboarding) : PASSER sort de l'étape, sinon on attend une photo
  // ------------------------------------------
  if (conv && conv.step === 'AWAITING_LOGO' && text) {
    if (text.trim().toLowerCase() === 'passer') {
      await supabase.from('conversations').delete().eq('phone_number', phone);
      await envoyerTexte(phone, "D'accord, tu pourras ajouter ton logo plus tard avec LOGO.", phoneId);
      return await envoyerMenuPrincipal(phone, user, phoneId);
    }
    return await envoyerTexte(phone, "Envoie une photo, ou écris PASSER.", phoneId);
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
      return await envoyerTexte(phone, "Format non reconnu. Envoie : *Nom du compte, Montant* (ex: Jean Mballa, 5000)\n\n💡 Tape AIDE si tu es perdu.", phoneId);
    }

    await supabase.from('conversations').delete().eq('phone_number', phone);
    await supabase.from('recharge_requests').insert({ phone_number: phone, payer_name: payerName, amount });
    return await envoyerTexte(phone, "✅ *Demande transmise.*\n\nTu recevras une confirmation dès que le paiement est vérifié.", phoneId);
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
      return await envoyerTexte(phone, "Aucun article reconnu. Format attendu : *Nom, Prix*, un par ligne.\n\n💡 Tape AIDE si tu es perdu.", phoneId);
    }

    await supabase.from('products').insert(items);
    await supabase.from('conversations').delete().eq('phone_number', phone);

    let msg = `✅ *${items.length} article(s) ajouté(s)* à ton catalogue.`;
    if (invalidLines.length > 0) msg += `\n⚠️ ${invalidLines.length} ligne(s) ignorée(s).`;
    return await envoyerTexte(phone, msg, phoneId);
  }

  // Sélection groupée d'articles depuis la liste catalogue
  if (conv && conv.step === 'CATALOG_BULK_SELECT' && text && !text.toLowerCase().startsWith('client:')) {
    const existingItems = conv.data && conv.data.items ? conv.data.items : [];
    const { items, invalidLines } = await traiterSelectionGroupee(phone, user, text, existingItems);

    if (items.length === existingItems.length) {
      const { data: sesArticles } = await supabase.from('products').select('name').eq('user_phone', phone).limit(2);
      const exemple = (sesArticles || []).map(a => a.name).join(', ') || 'Robe';
      return await envoyerTexte(phone,
        `Aucun article reconnu. Écris le nom exactement comme dans ton catalogue.\n\n_Exemple avec tes articles :_\n${exemple}${sesArticles && sesArticles[0] ? ', 2' : ''}\n\n💡 Tape AIDE si tu es perdu.`,
        phoneId);
    }

    const panierExistant = existingItems.length > 0;
    if (!panierExistant && (!user.receipt_quota || user.receipt_quota <= 0)) {
      return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
    }

    await supabase.from('conversations').update({ step: 'CART_ACTIVE', data: { items } }).eq('phone_number', phone);

    if (invalidLines.length > 0) {
      await envoyerTexte(phone, `⚠️ Non reconnu : ${invalidLines.join(' / ')}`, phoneId);
    }
    return await envoyerBoutonsCart(phone, items, phoneId);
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
      return await demarrerChoixReseauPawaPay(phone, phoneId, pack, payerPhone);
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
              body: { text: 'Trop de numéros invalides.' },
              action: { buttons: [{ type: 'reply', reply: { id: 'pawapay_cancel', title: 'Annuler' } }] }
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
      "Ce numéro n'est pas valide. Écris-le comme ceci : 6XX XX XX XX",
      phoneId);
  }

  // Panier catalogue en cours (CART_ACTIVE) : ne jamais basculer en Mode Express ni effacer la conversation
  if (conv && conv.step === 'CART_ACTIVE' && text && text.includes(',')) {
    await envoyerTexte(phone, "Tu as une vente en cours. Termine-la ou annule-la avec les boutons.", phoneId);
    return await envoyerBoutonsCart(phone, conv.data.items, phoneId);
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
      if (user.receipt_quota <= 0) {
        return await envoyerTexte(phone, t(user, 'quota_warning'), phoneId);
      }
      await autoSaveProducts(user.phone_number, items);
      return await afficherRecuEbauche(phone, user, items, clientName, phoneId);
    } else {
      const { data: sesArticles } = await supabase.from('products').select('name').eq('user_phone', phone).limit(2);
      const exemple = (sesArticles || []).map(a => a.name).join(', ');
      return await envoyerTexte(phone,
        `Format non reconnu. Écris : Article, Quantité, Prix\n\n_Exemple${exemple ? ' avec tes articles' : ''} :_\n${exemple || 'Robe'}, 2, 10000\n\n💡 Tape *AIDE* si tu es perdu.`,
        phoneId);
    }
  }

  // MENU PAR DÉFAUT SI AUCUNE COMMANDE N'EST RECONNUE
  const defaultMessage = `${t(user, 'welcome')}\n\n${t(user, 'express_prompt')}\n\n💡 *AIDE* pour toutes les commandes, *MENU* pour naviguer.`;
  return await envoyerTexte(phone, defaultMessage, phoneId);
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
      }

      traiterMessageEntrant(phone, text, interactiveId, phoneId, imageId).catch(err => {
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
