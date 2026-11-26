'use strict';

// Lit products.json, vérifie chaque entrée et construit le catalogue.
// Une entrée invalide est ignorée avec un avertissement : le JSON est souvent édité
// sur github.com, sans validation du schéma.

const STATUS_LABELS = {
  dispo: 'Dispo',
  'bientot-epuise': 'Bientôt épuisé',
  epuise: 'Épuisé',
  'sur-demande': 'Sur demande',
};
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_PATTERN = /^\+\d{6,15}$/;
const EAGER_IMAGES = 2;

const money = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const grams = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isOptionalText = (value) => value === undefined || typeof value === 'string';
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const roundCents = (value) => Math.round(value * 100) / 100;

function parisToday() {
  // sv-SE donne AAAA-MM-JJ, comparable directement aux dates du JSON.
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
}

function warn(where, problems) {
  console.warn(`[buy-me-plane] ${where} ignoré : ${problems.join(', ')}`);
}

// --- Vérifications -------------------------------------------------------------

function checkId(id, seenIds) {
  if (!isText(id) || !ID_PATTERN.test(id)) return 'id invalide';
  if (seenIds.has(id)) return `id « ${id} » en double`;
  return null;
}

function checkTiers(tiers) {
  if (tiers === undefined) return [];
  if (!Array.isArray(tiers) || tiers.length === 0) return ['priceTiers doit être une liste non vide'];
  const problems = [];
  tiers.forEach((tier, i) => {
    if (!isObject(tier)) return problems.push(`priceTiers[${i}] invalide`);
    if (!Number.isInteger(tier.qty) || tier.qty < 1) problems.push(`priceTiers[${i}].qty invalide`);
    if (!isNumber(tier.price) || tier.price < 0) problems.push(`priceTiers[${i}].price invalide`);
    if (tier.bonusQty !== undefined && (!Number.isInteger(tier.bonusQty) || tier.bonusQty < 0)) {
      problems.push(`priceTiers[${i}].bonusQty invalide`);
    }
    if (!isOptionalText(tier.note)) problems.push(`priceTiers[${i}].note invalide`);
  });
  return problems;
}

function checkCategory(category, seenIds) {
  if (!isObject(category)) return ['pas un objet'];
  const problems = [];
  const idProblem = checkId(category.id, seenIds);
  if (idProblem) problems.push(idProblem);
  if (!isText(category.name)) problems.push('name manquant');
  if (!Array.isArray(category.products)) problems.push('products doit être une liste');
  if (!isOptionalText(category.intro)) problems.push('intro invalide');
  if (!isOptionalText(category.unit)) problems.push('unit invalide');
  if (category.seasonal !== undefined) {
    const s = category.seasonal;
    if (!isObject(s)) problems.push('seasonal invalide');
    else {
      if (!DATE_PATTERN.test(s.until ?? '')) problems.push('seasonal.until doit être AAAA-MM-JJ');
      if (s.from !== undefined && !DATE_PATTERN.test(s.from)) problems.push('seasonal.from doit être AAAA-MM-JJ');
      if (!isText(s.label)) problems.push('seasonal.label manquant');
      if (!isOptionalText(s.title)) problems.push('seasonal.title invalide');
    }
  }
  return problems.concat(checkTiers(category.priceTiers));
}

function checkProduct(product, hasTiers, seenIds) {
  if (!isObject(product)) return ['pas un objet'];
  const problems = [];
  const idProblem = checkId(product.id, seenIds);
  if (idProblem) problems.push(idProblem);
  if (!isText(product.name)) problems.push('name manquant');
  if (!isText(product.status) || !has(STATUS_LABELS, product.status)) problems.push('status inconnu');
  for (const key of ['tagline', 'description', 'origin']) {
    if (!isOptionalText(product[key])) problems.push(`${key} invalide`);
  }
  if (product.photos !== undefined && !(Array.isArray(product.photos) && product.photos.every(isText))) {
    problems.push('photos invalide');
  }

  const onRequest = product.status === 'sur-demande';
  const { formats } = product;
  if (formats === undefined && onRequest) return problems;
  if (!Array.isArray(formats) || formats.length === 0) return problems.concat('formats manquants');
  formats.forEach((format, i) => {
    if (!isObject(format)) return problems.push(`formats[${i}] invalide`);
    if (!isNumber(format.weightG) || format.weightG <= 0) problems.push(`formats[${i}].weightG invalide`);
    if (format.price !== undefined && (!isNumber(format.price) || format.price < 0)) {
      problems.push(`formats[${i}].price invalide`);
    }
    if (format.price === undefined && !hasTiers && !onRequest) problems.push(`formats[${i}].price manquant`);
    if (!isOptionalText(format.label)) problems.push(`formats[${i}].label invalide`);
  });
  return problems;
}

function isShownToday(category, today) {
  const { seasonal } = category;
  if (!seasonal) return true;
  return today <= seasonal.until && (!seasonal.from || today >= seasonal.from);
}

// --- Prix ----------------------------------------------------------------------

// Prix d'une unité dans une catégorie avec grille : celui de la plus petite quantité.
function tierUnitPrice(tiers) {
  if (!tiers) return null;
  const smallest = tiers.reduce((a, b) => (b.qty < a.qty ? b : a));
  return roundCents(smallest.price / smallest.qty);
}

function formatPrice(format, unitPrice) {
  return format.price ?? unitPrice;
}

function pricePerKg(price, weightG) {
  return roundCents(price / (weightG / 1000));
}

function startingPriceText(product, unitPrice) {
  if (product.status === 'sur-demande' || !product.formats) return 'Prix sur demande';
  const smallest = product.formats.reduce((a, b) => (b.weightG < a.weightG ? b : a));
  const price = formatPrice(smallest, unitPrice);
  if (price === undefined || price === null) return 'Prix sur demande';
  const several = product.formats.length > 1 || unitPrice !== null;
  return several ? `dès ${money.format(price)}` : money.format(price);
}

function plural(unit, count) {
  return count > 1 && !unit.endsWith('s') ? `${unit}s` : unit;
}

// --- Rendu ---------------------------------------------------------------------

function cloneTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

function setText(element, text) {
  if (isText(text)) {
    element.textContent = text;
    element.hidden = false;
  } else {
    element.hidden = true;
  }
}

function renderTiers(category) {
  const unit = isText(category.unit) ? category.unit.trim() : 'unité';
  const table = document.createElement('table');
  table.className = 'price-table price-table--tiers';
  table.createCaption().textContent = 'Prix dégressifs';
  const head = table.createTHead().insertRow();
  for (const label of ['Quantité', 'Prix', `Prix par ${unit}`]) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    head.append(th);
  }
  const body = table.createTBody();
  for (const tier of category.priceTiers) {
    const total = tier.qty + (tier.bonusQty ?? 0);
    const row = body.insertRow();
    const qty = row.insertCell();
    qty.textContent = `${tier.qty} ${plural(unit, tier.qty)}${isText(tier.note) ? ` ${tier.note}` : ''}`;
    row.insertCell().textContent = money.format(tier.price);
    const per = row.insertCell();
    per.textContent = money.format(roundCents(tier.price / total));
    if (total !== tier.qty) per.textContent += ` (sur ${total} ${plural(unit, total)})`;
  }
  return table;
}

function renderMedia(product, category, eager) {
  const photo = product.photos?.[0];
  if (!photo) {
    const placeholder = document.createElement('span');
    placeholder.className = 'product__placeholder';
    placeholder.dataset.category = category.id;
    placeholder.setAttribute('aria-hidden', 'true');
    placeholder.textContent = category.name.trim().charAt(0);
    return placeholder;
  }
  const img = document.createElement('img');
  const small = photo.replace(/\.webp$/, '-600.webp');
  img.src = small;
  img.srcset = `${small} 600w, ${photo} 1200w`;
  img.sizes = '(min-width: 768px) 10rem, 6rem';
  img.width = 600;
  img.height = 600;
  img.alt = isText(product.tagline) ? `${product.name}, ${product.tagline}` : product.name;
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
  return img;
}

function renderFormats(table, product, unitPrice) {
  if (product.status === 'sur-demande' || !product.formats) return;
  const body = table.tBodies[0];
  for (const format of product.formats) {
    const price = formatPrice(format, unitPrice);
    const row = body.insertRow();
    const label = `${grams.format(format.weightG)} g`;
    row.insertCell().textContent = isText(format.label) ? `${label} · ${format.label}` : label;
    row.insertCell().textContent = price === null || price === undefined ? 'Sur demande' : money.format(price);
    row.insertCell().textContent =
      price === null || price === undefined ? '—' : `${money.format(pricePerKg(price, format.weightG))}/kg`;
  }
  table.hidden = false;
}

function renderProduct(product, category, unitPrice, eager) {
  const card = cloneTemplate('tpl-product');
  card.id = product.id;
  card.classList.add(`product--${product.status}`);
  card.querySelector('.product__media').append(renderMedia(product, category, eager));
  card.querySelector('.product__name').textContent = product.name;

  const badge = card.querySelector('.badge');
  badge.textContent = STATUS_LABELS[product.status];
  badge.classList.add(`badge--${product.status}`);

  card.querySelector('.product__price').textContent = startingPriceText(product, unitPrice);
  setText(card.querySelector('.product__tagline'), product.tagline);
  setText(card.querySelector('.product__description'), product.description);
  setText(card.querySelector('.product__origin'), product.origin);
  renderFormats(card.querySelector('.product__formats'), product, unitPrice);

  // Ouvrir une fiche met son ancre dans l'URL, pour copier un lien direct.
  card.addEventListener('toggle', () => {
    if (card.open && location.hash !== `#${product.id}`) history.replaceState(null, '', `#${product.id}`);
  });
  return card;
}

function renderCategory(category, products, imageBudget) {
  const section = cloneTemplate('tpl-category');
  section.id = category.id;
  const titleId = `${category.id}-titre`;
  section.setAttribute('aria-labelledby', titleId);
  const title = section.querySelector('.category__title');
  title.id = titleId;
  title.textContent = category.name;
  setText(section.querySelector('.category__intro'), category.intro);

  if (category.seasonal) {
    section.classList.add('category--seasonal');
    const kicker = section.querySelector('.category__kicker');
    if (isText(category.seasonal.title)) kicker.textContent = category.seasonal.title;
    kicker.hidden = false;
    setText(section.querySelector('.category__deadline'), category.seasonal.label);
  }

  const unitPrice = tierUnitPrice(category.priceTiers);
  if (category.priceTiers) {
    const tiers = section.querySelector('.category__tiers');
    tiers.append(renderTiers(category));
    tiers.hidden = false;
  }

  const list = section.querySelector('.category__products');
  for (const product of products) {
    list.append(renderProduct(product, category, unitPrice, imageBudget.count-- > 0));
  }
  return section;
}

function prepareCategories(data, today) {
  const seenIds = new Set();
  const prepared = [];
  data.categories.forEach((category, i) => {
    const problems = checkCategory(category, seenIds);
    if (problems.length) return warn(`categories[${i}]`, problems);
    seenIds.add(category.id);
    if (!isShownToday(category, today)) return;

    const hasTiers = category.priceTiers !== undefined;
    const products = category.products.filter((product, j) => {
      const productProblems = checkProduct(product, hasTiers, seenIds);
      if (productProblems.length) {
        warn(`${category.id}.products[${j}]`, productProblems);
        return false;
      }
      seenIds.add(product.id);
      return true;
    });
    // Les épuisés restent visibles, en fin de catégorie (tri stable).
    products.sort((a, b) => (a.status === 'epuise') - (b.status === 'epuise'));
    if (products.length) prepared.push({ category, products });
  });
  return prepared;
}

function applyContact(contact) {
  if (!isObject(contact) || !PHONE_PATTERN.test(contact.phone ?? '') || !isText(contact.display)) {
    console.warn('[buy-me-plane] contact invalide dans products.json : le numéro de index.html est conservé.');
    return;
  }
  document.querySelectorAll('.js-call').forEach((link) => (link.href = `tel:${contact.phone}`));
  document.querySelectorAll('.js-sms').forEach((link) => (link.href = `sms:${contact.phone}`));
  document.querySelectorAll('.js-phone-display').forEach((span) => (span.textContent = contact.display));
}

function openFromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  if (target instanceof HTMLDetailsElement) target.open = true;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
}

function showStatus(message) {
  const status = document.getElementById('catalogue-status');
  status.textContent = message;
  status.hidden = false;
}

async function main() {
  let data;
  try {
    const response = await fetch('products.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
    if (!isObject(data) || !Array.isArray(data.categories)) throw new Error('categories manquant');
  } catch (error) {
    console.error('[buy-me-plane] catalogue illisible :', error);
    showStatus('Catalogue momentanément indisponible. Pour commander, appelez ou envoyez un SMS.');
    return;
  }

  const prepared = prepareCategories(data, parisToday());
  // Les offres de saison passent devant, dans l'ordre du JSON ; le budget d'images
  // chargées tout de suite suit donc cet ordre d'affichage.
  const imageBudget = { count: EAGER_IMAGES };
  const seasonal = document.getElementById('seasonal');
  const permanent = document.getElementById('permanent');
  for (const isSeasonal of [true, false]) {
    for (const { category, products } of prepared) {
      if (Boolean(category.seasonal) !== isSeasonal) continue;
      (isSeasonal ? seasonal : permanent).append(renderCategory(category, products, imageBudget));
    }
  }
  if (!prepared.length) showStatus('Aucun produit pour le moment. Pour toute question, appelez ou envoyez un SMS.');

  applyContact(data.contact);
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
}

main();
