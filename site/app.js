const $ = id => document.getElementById(id);
const form = $('filters');
const dietLabel = { veg: 'Vegetarian', egg: 'Contains egg', nonveg: 'Non-vegetarian' };
const words = value => value.replace('_', ' ');
let data;
let city = 'Bengaluru';

// Dataset values are only ever inserted as text, never as HTML.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function dietOk(dish, diet) {
  if (diet === 'veg') return dish.veg_type === 'veg';
  if (diet === 'egg') return dish.veg_type !== 'nonveg';
  if (diet === 'jain') return dish.jain_friendly && dish.veg_type === 'veg';
  return true;
}

function dishRow(dish) {
  const mark = el('span', `mark ${dish.veg_type}`);
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', dietLabel[dish.veg_type]);
  mark.title = dietLabel[dish.veg_type];
  const facts = [
    `Spice ${dish.spice_level} of 5`, `${dish.prep_minutes} min to prepare`, `Rated ${dish.rating}`,
    ...(dish.jain_friendly ? ['Jain-friendly'] : []),
    `Allergens: ${dish.allergens.length ? dish.allergens.map(words).join(', ') : 'none listed'}`,
  ];
  return el('li', '', mark, el('span', 'dish', dish.name), el('span', 'price', `₹${dish.price}`), el('span', 'facts', facts.join(', ')));
}

function restaurantRow({ restaurant, dishes }) {
  const status = restaurant.is_open ? `Hours ${restaurant.open_hours}` : 'Not taking orders';
  const summary = el('summary', '',
    el('h2', '', restaurant.name),
    el('span', 'meta', `${restaurant.cuisine}, rated ${restaurant.rating}, ${'₹'.repeat(restaurant.price_band).split('').join('\u2060')}`),
    el('span', 'side', el('span', restaurant.is_open ? '' : 'closed', status), el('br'), `${dishes.length} ${dishes.length === 1 ? 'dish' : 'dishes'}`));
  const details = el('details', '', summary);
  details.addEventListener('toggle', () => {
    if (details.open && !details.querySelector('ul')) details.append(el('ul', '', ...dishes.map(dishRow)));
  });
  return details;
}

function render() {
  const values = new FormData(form);
  const avoid = values.getAll('avoid');
  const query = values.get('q').trim().toLowerCase();
  $('spiceOut').value = values.get('spice');
  $('priceOut').value = `₹${values.get('price')}`;
  for (const button of $('cities').children) button.setAttribute('aria-pressed', String(button.textContent === city));

  const matches = data.restaurants
    .filter(r => r.city === city && (!values.get('cuisine') || r.cuisine === values.get('cuisine')) && (!values.has('open') || r.is_open))
    .map(restaurant => {
      const named = restaurant.name.toLowerCase().includes(query);
      return { restaurant, dishes: data.menus.get(restaurant.id).filter(d =>
        (named || d.name.toLowerCase().includes(query))
        && dietOk(d, values.get('diet'))
        && !d.allergens.some(a => avoid.includes(a))
        && d.spice_level <= Number(values.get('spice'))
        && d.price <= Number(values.get('price'))) };
    })
    .filter(match => match.dishes.length)
    .sort((a, b) => b.restaurant.is_open - a.restaurant.is_open || b.restaurant.rating - a.restaurant.rating);

  const total = matches.reduce((sum, match) => sum + match.dishes.length, 0);
  $('count').textContent = `${total} ${total === 1 ? 'dish' : 'dishes'} at ${matches.length} ${matches.length === 1 ? 'restaurant' : 'restaurants'} in ${city}`;
  if (matches.length) {
    $('results').replaceChildren(...matches.map(restaurantRow));
  } else {
    const clear = el('button', '', 'Clear filters');
    clear.addEventListener('click', () => form.reset());
    $('results').replaceChildren(el('div', 'empty', el('p', '', `Nothing in ${city} fits all of those filters. Try another city or loosen one.`), clear));
  }
}

$('toggle').addEventListener('click', () => {
  const open = form.classList.toggle('open');
  $('toggle').setAttribute('aria-expanded', String(open));
});

try {
  const response = await fetch('/menu.json');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  data = await response.json();
  data.menus = Map.groupBy ? Map.groupBy(data.dishes, d => d.restaurant_id)
    : data.dishes.reduce((map, d) => map.set(d.restaurant_id, [...(map.get(d.restaurant_id) ?? []), d]), new Map());

  for (const name of [...new Set(data.restaurants.map(r => r.city))]) {
    const button = el('button', '', name);
    button.type = 'button';
    button.addEventListener('click', () => { city = name; render(); });
    $('cities').append(button);
  }
  for (const name of [...new Set(data.restaurants.map(r => r.cuisine))].sort()) form.elements.cuisine.append(new Option(name, name));
  for (const name of [...new Set(data.dishes.flatMap(d => d.allergens))].sort()) {
    const input = el('input');
    Object.assign(input, { type: 'checkbox', name: 'avoid', value: name });
    const text = words(name);
    $('allergens').append(el('label', 'check', input, text[0].toUpperCase() + text.slice(1)));
  }
  form.addEventListener('input', render);
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', () => setTimeout(render));
  render();
} catch (error) {
  console.error(error);
  $('count').textContent = 'The menus did not load. Refresh the page to try again.';
}
