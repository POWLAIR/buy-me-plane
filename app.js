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
    const sizes = layout === 'list' ? '3rem' : layout === 'sheet' ? '(min-width: 480px) 28rem, 100vw' : '(min-width: 768px) 30vw, 50vw';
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
  if (layout !== 'list') tile.append(make('span', '', 'Photo à venir'));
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
const categoryOrder = [];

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
  status.textContent = STATUS_LABELS[product.status];
  status.classList.add(`status--${product.status}`);

  // Le clic ouvre le volet du produit, d'où on l'ajoute au panier.
  card.querySelector('.product__summary').addEventListener('click', () => openProduct(product.id));
  return card;
}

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
  categoryOrder.push(category.id);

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
    };
    catalog.set(product.id, ctx);
    return renderProduct(product, ctx);
  });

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

function closeDrawer(dialog) {
  if (!dialog.open || dialog.classList.contains('drawer--closing')) return;
  let timer = null;
  const finish = (animated = true) => {
    clearTimeout(timer);
    dialog.removeEventListener('animationend', onEnd);
    // Rouvert pendant l'animation : on le laisse ouvert.
    if (animated && !dialog.classList.contains('drawer--closing')) return;
    dialog.classList.remove('drawer--closing');
    dialog.style.transform = '';
    dialog.close();
  };
  const onEnd = (event) => {
    if (event.target === dialog) finish();
  };
  if (prefersReducedMotion()) return finish(false);
  dialog.classList.add('drawer--closing');
  dialog.addEventListener('animationend', onEnd);
  // Filet de sécurité si l'animation ne se termine pas (onglet en arrière-plan…).
  timer = setTimeout(finish, 450);
}

// Tirer la poignée ou la barre du haut vers le bas : au-delà d'un seuil, ou d'un geste
// rapide, le volet se ferme ; sinon il revient en place.
function setupSwipe(dialog) {
  let drag = null;
  for (const handle of dialog.querySelectorAll('.drawer__grab, .drawer__bar')) {
    handle.addEventListener('pointerdown', (event) => {
      if (!isBottomSheet() || event.button !== 0 || event.target.closest('button')) return;
      drag = { id: event.pointerId, y: event.clientY, time: performance.now(), dy: 0 };
      handle.setPointerCapture(event.pointerId);
      dialog.style.transition = 'none';
    });
    handle.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      drag.dy = Math.max(0, event.clientY - drag.y);
      dialog.style.transform = `translateY(${drag.dy}px)`;
    });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { dy, time } = drag;
      drag = null;
      dialog.style.transition = '';
      const speed = dy / Math.max(1, performance.now() - time);
      if (dy > 110 || (dy > 30 && speed > 0.5)) closeDrawer(dialog);
      else dialog.style.transform = '';
    };
    handle.addEventListener('pointerup', release);
    handle.addEventListener('pointercancel', release);
  }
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

function openProduct(id) {
  const entry = catalog.get(id);
  if (!entry) return;
  const { product } = entry;
  const drawer = document.getElementById('product-drawer');
  sheet.id = id;
  drawer.className = `drawer drawer--product product--${product.status}`;

  const media = drawer.querySelector('.sheet__media');
  media.replaceChildren(renderMedia(product, true, 'sheet'));
  setText(drawer.querySelector('.sheet__kicker'), entry.kicker);
  drawer.querySelector('.sheet__name').textContent = product.name;
  const price = drawer.querySelector('.sheet__price');
  price.replaceChildren();
  price.className = 'sheet__price';
  renderPrice(price, product, entry.unitPrice);
  const status = drawer.querySelector('.sheet__line .status');
  status.textContent = STATUS_LABELS[product.status];
  status.className = `status status--${product.status}`;

  setText(drawer.querySelector('.sheet__lead'), product.tagline);
  setText(drawer.querySelector('.sheet__description'), product.description);
  setText(drawer.querySelector('.sheet__origin'), product.origin);
  const tiers = drawer.querySelector('.sheet__tiers');
  tiers.replaceChildren();
  if (entry.tiers) tiers.append(entry.tiers.cloneNode(true));
  tiers.hidden = !entry.tiers;
  renderSheetFormats(drawer.querySelector('.sheet__formats'), entry);
  const date = drawer.querySelector('.sheet__date');
  date.hidden = true;
  fillDate(date, entry.date);

  const soldOut = product.status === 'epuise';
  const add = drawer.querySelector('.sheet__add');
  add.disabled = soldOut;
  add.textContent = soldOut ? 'Épuisé pour le moment' : 'Ajouter au panier';
  drawer.querySelector('.stepper').hidden = soldOut;
  setStepper(1);

  drawer.querySelector('.drawer__body').scrollTop = 0;
  if (!drawer.open) drawer.showModal();
}

function setupProductDrawer() {
  const drawer = document.getElementById('product-drawer');
  setupDrawer(drawer);
  for (const button of drawer.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => setStepper(sheet.qty + Number(button.dataset.step)));
  }
  drawer.querySelector('.sheet__add').addEventListener('click', () => {
    const checked = drawer.querySelector('input[name="sheet-format"]:checked');
    addToCart(sheet.id, checked ? Number(checked.value) : 0, sheet.qty);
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
    return Number.isInteger(item.format) && item.format >= 0 && (item.format < count || item.format === 0);
  });
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // Navigation privée ou stockage bloqué : le panier vit le temps de la page.
  }
}

function addToCart(id, format, qty) {
  const line = cart.find((item) => item.id === id && item.format === format);
  if (line) line.qty = Math.min(MAX_QTY, line.qty + qty);
  else cart.push({ id, format, qty });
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

// Regroupe les lignes par rayon, dans l'ordre de la page, et calcule les prix.
// Dans un rayon avec grille, les variétés se mélangent : la grille s'applique au total.
function computeCart() {
  const groups = categoryOrder
    .map((categoryId) => {
      const lines = cart
        .map((item) => ({ item, entry: catalog.get(item.id) }))
        .filter(({ entry }) => entry.category.id === categoryId)
        .map(({ item, entry }) => {
          const format = entry.product.formats?.[item.format];
          const onRequest = entry.product.status === 'sur-demande';
          const pooled = !onRequest && Boolean(entry.category.priceTiers) && !isNumber(format?.price);
          const unit = onRequest ? null : format?.price ?? null;
          return { item, entry, format, pooled, total: isNumber(unit) ? roundCents(unit * item.qty) : null };
        });
      if (!lines.length) return null;
      const category = lines[0].entry.category;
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
      return { category, lines, pool, subtotal: roundCents(subtotal) };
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

function cartMessage(summary) {
  const out = ['Bonjour Paul, je voudrais commander :'];
  for (const group of summary.groups) {
    out.push('');
    out.push(group.pool
      ? `${group.category.name} : ${group.pool.count} ${plural(group.pool.unit, group.pool.count)} pour ${money.format(group.pool.total)}`
      : group.category.name);
    for (const line of group.lines) {
      let text = `- ${lineName(line)} × ${line.item.qty}`;
      if (!line.pooled) text += ` : ${line.total === null ? 'prix sur demande' : money.format(line.total)}`;
      out.push(text);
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
  const detail = formatText(line.format);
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
    block.append(make('h3', 'cart-group__title', group.category.name));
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
  document.getElementById('cart-button').addEventListener('click', () => drawer.showModal());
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

// entries : [{ id, label }], dans l'ordre de la page.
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
  const byId = new Map(entries.map((entry, i) => [entry.id, links[i]]));
  const current = new IntersectionObserver(
    (observed) => {
      for (const entry of observed) {
        if (!entry.isIntersecting) continue;
        for (const link of links) link.removeAttribute('aria-current');
        const link = byId.get(entry.target.id);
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
  for (const { id } of entries) {
    const section = document.getElementById(id);
    if (section) current.observe(section);
  }
}

// Bandeau du haut de page : la première offre de saison et sa date limite.
function renderAnnounce(category) {
  const bar = document.getElementById('announce');
  const { title, label } = category.seasonal;
  const date = label.charAt(0).toLowerCase() + label.slice(1);
  bar.textContent = `${isText(title) ? title : 'Offre de saison'} · ${date}`;
  bar.href = `#${category.id}`;
  bar.hidden = false;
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

  const navEntries = prepared.map(({ category }) => ({
    id: category.id,
    label: category.short ?? category.name,
  }));
  const markets = renderMarkets(data.markets);
  if (markets) {
    permanent.append(markets);
    navEntries.push({ id: markets.id, label: 'Marchés' });
  }
  renderNav(navEntries);
  setupProductDrawer();
  setupCart();

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
}

main();
