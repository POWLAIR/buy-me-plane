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
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const LAYOUTS = ['cards', 'list'];
const EAGER_IMAGES = 3;
// Au-delà, les cartes suivantes se rangent derrière un bouton « Voir les N autres ».
const VISIBLE_CARDS = 8;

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
  for (const key of ['intro', 'unit', 'short', 'photo']) {
    if (!isOptionalText(category[key])) problems.push(`${key} invalide`);
  }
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

// Les sous-sections d'une catégorie (« Coffrets », « Chocolats »…) : leur nom s'affiche
// au-dessus de chaque produit. Une sous-section mal écrite est ignorée seule.
function validGroups(category, seenIds) {
  if (category.groups === undefined) return [];
  if (!Array.isArray(category.groups)) {
    warn(`${category.id}.groups`, ['doit être une liste']);
    return [];
  }
  return category.groups.filter((group, i) => {
    const problems = [];
    if (!isObject(group)) problems.push('pas un objet');
    else {
      const idProblem = checkId(group.id, seenIds);
      if (idProblem) problems.push(idProblem);
      if (!isText(group.name)) problems.push('name manquant');
      if (!isOptionalText(group.short)) problems.push('short invalide');
    }
    if (problems.length) {
      warn(`${category.id}.groups[${i}]`, problems);
      return false;
    }
    seenIds.add(group.id);
    return true;
  });
}

function checkProduct(product, hasTiers, seenIds) {
  if (!isObject(product)) return ['pas un objet'];
  const problems = [];
  const idProblem = checkId(product.id, seenIds);
  if (idProblem) problems.push(idProblem);
  if (!isText(product.name)) problems.push('name manquant');
  if (!isText(product.status) || !has(STATUS_LABELS, product.status)) problems.push('status inconnu');
  for (const key of ['tagline', 'description', 'origin', 'group']) {
    if (!isOptionalText(product[key])) problems.push(`${key} invalide`);
  }
  if (product.customizable !== undefined && typeof product.customizable !== 'boolean') problems.push('customizable invalide');
  if (product.photos !== undefined && !(Array.isArray(product.photos) && product.photos.every(isText))) {
    problems.push('photos invalide');
  }

  const onRequest = product.status === 'sur-demande';
  const { formats } = product;
  if (formats === undefined && onRequest) return problems;
  if (!Array.isArray(formats) || formats.length === 0) return problems.concat('formats manquants');
  formats.forEach((format, i) => {
    if (!isObject(format)) return problems.push(`formats[${i}] invalide`);
    if (format.weightG !== undefined && (!isNumber(format.weightG) || format.weightG <= 0)) {
      problems.push(`formats[${i}].weightG invalide`);
    }
    if (format.price !== undefined && (!isNumber(format.price) || format.price < 0)) {
      problems.push(`formats[${i}].price invalide`);
    }
    if (format.price === undefined && !hasTiers && !onRequest) problems.push(`formats[${i}].price manquant`);
    if (!isOptionalText(format.label)) problems.push(`formats[${i}].label invalide`);
  });
  return problems;
}

// Un choix du volet (le miel d'un coffret, la composition d'un ballotin) : une liste
// écrite (items) ou les produits d'un rayon (from). Sans l'un ni l'autre, c'est une
// partie fixe, montrée comme incluse (la tablette du grand coffret).
function checkChoice(choice) {
  if (!isObject(choice)) return ['pas un objet'];
  const problems = [];
  if (!isText(choice.label)) problems.push('label manquant');
  if (choice.items !== undefined && choice.from !== undefined) problems.push('items ou from, pas les deux');
  if (choice.items !== undefined && !(Array.isArray(choice.items) && choice.items.length > 0 && choice.items.every(isText))) {
    problems.push('items doit être une liste de textes');
  }
  if (choice.from !== undefined) {
    if (!isObject(choice.from) || !isText(choice.from.category)) problems.push('from.category manquant');
    else if (choice.from.maxPrice !== undefined && !isNumber(choice.from.maxPrice)) problems.push('from.maxPrice invalide');
  }
  if (choice.multiple !== undefined && typeof choice.multiple !== 'boolean') problems.push('multiple invalide');
  if (!isOptionalText(choice.default)) problems.push('default invalide');
  return problems;
}

// Un produit à plusieurs formats ou à composer (un ballotin, un coffret) s'ouvre pour
// choisir ; les autres s'ajoutent d'un geste depuis leur carte.
const hasChoices = (product) => (product.formats?.length ?? 0) > 1 || Boolean(product.choices?.length);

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

function plural(unit, count) {
  return count > 1 && !unit.endsWith('s') ? `${unit}s` : unit;
}

function weightText(weightG) {
  return `${grams.format(weightG)} g`;
}

// Le prix de la carte : celui du plus petit format, précédé de « dès » quand les
// formats n'ont pas tous le même prix.
function cardPrice(product, unitPrice) {
  if (product.status === 'sur-demande') return null;
  const prices = (product.formats ?? []).map((format) => formatPrice(format, unitPrice)).filter(isNumber);
  if (!prices.length) return null;
  const cheapest = Math.min(...prices);
  return { value: cheapest, from: new Set(prices).size > 1 };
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

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function svg(paths) {
  const span = make('span', 'icon');
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24">${paths}</svg>`;
  return span;
}

const PATH_PICTURE = '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>';
const PATH_CALENDAR = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>';
const PATH_CHEVRON = '<path d="M6 9l6 6 6-6"/>';
const PATH_EXTERNAL = '<path d="M7 17L17 7M8 7h9v9"/>';
const PATH_PLUS = '<path d="M12 5v14M5 12h14"/>';
const PATH_CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
const PATH_OPTIONS = '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>';
const PATH_SPARKLE = '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>';

function fillDate(element, label) {
  if (!isText(label)) return;
  element.replaceChildren(svg(PATH_CALENDAR), document.createTextNode(label));
  element.hidden = false;
}

function photoElement(photo, alt, eager, sizes) {
  const img = document.createElement('img');
  const small = photo.replace(/\.webp$/, '-600.webp');
  img.src = small;
  img.srcset = `${small} 600w, ${photo} 1200w`;
  img.sizes = sizes;
  img.width = 600;
  img.height = 600;
  img.alt = alt;
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
  // Fondu à l'arrivée de la photo, au lieu d'une apparition brutale (styles.css).
  if (!img.complete) {
    img.classList.add('is-loading');
    const shown = () => img.classList.remove('is-loading');
    img.addEventListener('load', shown, { once: true });
    img.addEventListener('error', shown, { once: true });
  }
  return img;
}

// Pot dessiné, rempli de la couleur du produit, pour les miels et confitures sans photo.
const JAR = '<svg class="jar" viewBox="0 0 64 64"><rect class="jar__lid" x="19" y="9" width="26" height="8" rx="2"/>'
  + '<path class="jar__body" d="M20 19h24a5 5 0 0 1 5 5v26a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8V24a5 5 0 0 1 5-5z"/>'
  + '<rect class="jar__label" x="20" y="31" width="24" height="14" rx="2"/></svg>';

// decorative : l'image d'une carte bouton, dont le nom suit en texte.
function renderMedia(product, eager, layout, decorative = false) {
  const photo = product.photos?.[0];
  if (photo) {
    const alt = isText(product.tagline) ? `${product.name}, ${product.tagline}` : product.name;
    const sizes = { list: '3rem', tile: '5rem', sheet: '(min-width: 480px) 28rem, 100vw' }[layout] ?? '(min-width: 768px) 30vw, 50vw';
    return photoElement(photo, decorative ? '' : alt, eager, sizes);
  }
  // Sans photo : un pot de la couleur du produit (un miel, une confiture),
  // ou « Photo à venir ».
  if (COLOR_PATTERN.test(product.color ?? '')) {
    const swatch = make('span', 'swatch');
    swatch.style.setProperty('--swatch', product.color);
    swatch.setAttribute('aria-hidden', 'true');
    swatch.innerHTML = JAR;
    return swatch;
  }
  const tile = make('span', 'placeholder');
  tile.setAttribute('aria-hidden', 'true');
  tile.append(svg(PATH_PICTURE));
  if (layout !== 'list' && layout !== 'tile') tile.append(make('span', '', 'Photo à venir'));
  return tile;
}

function renderPrice(element, product, unitPrice) {
  const price = cardPrice(product, unitPrice);
  if (!price) {
    element.textContent = 'Prix sur demande';
    element.classList.add('product__price--ask');
    return;
  }
  if (price.from) element.append(make('small', '', 'dès '));
  element.append(money.format(price.value));
}

function formatText(format) {
  const weight = isNumber(format?.weightG) ? weightText(format.weightG) : null;
  const label = isText(format?.label) ? format.label : null;
  if (weight && label) return `${weight} (${label})`;
  return weight ?? label ?? '';
}

// Tous les produits affichés, par id : la carte, le volet et le panier y puisent.
const catalog = new Map();
// Les sections du panier et du message, dans l'ordre de la page : { key, title, category }.
const cartSections = [];

function renderProduct(product, ctx) {
  const card = cloneTemplate('tpl-product');
  card.id = product.id;
  card.classList.add(`product--${product.status}`);
  const media = card.querySelector('.product__media');
  media.prepend(renderMedia(product, ctx.eager, ctx.layout, true));
  if (product.status === 'epuise' || product.status === 'bientot-epuise') {
    setText(media.querySelector('.product__badge'), STATUS_LABELS[product.status]);
  }

  setText(card.querySelector('.product__kicker'), ctx.kicker);
  card.querySelector('.product__name').textContent = product.name;
  setText(card.querySelector('.product__tagline'), product.tagline);
  renderPrice(card.querySelector('.product__price'), product, ctx.unitPrice);
  const status = card.querySelector('.status');
  setText(status, statusLabel(product));
  status.classList.add(`status--${product.status}`);

  // Le clic ouvre le volet du produit, d'où on l'ajoute au panier.
  card.querySelector('.product__summary').addEventListener('click', () => openProduct(product.id));
  if (ctx.layout === 'cards' && product.status !== 'epuise') {
    card.classList.add('product--quick');
    card.append(hasChoices(product) ? optionsBadge() : quickAddButton(product));
  }
  return card;
}

// À la place du « + », une icône signale un choix à faire : le clic traverse jusqu'à
// la carte, qui ouvre le volet.
function optionsBadge() {
  const badge = svg(PATH_OPTIONS);
  badge.classList.add('product__add', 'product__add--options');
  return badge;
}

// « Dispo » est l'état normal : seuls les autres statuts s'affichent.
function statusLabel(product) {
  return product.status === 'dispo' ? '' : STATUS_LABELS[product.status];
}

// Ajout rapide : le « + » de la carte ajoute une unité sans ouvrir le volet.
function quickAddButton(product) {
  const button = make('button', 'product__add');
  button.type = 'button';
  button.setAttribute('aria-label', `Ajouter ${product.name} au panier`);
  button.append(svg(PATH_PLUS), svg(PATH_CHECK));
  button.addEventListener('click', () => {
    addToCart(product.id, 0, 1);
    button.classList.add('product__add--done');
    clearTimeout(quickAddButton.timers.get(button));
    quickAddButton.timers.set(button, setTimeout(() => button.classList.remove('product__add--done'), 1200));
  });
  return button;
}
quickAddButton.timers = new Map();

function renderTiers(category, products) {
  const unit = isText(category.unit) ? category.unit.trim() : 'unité';
  // « Prix au pot de 500 g » quand tous les produits ont le même poids unique.
  const weights = new Set(products.flatMap((p) => (p.formats ?? []).map((f) => f.weightG)).filter(isNumber));
  const head = weights.size === 1 ? `Prix au ${unit} de ${weightText([...weights][0])}` : `Prix au ${unit}`;
  const perUnit = category.priceTiers.map((tier) => roundCents(tier.price / (tier.qty + (tier.bonusQty ?? 0))));
  const best = Math.min(...perUnit);

  const wrap = make('div', 'tiers');
  wrap.append(make('p', 'tiers__head', head));
  const list = make('ul', 'tiers__list');
  category.priceTiers.forEach((tier, i) => {
    const total = tier.qty + (tier.bonusQty ?? 0);
    const item = make('li', 'tier');
    const qty = `${tier.qty} ${plural(unit, tier.qty)}`;
    item.append(make('span', 'tier__qty', isText(tier.note) ? `${qty} ${tier.note}` : qty));
    item.append(make('b', 'tier__total', money.format(tier.price)));
    if (total > 1) {
      const per = make('span', 'tier__per', `soit ${money.format(perUnit[i])} le ${unit}`);
      if (perUnit[i] === best && category.priceTiers.length > 1) {
        item.classList.add('tier--best');
        per.append(make('span', 'tag', 'Meilleur prix'));
      }
      item.append(per);
    }
    list.append(item);
  });
  wrap.append(list);
  return wrap;
}

function makeGrid(cards) {
  const grid = make('div', 'products');
  grid.append(...cards);
  return grid;
}

function renderCategory(category, products, groups, imageBudget) {
  const section = cloneTemplate('tpl-category');
  const layout = category.layout ?? 'cards';
  section.id = category.id;
  section.classList.add(`category--${layout}`);
  const titleId = `${category.id}-titre`;
  section.setAttribute('aria-labelledby', titleId);
  const title = section.querySelector('.category__title');
  title.id = titleId;
  title.textContent = category.name;
  setText(section.querySelector('.category__intro'), category.intro);
  if (layout === 'cards') {
    setText(section.querySelector('.category__count'), `${products.length} ${plural('produit', products.length)}`);
  }

  if (isText(category.photo)) {
    const banner = section.querySelector('.category__banner');
    banner.append(photoElement(category.photo, category.name, imageBudget.count-- > 0, '(min-width: 768px) 50vw, 100vw'));
    banner.hidden = false;
    section.classList.add('category--banner');
  }

  if (category.seasonal) {
    section.classList.add('category--seasonal');
    setText(section.querySelector('.category__eyebrow'), category.seasonal.title ?? 'Offre de saison');
    fillDate(section.querySelector('.category__date'), category.seasonal.label);
  }

  const unitPrice = tierUnitPrice(category.priceTiers);
  let tiersTable = null;
  if (category.priceTiers) {
    section.classList.add('category--tiers');
    const tiers = section.querySelector('.category__tiers');
    tiersTable = renderTiers(category, products);
    tiers.append(tiersTable);
    tiers.hidden = false;
  }
  // Le panier et le message suivent les sous-sections (Coffrets, Chocolats…), sauf dans
  // un rayon à grille de prix, où les variétés se mélangent.
  const splitCart = groups.length > 0 && !category.priceTiers;
  if (splitCart) for (const g of groups) cartSections.push({ key: `${category.id}/${g.id}`, title: g.name, category });
  cartSections.push({ key: category.id, title: category.name, category });

  // Les sous-sections ne coupent plus la grille : leur nom passe au-dessus de chaque
  // produit, et les produits suivent l'ordre des sous-sections.
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const order = (p) => (groupName.has(p.group) ? groups.findIndex((g) => g.id === p.group) : groups.length);
  // Les épuisés restent en fin de rayon, quelle que soit leur sous-section.
  const soldOut = (p) => Number(p.status === 'epuise');
  const ordered = groups.length ? [...products].sort((a, b) => soldOut(a) - soldOut(b) || order(a) - order(b)) : products;
  const cards = ordered.map((product) => {
    const ctx = {
      product,
      category,
      unitPrice,
      tiers: tiersTable,
      eager: layout === 'cards' && imageBudget.count-- > 0,
      layout,
      kicker: groupName.get(product.group),
      date: category.seasonal?.label,
      cartKey: splitCart && groupName.has(product.group) ? `${category.id}/${product.group}` : category.id,
    };
    catalog.set(product.id, ctx);
    const card = renderProduct(product, ctx);
    if (groupName.has(product.group)) card.dataset.group = product.group;
    return card;
  });
  // Chaque sous-section a son ancre (#chocolats) en tête de sa première carte.
  const anchored = new Set();
  for (const card of cards) {
    const { group } = card.dataset;
    if (!group || anchored.has(group)) continue;
    anchored.add(group);
    const anchor = make('span', 'anchor');
    anchor.id = group;
    card.prepend(anchor);
  }

  const list = section.querySelector('.category__products');
  list.id = `${category.id}-produits`;
  if (layout === 'list' || cards.length <= VISIBLE_CARDS + 2) {
    list.append(makeGrid(cards));
    return section;
  }
  // Un long rayon montre ses premières cartes, puis « Voir les N autres » (details natif).
  const rest = cards.slice(VISIBLE_CARDS);
  const more = make('details', 'more');
  const summary = make('summary', 'button more__toggle');
  summary.append(make('span', '', `Voir les ${rest.length} autres`), svg(PATH_CHEVRON));
  more.append(summary, makeGrid(rest));
  more.addEventListener('toggle', () => {
    // Le focus passe à la première carte révélée, sans faire défiler la page
    // (sinon il couperait le défilement vers une fiche ouverte par son ancre).
    if (more.open) rest[0].querySelector('summary, .product__summary')?.focus?.({ preventScroll: true });
  });
  list.append(makeGrid(cards.slice(0, VISIBLE_CARDS)), more);
  return section;
}

// --- Volets ------------------------------------------------------------------------

// Un volet est un <dialog> modal : Échap le ferme, le focus y reste, puis revient
// sur l'élément qui l'a ouvert. Un clic sur le fond le ferme aussi.
// Sur mobile, c'est un bottom sheet : il descend en se fermant, et on peut le tirer vers le bas.
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isBottomSheet = () => window.matchMedia('(max-width: 767.98px)').matches;

// Ouverture : le volet s'affiche à sa place cachée (en bas, ou à droite dès 768 px),
// puis glisse en place. Lancé ici plutôt qu'avec @starting-style, que tous les
// navigateurs ne connaissent pas encore.
function openDrawer(dialog) {
  if (dialog.open) return;
  dialog.classList.add('drawer--entering');
  dialog.showModal();
  // Lire le style fige la position cachée du volet et du fond : sans ça, le navigateur
  // ne verrait que la position finale et n'animerait rien.
  void getComputedStyle(dialog).transform;
  void getComputedStyle(dialog, '::backdrop').opacity;
  dialog.classList.remove('drawer--entering');
}

function closeDrawer(dialog) {
  if (!dialog.open || dialog.classList.contains('drawer--closing')) return;
  let timer = null;
  const finish = (animated = true) => {
    clearTimeout(timer);
    dialog.removeEventListener('transitionend', onEnd);
    // Rouvert pendant la fermeture : on le laisse ouvert.
    if (animated && !dialog.classList.contains('drawer--closing')) return;
    dialog.classList.remove('drawer--closing');
    dialog.style.removeProperty('--drag');
    dialog.close();
  };
  const onEnd = (event) => {
    if (event.target === dialog && event.propertyName === 'transform') finish();
  };
  // Le volet repart de là où le doigt l'a laissé : la transition part de sa position réelle.
  dialog.style.transform = '';
  if (prefersReducedMotion()) return finish(false);
  dialog.classList.add('drawer--closing');
  dialog.addEventListener('transitionend', onEnd);
  // Filet de sécurité si la transition ne se termine pas (onglet en arrière-plan…).
  timer = setTimeout(finish, 600);
}

// Tirer le volet vers le bas, par la poignée, la barre du haut ou le contenu quand il
// est remonté tout en haut : il suit le doigt, se ferme au-delà d'un quart de sa hauteur
// ou sur un geste vif, sinon revient en place. Le fond s'éclaircit en suivant.
function setupSwipe(dialog) {
  let drag = null;
  let frame = 0;
  // Une seule mise à jour par image affichée, quel que soit le rythme des événements.
  const paint = () => {
    frame = 0;
    if (!drag) return;
    dialog.style.transform = `translateY(${drag.dy}px)`;
    dialog.style.setProperty('--drag', String(Math.min(1, drag.dy / drag.height)));
  };
  const start = (source, y) => {
    const now = performance.now();
    drag = { source, y, dy: 0, height: dialog.offsetHeight, last: { y, time: now }, velocity: 0 };
    dialog.classList.add('drawer--dragging');
  };
  const move = (y) => {
    const now = performance.now();
    const elapsed = now - drag.last.time;
    // Vitesse du moment (px/ms), lissée : c'est l'élan au lâcher qui compte, pas la moyenne du geste.
    if (elapsed > 0) drag.velocity = 0.8 * ((y - drag.last.y) / elapsed) + 0.2 * drag.velocity;
    drag.last = { y, time: now };
    drag.dy = Math.max(0, y - drag.y);
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const end = () => {
    const { dy, height, velocity, last } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    frame = 0;
    dialog.classList.remove('drawer--dragging');
    // Un doigt resté immobile avant de lâcher n'a plus d'élan.
    const flung = velocity > 0.4 && performance.now() - last.time < 100;
    if (dy > height * 0.25 || (dy > 20 && flung)) closeDrawer(dialog);
    else {
      dialog.style.transform = '';
      dialog.style.removeProperty('--drag');
    }
  };

  for (const handle of dialog.querySelectorAll('.drawer__grab, .drawer__bar')) {
    handle.addEventListener('pointerdown', (event) => {
      if (drag || !isBottomSheet() || event.button !== 0 || event.target.closest('button')) return;
      start(event.pointerId, event.clientY);
      handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (drag?.source === event.pointerId) move(event.clientY);
    });
    const release = (event) => {
      if (drag?.source === event.pointerId) end();
    };
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }

  // Le contenu : un geste vers le bas, commencé alors qu'il est tout en haut, tire le
  // volet ; tout autre geste fait défiler le contenu normalement.
  const body = dialog.querySelector('.drawer__body');
  let touch = null;
  body.addEventListener('touchstart', (event) => {
    const { clientX, clientY } = event.touches[0];
    touch = !drag && body.scrollTop <= 0 && event.touches.length === 1 && isBottomSheet() && !event.target.closest('textarea')
      ? { x: clientX, y: clientY }
      : null;
  }, { passive: true });
  body.addEventListener('touchmove', (event) => {
    if (!touch) return;
    const { clientX, clientY } = event.touches[0];
    if (!drag) {
      const dx = clientX - touch.x;
      const dy = clientY - touch.y;
      // Décidé au premier mouvement, tant que le navigateur n'a pas commencé à défiler.
      if (dy <= 0 || Math.abs(dx) > dy || body.scrollTop > 0 || !event.cancelable) {
        touch = null;
        return;
      }
      start('touch', touch.y);
    }
    event.preventDefault();
    move(clientY);
  }, { passive: false });
  const releaseTouch = () => {
    touch = null;
    if (drag?.source === 'touch') end();
  };
  body.addEventListener('touchend', releaseTouch);
  body.addEventListener('touchcancel', releaseTouch);
}

function setupDrawer(dialog) {
  for (const button of dialog.querySelectorAll('.drawer__close')) {
    button.addEventListener('click', () => closeDrawer(dialog));
  }
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDrawer(dialog);
  });
  // Échap : même fermeture animée que la croix.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDrawer(dialog);
  });
  setupSwipe(dialog);
}

const MAX_QTY = 99;
const sheet = { id: null, qty: 1 };

function setStepper(value) {
  sheet.qty = Math.min(MAX_QTY, Math.max(1, value));
  const drawer = document.getElementById('product-drawer');
  drawer.querySelector('.stepper__value').textContent = String(sheet.qty);
  drawer.querySelector('[data-step="-1"]').disabled = sheet.qty <= 1;
  drawer.querySelector('[data-step="1"]').disabled = sheet.qty >= MAX_QTY;
}

function renderSheetFormats(fieldset, entry) {
  const { product, unitPrice } = entry;
  const formats = product.status === 'sur-demande' ? [] : product.formats ?? [];
  const box = fieldset.querySelector('.formats');
  box.replaceChildren();
  // Un format unique sans poids ni précision n'apprendrait rien de plus que le prix.
  const useful = formats.length > 1 || formats.some((format) => formatText(format) !== '');
  fieldset.hidden = !useful;
  if (!useful) return;
  const choice = formats.length > 1;
  fieldset.querySelector('legend').textContent = choice ? 'Choisir le format' : 'Format';
  formats.forEach((format, i) => {
    const price = formatPrice(format, unitPrice);
    const weight = isNumber(format.weightG) ? weightText(format.weightG) : null;
    const row = make(choice ? 'label' : 'div', 'format');
    if (choice) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'sheet-format';
      input.value = String(i);
      input.checked = i === 0;
      input.className = 'format__radio';
      row.append(input);
    }
    row.append(make('b', 'format__name', weight ?? format.label ?? 'Format'));
    row.append(make('b', 'format__price', isNumber(price) ? money.format(price) : 'Sur demande'));
    row.append(make('span', 'format__label', weight && isText(format.label) ? format.label : ''));
    row.append(
      make('span', 'format__kg', isNumber(price) && isNumber(format.weightG) ? `${money.format(pricePerKg(price, format.weightG))} le kg` : ''),
    );
    box.append(row);
  });
}

const isFixed = (choice) => choice.items === undefined && choice.from === undefined;

// Les options d'un choix : une liste écrite (Truffes…) ou les produits d'un rayon
// (les miels, les bougies à 9 € au plus), sans les épuisés.
function choiceItems(choice) {
  if (isFixed(choice)) return [];
  const items = [];
  if (choice.items) items.push(...choice.items.map((name) => ({ name, product: null })));
  else {
    const { category, maxPrice } = choice.from;
    for (const entry of catalog.values()) {
      if (entry.category.id !== category || entry.product.status === 'epuise') continue;
      const price = cardPrice(entry.product, entry.unitPrice)?.value;
      if (maxPrice !== undefined && !(price <= maxPrice)) continue;
      items.push({ name: entry.product.name, product: entry.product });
    }
  }
  // Un default hors des options (« Bougie à 9 € au hasard ») passe en tête.
  if (isText(choice.default) && !items.some((item) => item.name === choice.default)) {
    items.unshift({ name: choice.default, product: null });
  }
  return items;
}

// Vignette d'une option sans produit, parmi des vignettes photo.
function anyTile() {
  const tile = make('span', 'placeholder');
  tile.setAttribute('aria-hidden', 'true');
  tile.append(svg(PATH_SPARKLE));
  return tile;
}

// Chaque choix est une partie repliable : son titre montre ce qui est choisi, et on
// la déplie pour changer (vignettes photo pour des produits, pastilles pour une liste
// écrite). Un assortiment (multiple) part tout coché ; un choix simple part de son
// default, ou de rien, et reste alors déplié. Une partie fixe s'affiche « Inclus ».
function renderSheetChoices(box, product) {
  box.replaceChildren();
  if (product.status === 'epuise') return;
  const choices = product.choices ?? [];
  choices.forEach((choice, i) => {
    if (isFixed(choice)) {
      const row = make('div', 'choice choice--fixed');
      row.append(make('span', 'choice__label', choice.label), make('span', 'choice__value', 'Inclus'));
      box.append(row);
      return;
    }
    const items = choiceItems(choice);
    if (!items.length) return;
    const tiles = !choice.items;
    const part = make('details', 'choice');
    part.dataset.label = choice.label;
    const head = make('summary', 'choice__head');
    head.append(make('span', 'choice__label', choice.label), make('span', 'choice__value'), svg(PATH_CHEVRON));
    const fieldset = make('fieldset', 'choice__body');
    fieldset.append(make('legend', 'visually-hidden', choice.label));
    const list = make('div', tiles ? 'choice__tiles' : 'choice__chips');
    for (const item of items) {
      const option = make('label', tiles ? 'tile' : 'chip');
      const input = document.createElement('input');
      input.type = choice.multiple ? 'checkbox' : 'radio';
      input.name = `sheet-choice-${i}`;
      input.value = item.name;
      input.checked = choice.multiple || item.name === choice.default;
      input.className = tiles ? 'tile__input' : 'chip__input';
      option.append(input);
      if (tiles) option.append(item.product ? renderMedia(item.product, false, 'tile', true) : anyTile());
      option.append(make('span', tiles ? 'tile__name' : '', item.name));
      list.append(option);
    }
    fieldset.append(list);
    part.append(head, fieldset);
    // Seul choix du produit, ou rien de coché : la partie reste ouverte.
    part.open = choices.length === 1 || !part.querySelector(':checked');
    box.append(part);
  });
  syncChoiceValues(box);
}

// Le titre de chaque partie repliée reprend ce qui est coché.
function syncChoiceValues(box) {
  for (const part of box.querySelectorAll('details.choice')) {
    const names = [...part.querySelectorAll(':checked')].map((input) => input.value);
    const value = part.querySelector('.choice__value');
    value.textContent = names.length ? names.join(', ') : 'À choisir';
    value.classList.toggle('choice__value--todo', !names.length);
  }
}

// Ce qui est coché, choix par choix, dans l'ordre de product.choices.
function sheetPicks(drawer, product) {
  if (!product.choices?.length) return undefined;
  return product.choices.map((choice, i) =>
    [...drawer.querySelectorAll(`input[name="sheet-choice-${i}"]:checked`)].map((input) => input.value));
}

// Mode d'un produit à composer : standard (tel que présenté), compose (ses choix)
// ou custom (« J'aimerais autre chose », prix sur demande). Sans customizable, un
// produit à choix se compose toujours (le ballotin assortiment).
function sheetMode(drawer, product) {
  if (!product.customizable) return product.choices?.length ? 'compose' : 'standard';
  return drawer.querySelector('input[name="sheet-mode"]:checked')?.value ?? 'standard';
}

function applyMode(drawer, entry) {
  const { product } = entry;
  const mode = sheetMode(drawer, product);
  drawer.querySelector('.sheet__choices').hidden = mode !== 'compose';
  drawer.querySelector('.sheet__note').hidden = mode !== 'custom';
  const price = drawer.querySelector('.sheet__price');
  price.replaceChildren();
  price.className = 'sheet__price';
  if (mode === 'custom') {
    price.textContent = 'Prix sur demande';
    price.classList.add('product__price--ask');
  } else renderPrice(price, product, entry.unitPrice);
  syncAddButton(drawer, product);
}

function syncAddButton(drawer, product) {
  const soldOut = product.status === 'epuise';
  // Le premier choix affiché où rien n'est coché bloque l'ajout, et le bouton le nomme.
  const choices = drawer.querySelector('.sheet__choices');
  const missing = choices.hidden ? null : [...choices.querySelectorAll('details.choice')].find((part) => !part.querySelector(':checked'));
  const add = drawer.querySelector('.sheet__add');
  add.disabled = soldOut || Boolean(missing);
  add.textContent = soldOut
    ? 'Épuisé pour le moment'
    : missing ? `À choisir : ${missing.dataset.label}` : 'Ajouter au panier';
}

function openProduct(id) {
  const entry = catalog.get(id);
  if (!entry) return;
  const { product } = entry;
  const drawer = document.getElementById('product-drawer');
  sheet.id = id;
  drawer.className = `drawer drawer--product product--${product.status}`;
  // Rouvert pendant qu'on le fermait d'un geste : il repart de sa place.
  drawer.style.transform = '';
  drawer.style.removeProperty('--drag');

  const media = drawer.querySelector('.sheet__media');
  media.replaceChildren(renderMedia(product, true, 'sheet'));
  // La photo de la carte, déjà chargée, occupe la place pendant que la grande arrive :
  // le volet monte avec son image au lieu d'un bloc gris. Pas pour un produit épuisé,
  // dont la photo grisée et transparente laisserait voir celle en couleur dessous.
  const thumb = document.getElementById(id)?.querySelector('.product__media img, img');
  const placeholder = thumb?.complete && thumb.currentSrc && product.status !== 'epuise' ? thumb.currentSrc : '';
  media.style.backgroundImage = placeholder ? `url("${placeholder}")` : '';
  setText(drawer.querySelector('.sheet__kicker'), entry.kicker);
  drawer.querySelector('.sheet__name').textContent = product.name;
  const status = drawer.querySelector('.sheet__line .status');
  setText(status, statusLabel(product));
  status.className = `status status--${product.status}`;

  setText(drawer.querySelector('.sheet__lead'), product.tagline);
  setText(drawer.querySelector('.sheet__description'), product.description);
  setText(drawer.querySelector('.sheet__origin'), product.origin);
  const tiers = drawer.querySelector('.sheet__tiers');
  tiers.replaceChildren();
  if (entry.tiers) tiers.append(entry.tiers.cloneNode(true));
  tiers.hidden = !entry.tiers;
  const date = drawer.querySelector('.sheet__date');
  date.hidden = true;
  fillDate(date, entry.date);
  renderSheetFormats(drawer.querySelector('.sheet__formats'), entry);
  const mode = drawer.querySelector('.sheet__mode');
  mode.hidden = !product.customizable || product.status === 'epuise';
  mode.querySelector('input[value="standard"]').checked = true;
  renderSheetChoices(drawer.querySelector('.sheet__choices'), product);

  applyMode(drawer, entry);
  drawer.querySelector('.stepper').hidden = product.status === 'epuise';
  setStepper(1);

  drawer.querySelector('.drawer__body').scrollTop = 0;
  openDrawer(drawer);
}

function setupProductDrawer() {
  const drawer = document.getElementById('product-drawer');
  setupDrawer(drawer);
  for (const button of drawer.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => setStepper(sheet.qty + Number(button.dataset.step)));
  }
  drawer.querySelector('.sheet__mode').addEventListener('change', () => applyMode(drawer, catalog.get(sheet.id)));
  drawer.querySelector('.sheet__choices').addEventListener('change', (event) => {
    syncChoiceValues(event.currentTarget);
    syncAddButton(drawer, catalog.get(sheet.id).product);
  });
  drawer.querySelector('.sheet__add').addEventListener('click', () => {
    const checked = drawer.querySelector('input[name="sheet-format"]:checked');
    const { product } = catalog.get(sheet.id);
    const mode = sheetMode(drawer, product);
    const extra = mode === 'custom' ? { custom: true } : mode === 'compose' ? { picks: sheetPicks(drawer, product) } : {};
    addToCart(sheet.id, checked ? Number(checked.value) : 0, sheet.qty, extra);
    closeDrawer(drawer);
  });
  // Un lien vers une fiche (#miel-acacia) ouvre son volet ; une fois refermé,
  // l'ancre quitte l'URL pour qu'un rechargement ne le rouvre pas.
  drawer.addEventListener('close', () => {
    if (location.hash === `#${sheet.id}`) history.replaceState(null, '', location.pathname + location.search);
  });
}

// --- Panier ------------------------------------------------------------------------

// Le panier ne vend rien : il compose un message à copier et à m'envoyer.
// Il reste dans ce navigateur (localStorage), sans jamais quitter l'appareil.
const CART_KEY = 'buy-me-plane:panier';
let cart = [];

function loadCart() {
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
  } catch {
    saved = [];
  }
  if (!Array.isArray(saved)) saved = [];
  // Un produit retiré, épuisé ou hors saison depuis la dernière visite quitte le panier.
  cart = saved.filter((item) => {
    const entry = isObject(item) ? catalog.get(item.id) : null;
    if (!entry || entry.product.status === 'epuise') return false;
    if (!Number.isInteger(item.qty) || item.qty < 1) return false;
    const count = entry.product.formats?.length ?? 0;
    if (!Number.isInteger(item.format) || item.format < 0 || (item.format >= count && item.format !== 0)) return false;
    // Un coffret sans picks est tel que présenté ; « autre chose » n'a pas de picks.
    const { choices, customizable } = entry.product;
    if (item.custom !== true || !customizable) delete item.custom;
    if (!choices?.length || item.custom || (customizable && !Array.isArray(item.picks))) delete item.picks;
    else item.picks = choices.map((choice, i) => keptPick(choice, Array.isArray(item.picks) ? item.picks[i] : undefined));
    return true;
  });
}

// Un choix enregistré qui n'est plus proposé (une bougie épuisée…) redevient à faire ;
// un assortiment repart alors de tout ce qui reste.
function keptPick(choice, saved) {
  const names = choiceItems(choice).map((item) => item.name);
  const kept = Array.isArray(saved) ? names.filter((name) => saved.includes(name)) : [];
  if (choice.multiple) return kept.length ? kept : names;
  if (kept.length) return kept.slice(0, 1);
  return names.includes(choice.default) ? [choice.default] : [];
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // Navigation privée ou stockage bloqué : le panier vit le temps de la page.
  }
}

const samePicks = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// extra : { picks } pour un produit composé, { custom: true } pour « J'aimerais autre chose ».
function addToCart(id, format, qty, extra = {}) {
  const { picks, custom } = extra;
  const line = cart.find((item) => item.id === id && item.format === format
    && samePicks(item.picks, picks) && Boolean(item.custom) === Boolean(custom));
  if (line) line.qty = Math.min(MAX_QTY, line.qty + qty);
  else cart.push({ id, format, qty, ...(picks && { picks }), ...(custom && { custom: true }) });
  saveCart();
  renderCart();
  const entry = catalog.get(id);
  announce(`Ajouté au panier : ${entry.product.name} × ${qty}`);
  const button = document.getElementById('cart-button');
  button.classList.remove('cart-button--bump');
  void button.offsetWidth; // relance l'animation
  button.classList.add('cart-button--bump');
}

function announce(message) {
  const live = document.getElementById('cart-live');
  live.textContent = '';
  setTimeout(() => (live.textContent = message), 50);
}

// Coût minimal de n unités avec la grille (« 6 pots + le 7e offert » couvre 7 pots).
function tierCost(tiers, n) {
  const best = [0];
  for (let i = 1; i <= n; i++) {
    best[i] = Infinity;
    for (const tier of tiers) {
      const covers = tier.qty + (tier.bonusQty ?? 0);
      best[i] = Math.min(best[i], tier.price + best[Math.max(0, i - covers)]);
    }
  }
  return roundCents(best[n]);
}

// Regroupe les lignes par rayon ou sous-section, dans l'ordre de la page, et calcule les prix.
// Dans un rayon avec grille, les variétés se mélangent : la grille s'applique au total.
function computeCart() {
  const groups = cartSections
    .map((section) => {
      const lines = cart
        .map((item) => ({ item, entry: catalog.get(item.id) }))
        .filter(({ entry }) => entry.cartKey === section.key)
        .map(({ item, entry }) => {
          const format = entry.product.formats?.[item.format];
          const onRequest = entry.product.status === 'sur-demande' || Boolean(item.custom);
          const pooled = !onRequest && Boolean(entry.category.priceTiers) && !isNumber(format?.price);
          const unit = onRequest ? null : format?.price ?? null;
          return { item, entry, format, pooled, total: isNumber(unit) ? roundCents(unit * item.qty) : null };
        });
      if (!lines.length) return null;
      const { category, title } = section;
      const pooledCount = lines.filter((line) => line.pooled).reduce((sum, line) => sum + line.item.qty, 0);
      let pool = null;
      if (pooledCount) {
        const unit = isText(category.unit) ? category.unit.trim() : 'unité';
        const total = tierCost(category.priceTiers, pooledCount);
        // « Le 7e pot est offert » : une unité de plus au même prix.
        const free = tierCost(category.priceTiers, pooledCount + 1) === total;
        pool = { count: pooledCount, unit, total, free };
      }
      const subtotal = lines.reduce((sum, line) => sum + (line.total ?? 0), 0) + (pool?.total ?? 0);
      return { category, title, lines, pool, subtotal: roundCents(subtotal) };
    })
    .filter(Boolean);
  const total = roundCents(groups.reduce((sum, group) => sum + group.subtotal, 0));
  const onRequest = groups.some((group) => group.lines.some((line) => !line.pooled && line.total === null));
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  return { groups, total, onRequest, count };
}

function lineName(line) {
  const detail = formatText(line.format);
  return detail ? `${line.entry.product.name}, ${detail}` : line.entry.product.name;
}

// Les choix d'une ligne : [{ label, names }], « à choisir » quand rien n'est coché.
function linePicks(line) {
  const { choices, customizable } = line.entry.product;
  if (line.item.custom) return [{ label: 'Composition', text: "J'aimerais autre chose, on en parle" }];
  if (customizable && !line.item.picks) return [{ label: 'Composition', text: 'Comme présenté' }];
  if (!choices?.length || !line.item.picks) return [];
  return choices
    .map((choice, i) => ({ label: choice.label, names: line.item.picks[i] ?? [], offered: choiceItems(choice).length > 0 }))
    .filter((pick) => pick.names.length || pick.offered)
    .map(({ label, names }) => ({ label, text: names.length ? names.join(', ') : 'à choisir' }));
}

function cartMessage(summary) {
  const out = ['Bonjour Paul, je voudrais commander :'];
  for (const group of summary.groups) {
    out.push('');
    out.push(group.pool
      ? `${group.title} : ${group.pool.count} ${plural(group.pool.unit, group.pool.count)} pour ${money.format(group.pool.total)}`
      : group.title);
    for (const line of group.lines) {
      let text = `- ${lineName(line)} × ${line.item.qty}`;
      if (!line.pooled) text += ` : ${line.total === null ? 'prix sur demande' : money.format(line.total)}`;
      out.push(text);
      for (const pick of linePicks(line)) out.push(`    · ${pick.label} : ${pick.text}`);
    }
  }
  out.push('');
  out.push(`Total : ${money.format(summary.total)}${summary.onRequest ? ' (hors articles sur demande)' : ''}`);
  out.push('', 'Merci !');
  return out.join('\n');
}

function cartLine(line) {
  const row = make('li', 'cart-line');
  const text = make('span', 'cart-line__text');
  text.append(make('span', 'cart-line__name', line.entry.product.name));
  const detail = [formatText(line.format), ...linePicks(line).map((pick) => pick.text)].filter(Boolean).join(' · ');
  if (detail) text.append(make('span', 'cart-line__detail', detail));
  row.append(text);

  const stepper = make('span', 'stepper stepper--small');
  stepper.setAttribute('role', 'group');
  stepper.setAttribute('aria-label', `Quantité de ${line.entry.product.name}`);
  const minus = make('button', 'stepper__button');
  minus.type = 'button';
  minus.setAttribute('aria-label', line.item.qty > 1 ? 'Un de moins' : `Retirer ${line.entry.product.name}`);
  minus.append(svg(line.item.qty > 1 ? '<path d="M5 12h14"/>' : PATH_TRASH));
  minus.addEventListener('click', () => changeQty(line.item, -1));
  const plus = make('button', 'stepper__button');
  plus.type = 'button';
  plus.setAttribute('aria-label', 'Un de plus');
  plus.disabled = line.item.qty >= MAX_QTY;
  plus.append(svg('<path d="M12 5v14M5 12h14"/>'));
  plus.addEventListener('click', () => changeQty(line.item, 1));
  stepper.append(minus, make('span', 'stepper__value', String(line.item.qty)), plus);
  row.append(stepper);

  const price = line.pooled ? '' : line.total === null ? 'Sur demande' : money.format(line.total);
  row.append(make('span', `cart-line__price${line.total === null && !line.pooled ? ' cart-line__price--ask' : ''}`, price));
  return row;
}

const PATH_TRASH = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>';

function changeQty(item, delta) {
  item.qty = Math.min(MAX_QTY, item.qty + delta);
  if (item.qty < 1) {
    cart = cart.filter((other) => other !== item);
    announce(`${catalog.get(item.id).product.name} retiré du panier`);
  }
  saveCart();
  renderCart();
  // Le bouton cliqué a été reconstruit : le focus revient dans le panier.
  const drawer = document.getElementById('cart-drawer');
  if (drawer.open && !drawer.contains(document.activeElement)) drawer.querySelector('.drawer__close').focus();
}

function renderCart() {
  const summary = computeCart();
  const empty = summary.count === 0;

  const button = document.getElementById('cart-button');
  button.hidden = empty;
  document.body.classList.toggle('has-cart', !empty);
  button.querySelector('.cart-button__count').textContent = String(summary.count);
  button.querySelector('.cart-button__total').textContent = summary.total > 0 ? money.format(summary.total) : '';
  button.setAttribute('aria-label', `Panier : ${summary.count} ${plural('article', summary.count)}${summary.total > 0 ? `, ${money.format(summary.total)}` : ''}`);

  const drawer = document.getElementById('cart-drawer');
  drawer.querySelector('.cart__empty').hidden = !empty;
  drawer.querySelector('.cart__message').hidden = empty;
  drawer.querySelector('.cart__foot').hidden = empty;
  const groups = drawer.querySelector('.cart__groups');
  groups.replaceChildren();
  for (const group of summary.groups) {
    const block = make('section', 'cart-group');
    block.append(make('h3', 'cart-group__title', group.title));
    const list = make('ul', 'cart-group__lines');
    list.append(...group.lines.map(cartLine));
    block.append(list);
    if (group.pool) {
      const pool = make('p', 'cart-group__pool');
      pool.append(
        make('span', '', `${group.pool.count} ${plural(group.pool.unit, group.pool.count)}, variétés mélangées`),
        make('b', '', money.format(group.pool.total)),
      );
      block.append(pool);
      if (group.pool.free) {
        block.append(make('p', 'cart-group__hint', `Le ${group.pool.count + 1}e ${group.pool.unit} est offert : ajoutez-en un, il ne change pas le prix.`));
      }
    }
    groups.append(block);
  }
  const total = drawer.querySelector('.cart__total');
  total.hidden = empty;
  total.replaceChildren(make('span', '', 'Total'), make('b', '', money.format(summary.total)));
  if (summary.onRequest) total.append(make('small', '', 'hors articles sur demande'));
  drawer.querySelector('.cart__text').value = empty ? '' : cartMessage(summary);
}

async function copyMessage(button) {
  const drawer = document.getElementById('cart-drawer');
  const area = drawer.querySelector('.cart__text');
  const done = (label) => {
    button.textContent = label;
    clearTimeout(copyMessage.timer);
    copyMessage.timer = setTimeout(() => (button.textContent = 'Copier le message'), 2500);
  };
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(area.value);
    else {
      area.select();
      if (!document.execCommand('copy')) throw new Error('copie refusée');
    }
    done('Message copié');
    announce('Message copié : collez-le dans Slack ou dans un message.');
  } catch {
    area.focus();
    area.select();
    done('Sélectionné : copiez-le');
  }
}

function setupCart() {
  const drawer = document.getElementById('cart-drawer');
  setupDrawer(drawer);
  document.getElementById('cart-button').addEventListener('click', () => openDrawer(drawer));
  drawer.querySelector('.cart__copy').addEventListener('click', (event) => copyMessage(event.currentTarget));
  drawer.querySelector('.cart__clear').addEventListener('click', () => {
    cart = [];
    saveCart();
    renderCart();
    announce('Panier vidé');
    closeDrawer(drawer);
  });
  loadCart();
  renderCart();
  // Un panier modifié dans un autre onglet.
  window.addEventListener('storage', (event) => {
    if (event.key !== CART_KEY) return;
    loadCart();
    renderCart();
  });
}

// --- Marchés ---------------------------------------------------------------------

function checkPlace(place) {
  if (!isObject(place)) return ['pas un objet'];
  const problems = [];
  if (!isText(place.id) || !ID_PATTERN.test(place.id)) problems.push('id invalide');
  if (!isText(place.town)) problems.push('town manquant');
  if (!isText(place.when)) problems.push('when manquant');
  if (!isOptionalText(place.place)) problems.push('place invalide');
  if (!isNumber(place.lat) || !isNumber(place.lon)) problems.push('lat/lon invalides');
  return problems;
}

function validMap(map) {
  const b = map?.bounds;
  const ok = isObject(map) && isText(map.image) && isObject(b)
    && ['north', 'south', 'west', 'east'].every((k) => isNumber(b[k])) && b.north > b.south && b.east > b.west;
  if (map !== undefined && !ok) warn('markets.map', ['image ou bounds invalides']);
  return ok;
}

// Position d'un point dans l'image de carte (projection Mercator, comme les tuiles OpenStreetMap).
function mapPosition(bounds, lat, lon) {
  const merc = (deg) => Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360));
  const x = (lon - bounds.west) / (bounds.east - bounds.west);
  const y = (merc(bounds.north) - merc(lat)) / (merc(bounds.north) - merc(bounds.south));
  return { x: x * 100, y: y * 100, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 };
}

function osmLink(place) {
  return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lon}#map=15/${place.lat}/${place.lon}`;
}

function mapPin(bounds, mark, number, className) {
  const pos = mapPosition(bounds, mark.lat, mark.lon);
  if (!pos.inside) return null;
  const pin = make('span', className);
  if (pos.x > 70) pin.classList.add('map-pin--flip');
  pin.style.left = `${pos.x}%`;
  pin.style.top = `${pos.y}%`;
  pin.setAttribute('aria-hidden', 'true');
  pin.append(make('span', 'map-pin__dot', number), make('span', 'map-pin__label', mark.town ?? mark.name));
  return pin;
}

function renderMarkets(markets) {
  if (markets === undefined) return null;
  if (!isObject(markets) || !Array.isArray(markets.places)) {
    warn('markets', ['places doit être une liste']);
    return null;
  }
  const places = markets.places.filter((place, i) => {
    const problems = checkPlace(place);
    if (problems.length) warn(`markets.places[${i}]`, problems);
    return !problems.length;
  });
  if (!places.length) return null;

  const section = make('section', 'category markets');
  section.id = 'marches';
  section.setAttribute('aria-labelledby', 'marches-titre');
  const inner = make('div', 'category__inner markets__layout');
  const text = make('div', 'markets__text');
  const title = make('h2', 'category__title', 'Sur les marchés');
  title.id = 'marches-titre';
  text.append(title);
  if (isText(markets.intro)) text.append(make('p', 'category__intro', markets.intro));

  const list = make('ol', 'markets__list');
  places.forEach((place, i) => {
    const item = make('li', 'market');
    item.id = place.id;
    item.append(make('span', 'market__pin', String(i + 1)));
    const info = make('span', 'market__text');
    info.append(make('span', 'market__town', place.town), make('span', 'market__when', place.when));
    if (isText(place.place)) info.append(make('span', 'market__when', place.place));
    const link = make('a', 'market__link', 'Carte');
    link.append(svg(PATH_EXTERNAL));
    link.href = osmLink(place);
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', `Ouvrir ${place.town} dans OpenStreetMap`);
    item.append(info, link);
    list.append(item);
  });
  text.append(list);
  inner.append(text);

  if (validMap(markets.map)) {
    const figure = make('figure', 'markets__map');
    const frame = make('div', 'markets__frame');
    const img = photoElement(markets.map.image, `Carte de ${places.map((p) => p.town).join(' et ')}`, false, '(min-width: 768px) 50vw, 92vw');
    img.width = 1200;
    img.height = 800;
    frame.append(img);
    places.forEach((place, i) => {
      const pin = mapPin(markets.map.bounds, place, String(i + 1), 'map-pin');
      if (pin) frame.append(pin);
      else warn(`markets.places[${i}]`, ['hors du cadre de la carte']);
    });
    // Villes repères (Bordeaux…) : un point discret pour se situer, sans numéro.
    const landmarks = Array.isArray(markets.map.landmarks) ? markets.map.landmarks : [];
    for (const mark of landmarks) {
      if (!isObject(mark) || !isText(mark.name) || !isNumber(mark.lat) || !isNumber(mark.lon)) continue;
      const pin = mapPin(markets.map.bounds, mark, '', 'map-pin map-pin--landmark');
      if (pin) frame.append(pin);
    }
    const credit = make('figcaption', 'markets__credit', '© ');
    const osm = make('a', '', 'contributeurs OpenStreetMap');
    osm.href = 'https://www.openstreetmap.org/copyright';
    osm.target = '_blank';
    osm.rel = 'noopener';
    credit.append(osm);
    figure.append(frame, credit);
    inner.append(figure);
  }
  section.append(inner);
  return section;
}

// --- Navigation ------------------------------------------------------------------

// entries : [{ id, label, targets }], dans l'ordre de la page ; targets sont les
// éléments qui, à l'écran, rendent la pastille courante.
function renderNav(entries) {
  const nav = document.getElementById('nav');
  const links = entries.map((entry) => {
    const link = make('a', 'aisle', entry.label);
    link.href = `#${entry.id}`;
    nav.append(link);
    return link;
  });
  watchScroll(entries, links);
}

// La barre des rayons indique le rayon en cours de lecture.
function watchScroll(entries, links) {
  if (!('IntersectionObserver' in window)) return;
  const byTarget = new Map(entries.flatMap((entry, i) => entry.targets.map((target) => [target, links[i]])));
  const current = new IntersectionObserver(
    (observed) => {
      for (const entry of observed) {
        if (!entry.isIntersecting) continue;
        for (const link of links) link.removeAttribute('aria-current');
        const link = byTarget.get(entry.target);
        if (!link) continue;
        link.setAttribute('aria-current', 'true');
        // Sur mobile, la pastille du rayon en cours reste visible dans la barre.
        const nav = link.parentElement;
        // Défilement instantané : un défilement animé ici interromprait celui de la page.
        if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = link.offsetLeft - 16;
      }
    },
    { rootMargin: '-35% 0px -60% 0px' },
  );
  for (const target of byTarget.keys()) current.observe(target);
}

// Bandeau du haut de page : la première offre de saison et sa date limite.
function renderAnnounce(category) {
  const bar = document.getElementById('announce');
  const { title, label } = category.seasonal;
  const date = label.charAt(0).toLowerCase() + label.slice(1);
  bar.textContent = `${isText(title) ? title : 'Offre de saison'} · ${date}`;
  bar.href = `#${category.id}`;
  bar.hidden = false;
  // Le bandeau reste collé en haut, la barre des rayons juste dessous : sa hauteur
  // (une ou deux lignes selon l'écran) décale la barre et les ancres.
  const root = document.documentElement;
  const update = () => root.style.setProperty('--announce-h', `${bar.offsetHeight}px`);
  update();
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(bar);
}

function prepareCategories(data, today) {
  const seenIds = new Set();
  const prepared = [];
  data.categories.forEach((category, i) => {
    const problems = checkCategory(category, seenIds);
    if (problems.length) return warn(`categories[${i}]`, problems);
    seenIds.add(category.id);
    if (!isShownToday(category, today)) return;
    // Une mise en page inconnue ne doit pas masquer tout un rayon.
    if (category.layout !== undefined && !LAYOUTS.includes(category.layout)) {
      warn(`${category.id}.layout`, [`« ${category.layout} » inconnu`]);
      delete category.layout;
    }

    const groups = validGroups(category, seenIds);
    const hasTiers = category.priceTiers !== undefined;
    const products = category.products.filter((product, j) => {
      const productProblems = checkProduct(product, hasTiers, seenIds);
      if (productProblems.length) {
        warn(`${category.id}.products[${j}]`, productProblems);
        return false;
      }
      seenIds.add(product.id);
      if (product.color !== undefined && !COLOR_PATTERN.test(product.color)) {
        warn(`${product.id}.color`, ['doit être au format #rrggbb']);
        delete product.color;
      }
      if (product.choices !== undefined && !Array.isArray(product.choices)) {
        warn(`${product.id}.choices`, ['doit être une liste']);
        delete product.choices;
      }
      // Un choix mal écrit est ignoré seul, le produit reste.
      product.choices = product.choices?.filter((choice, k) => {
        const choiceProblems = checkChoice(choice);
        if (choiceProblems.length) warn(`${product.id}.choices[${k}]`, choiceProblems);
        return !choiceProblems.length;
      });
      return true;
    });
    // Les épuisés restent visibles, en fin de catégorie (tri stable).
    products.sort((a, b) => (a.status === 'epuise') - (b.status === 'epuise'));
    if (products.length) prepared.push({ category, products, groups });
  });
  return prepared;
}

function openFromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const target = document.getElementById(id);
  if (!target) return;
  // Une fiche rangée derrière « Voir les N autres » : on déplie d'abord la liste.
  const more = target.closest('details.more');
  if (more) more.open = true;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  // Un lien vers un produit ouvre son volet.
  if (catalog.has(id)) openProduct(id);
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
    showStatus('Catalogue momentanément indisponible. Réessayez dans quelques minutes.');
    return;
  }

  const prepared = prepareCategories(data, parisToday()).sort(
    (a, b) => Boolean(b.category.seasonal) - Boolean(a.category.seasonal),
  );
  // Les offres de saison passent devant, dans l'ordre du JSON ; le budget d'images
  // chargées tout de suite suit donc cet ordre d'affichage.
  const imageBudget = { count: EAGER_IMAGES };
  const seasonal = document.getElementById('seasonal');
  const permanent = document.getElementById('permanent');
  for (const { category, products, groups } of prepared) {
    (category.seasonal ? seasonal : permanent).append(renderCategory(category, products, groups, imageBudget));
  }
  if (!prepared.length) showStatus('Aucun produit pour le moment.');
  const firstSeason = prepared.find(({ category }) => category.seasonal);
  if (firstSeason) renderAnnounce(firstSeason.category);

  // Un rayon à sous-sections (Coffrets, Chocolats, Foie gras) les montre à sa place.
  const navEntries = prepared.flatMap(({ category, groups }) => {
    const section = document.getElementById(category.id);
    const parts = groups
      .map((g) => ({ id: g.id, label: g.short ?? g.name, targets: [...section.querySelectorAll(`[data-group="${g.id}"]`)] }))
      .filter((part) => part.targets.length);
    return parts.length ? parts : [{ id: category.id, label: category.short ?? category.name, targets: [section] }];
  });
  const markets = renderMarkets(data.markets);
  if (markets) {
    permanent.append(markets);
    navEntries.push({ id: markets.id, label: 'Marchés', targets: [markets] });
  }
  renderNav(navEntries);
  setupProductDrawer();
  setupCart();

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
}

main();
