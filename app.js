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
  if (!isOptionalText(category.short)) problems.push('short invalide');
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

// Les sous-sections d'une catégorie (« Coffrets », « Chocolats »…). Une sous-section
// mal écrite est ignorée seule : ses produits s'affichent alors sans sous-titre.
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
      if (!isOptionalText(group.photo)) problems.push('photo invalide');
      if (!isOptionalText(group.intro)) problems.push('intro invalide');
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

// Le prix d'un produit, comme une pastille collée sur sa photo.
function priceSticker(product, unitPrice) {
  if (product.status === 'epuise') return make('span', 'sticker sticker--out', 'Épuisé');
  const prices = (product.formats ?? []).map((f) => formatPrice(f, unitPrice)).filter(isNumber);
  if (product.status === 'sur-demande' || !prices.length) {
    return make('span', 'sticker sticker--ask', 'Prix sur demande');
  }
  const sticker = make('span', 'sticker sticker--price');
  const several = product.formats.length > 1 || unitPrice !== null;
  if (several) sticker.append(make('small', '', 'dès'));
  sticker.append(make('b', '', money.format(Math.min(...prices))));
  return sticker;
}

function renderTiers(category) {
  const unit = isText(category.unit) ? category.unit.trim() : 'unité';
  const wrap = make('div', 'tiers');
  wrap.append(make('h3', 'tiers__title', `Plus on prend de ${plural(unit, 2)}, moins c'est cher`));
  const list = make('ul', 'tiers__list');
  for (const tier of category.priceTiers) {
    const total = tier.qty + (tier.bonusQty ?? 0);
    const item = make('li', 'tier');
    item.append(make('span', 'tier__qty', `${tier.qty} ${plural(unit, tier.qty)}`));
    if (isText(tier.note)) item.append(make('span', 'tier__note', tier.note));
    item.append(make('span', 'tier__price', money.format(tier.price)));
    const per = roundCents(tier.price / total);
    item.append(make('span', 'tier__per', `soit ${money.format(per)} le ${unit}`));
    if (total !== tier.qty) item.classList.add('tier--best');
    list.append(item);
  }
  wrap.append(list);
  return wrap;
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

function renderMedia(product, eager) {
  const photo = product.photos?.[0];
  if (!photo) {
    // Sans photo, le nom du produit occupe la vignette, en grand.
    const tile = make('span', 'product__placeholder', product.name);
    tile.setAttribute('aria-hidden', 'true');
    return tile;
  }
  const alt = isText(product.tagline) ? `${product.name}, ${product.tagline}` : product.name;
  return photoElement(photo, alt, eager, '(min-width: 768px) 18rem, 50vw');
}

function renderFormats(table, product, unitPrice) {
  if (product.status === 'sur-demande' || !product.formats) return false;
  // Sans poids, le tableau n'apprendrait rien de plus que la pastille de prix.
  if (!product.formats.some((format) => isNumber(format.weightG))) return false;
  const body = table.tBodies[0];
  for (const format of product.formats) {
    const price = formatPrice(format, unitPrice);
    const hasPrice = isNumber(price);
    const row = body.insertRow();
    const parts = [isNumber(format.weightG) ? `${grams.format(format.weightG)} g` : null, format.label].filter(isText);
    row.insertCell().textContent = parts.join(' · ') || '—';
    row.insertCell().textContent = hasPrice ? money.format(price) : 'Sur demande';
    row.insertCell().textContent =
      hasPrice && isNumber(format.weightG) ? `${money.format(pricePerKg(price, format.weightG))}/kg` : '—';
  }
  table.hidden = false;
  return true;
}

// Une fiche sans rien de plus à montrer n'est pas dépliable : la carte suffit.
function flattenCard(card) {
  const flat = document.createElement('article');
  flat.className = card.className;
  flat.id = card.id;
  const inner = make('div', 'product__summary');
  inner.append(...card.querySelector('.product__summary').childNodes);
  flat.append(inner);
  return flat;
}

function renderProduct(product, category, unitPrice, eager) {
  const card = cloneTemplate('tpl-product');
  card.id = product.id;
  card.classList.add(`product--${product.status}`);
  const media = card.querySelector('.product__media');
  media.append(renderMedia(product, eager), priceSticker(product, unitPrice));
  card.querySelector('.product__name').textContent = product.name;

  const badge = card.querySelector('.badge');
  badge.textContent = STATUS_LABELS[product.status];
  badge.classList.add(`badge--${product.status}`);

  setText(card.querySelector('.product__tagline'), product.tagline);
  setText(card.querySelector('.product__description'), product.description);
  setText(card.querySelector('.product__origin'), product.origin);
  const hasFormats = renderFormats(card.querySelector('.product__formats'), product, unitPrice);
  if (!hasFormats && !isText(product.description) && !isText(product.origin)) return flattenCard(card);

  card.querySelector('.product__summary').append(make('span', 'product__more', 'Détails'));
  // Ouvrir une fiche met son ancre dans l'URL, pour copier un lien direct.
  card.addEventListener('toggle', () => {
    if (card.open && location.hash !== `#${product.id}`) history.replaceState(null, '', `#${product.id}`);
  });
  return card;
}

// La saison s'ouvre sur son premier produit en grand, prix et date collés dessus.
function renderHero(section, category, products, unitPrice) {
  const featured = products.find((p) => p.photos?.length && p.status !== 'epuise');
  const hero = section.querySelector('.hero');
  const figure = hero.querySelector('.hero__figure');
  if (featured) {
    const alt = isText(featured.tagline) ? `${featured.name}, ${featured.tagline}` : featured.name;
    figure.append(photoElement(featured.photos[0], alt, true, '(min-width: 768px) 34rem, 92vw'));
    const price = priceSticker(featured, unitPrice);
    price.classList.add('sticker--hero', 'slap');
    figure.append(price);
    const caption = make('figcaption', 'hero__caption', featured.name);
    figure.append(caption);
  } else {
    figure.remove();
  }
  const date = make('span', 'sticker sticker--date slap', category.seasonal.label);
  hero.prepend(date);
  const cta = hero.querySelector('.hero__cta');
  cta.href = `#${category.id}-produits`;
  cta.textContent = "Voir toute l'offre";
  hero.hidden = false;
}

function renderCategory(category, products, groups, imageBudget) {
  const section = cloneTemplate('tpl-category');
  section.id = category.id;
  section.classList.add(`category--${category.id}`);
  const titleId = `${category.id}-titre`;
  section.setAttribute('aria-labelledby', titleId);
  const title = section.querySelector('.category__title');
  title.id = titleId;
  title.textContent = category.name;
  setText(section.querySelector('.category__intro'), category.intro);

  const unitPrice = tierUnitPrice(category.priceTiers);
  if (category.seasonal) {
    // Le titre de l'offre (« Édition Noël ») devient le titre ; le nom de la catégorie passe dessous.
    section.classList.add('category--seasonal');
    if (isText(category.seasonal.title)) {
      title.textContent = category.seasonal.title;
      setText(section.querySelector('.category__subtitle'), category.name);
    }
    renderHero(section, category, products, unitPrice);
  }

  if (category.priceTiers) {
    const tiers = section.querySelector('.category__tiers');
    tiers.append(renderTiers(category));
    tiers.hidden = false;
  }

  const list = section.querySelector('.category__products');
  list.id = `${category.id}-produits`;
  const card = (product) => renderProduct(product, category, unitPrice, imageBudget.count-- > 0);
  if (!groups.length) {
    list.append(...products.map(card));
    return section;
  }

  // Avec des sous-sections : un sous-titre (et sa photo) puis ses cartes ; les produits
  // sans sous-section connue viennent à la fin, sans sous-titre.
  list.classList.add('category__products--grouped');
  const known = new Set(groups.map((g) => g.id));
  for (const group of groups) {
    const members = products.filter((p) => p.group === group.id);
    if (members.length) list.append(renderGroup(group, members.map(card)));
  }
  const loose = products.filter((p) => !known.has(p.group));
  if (loose.length) {
    const grid = make('div', 'group__products');
    grid.append(...loose.map(card));
    list.append(grid);
  }
  return section;
}

function renderGroup(group, cards) {
  const block = make('section', 'group');
  block.id = group.id;
  const titleId = `${group.id}-titre`;
  block.setAttribute('aria-labelledby', titleId);
  const title = make('h3', 'group__title', group.name);
  title.id = titleId;
  block.append(title);
  if (isText(group.intro)) block.append(make('p', 'group__intro', group.intro));
  if (isText(group.photo)) {
    const banner = make('figure', 'group__banner');
    banner.append(photoElement(group.photo, group.name, false, '(min-width: 768px) 72rem, 92vw'));
    block.append(banner);
  }
  const grid = make('div', 'group__products');
  grid.append(...cards);
  block.append(grid);
  return block;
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

  const section = make('section', 'markets');
  section.id = 'marches';
  section.setAttribute('aria-labelledby', 'marches-titre');
  const inner = make('div', 'category__inner');
  const title = make('h2', 'category__title', 'Sur les marchés');
  title.id = 'marches-titre';
  inner.append(title);
  if (isText(markets.intro)) inner.append(make('p', 'category__intro', markets.intro));

  const layout = make('div', 'markets__layout');
  const list = make('ol', 'markets__list');
  places.forEach((place, i) => {
    const item = make('li', 'market');
    item.id = place.id;
    item.append(make('span', 'market__pin', String(i + 1)));
    const text = make('div', 'market__text');
    text.append(make('span', 'market__when', place.when), make('span', 'market__town', place.town));
    if (isText(place.place)) text.append(make('span', 'market__place', place.place));
    const link = make('a', 'market__link', 'Ouvrir la carte');
    link.href = osmLink(place);
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', `Ouvrir ${place.town} dans OpenStreetMap`);
    text.append(link);
    item.append(text);
    list.append(item);
  });
  layout.append(list);

  if (validMap(markets.map)) {
    const figure = make('figure', 'markets__map');
    const img = photoElement(markets.map.image, `Carte de ${places.map((p) => p.town).join(' et ')}`, false, '(min-width: 768px) 40rem, 92vw');
    img.width = 1200;
    img.height = 800;
    figure.append(img);
    places.forEach((place, i) => {
      const pos = mapPosition(markets.map.bounds, place.lat, place.lon);
      if (!pos.inside) return warn(`markets.places[${i}]`, ['hors du cadre de la carte']);
      const pin = make('span', 'map-pin');
      if (pos.x > 70) pin.classList.add('map-pin--flip');
      pin.style.left = `${pos.x}%`;
      pin.style.top = `${pos.y}%`;
      pin.setAttribute('aria-hidden', 'true');
      pin.append(make('span', 'map-pin__dot', String(i + 1)), make('span', 'map-pin__label', place.town));
      figure.append(pin);
    });
    // Villes repères (Bordeaux…) : un point discret pour se situer, sans numéro.
    const landmarks = Array.isArray(markets.map.landmarks) ? markets.map.landmarks : [];
    for (const mark of landmarks) {
      if (!isObject(mark) || !isText(mark.name) || !isNumber(mark.lat) || !isNumber(mark.lon)) continue;
      const pos = mapPosition(markets.map.bounds, mark.lat, mark.lon);
      if (!pos.inside) continue;
      const pin = make('span', 'map-pin map-pin--landmark');
      if (pos.x > 70) pin.classList.add('map-pin--flip');
      pin.style.left = `${pos.x}%`;
      pin.style.top = `${pos.y}%`;
      pin.setAttribute('aria-hidden', 'true');
      pin.append(make('span', 'map-pin__dot'), make('span', 'map-pin__label', mark.name));
      figure.append(pin);
    }
    const credit = make('figcaption', 'markets__credit', '© ');
    const osm = make('a', '', 'contributeurs OpenStreetMap');
    osm.href = 'https://www.openstreetmap.org/copyright';
    osm.target = '_blank';
    osm.rel = 'noopener';
    credit.append(osm);
    figure.append(credit);
    layout.append(figure);
  }
  inner.append(layout);
  section.append(inner);
  return section;
}

function renderNav(prepared) {
  const nav = document.getElementById('nav');
  for (const { category } of prepared) {
    const link = make('a', '', category.short ?? category.name);
    link.href = `#${category.id}`;
    nav.append(link);
  }
}

function prepareCategories(data, today) {
  const seenIds = new Set();
  const prepared = [];
  data.categories.forEach((category, i) => {
    const problems = checkCategory(category, seenIds);
    if (problems.length) return warn(`categories[${i}]`, problems);
    seenIds.add(category.id);
    if (!isShownToday(category, today)) return;

    const groups = validGroups(category, seenIds);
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
    if (products.length) prepared.push({ category, products, groups });
  });
  return prepared;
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
  renderNav(prepared);
  if (!prepared.length) showStatus('Aucun produit pour le moment.');

  const markets = renderMarkets(data.markets);
  if (markets) {
    permanent.append(markets);
    // Un lien vers les marchés dans la barre (écrans larges) et sous le bouton du haut de page.
    const navLink = make('a', 'topbar__wide', 'Marchés');
    navLink.href = '#marches';
    document.getElementById('nav').append(navLink);
    const hero = document.querySelector('.hero:not([hidden])');
    if (hero) {
      const heroLink = make('a', 'hero__markets');
      heroLink.textContent = `Ou sur les marchés : ${[...markets.querySelectorAll('.market__town')].map((t) => t.textContent).join(', ')}`;
      heroLink.href = '#marches';
      hero.append(heroLink);
    }
  }

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
}

main();
