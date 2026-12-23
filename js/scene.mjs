/**
 * The hero bridge. Ideas drive on from the left bank, change at the keystone and leave as
 * something built. Cables are springs: vehicles nudge them and the pointer can pluck them.
 */
const NS = 'http://www.w3.org/2000/svg';
export const CARGO = [['Problem', 'Code'], ['Expenses', 'Budget'], ['Marks', 'Grade'], ['Question', 'Algorithm'], ['Receipts', 'Ledger'], ['Idea', 'App'], ['Prices', 'Forecast'], ['Survey', 'Insight']];
const CENTRE = 600, DECK = 296, SPEED = 92, SPACING = 330;
const STIFFNESS = 1100, DAMPING = 5;

const scene = document.getElementById('scene');
const svg = scene?.querySelector('svg');
if (svg) start();

function start() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const traffic = svg.querySelector('#traffic');
  const keystone = svg.querySelector('#keystone');
  const pause = scene.querySelector('.scene-pause');
  const cables = [...svg.querySelectorAll('.cable')].map(path => ({ path, x: Number(path.dataset.x), top: Number(path.dataset.top), bend: 0, speed: 0 }));
  let vehicles = [], next = 0, paused = false, onScreen = true, frame = 0, last = 0;

  // Half of the visible road, in drawing units. The drawing is centred and cropped at the sides.
  const reach = () => scene.clientWidth / 2 / (svg.clientHeight / 420);

  function make(tag, attributes, parent) {
    const node = document.createElementNS(NS, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    parent.append(node);
    return node;
  }
  function load(vehicle, word) {
    const width = word.length * 12 + 34;
    vehicle.text.textContent = word;
    vehicle.body.setAttribute('width', width); vehicle.body.setAttribute('x', -width / 2);
    vehicle.wheels[0].setAttribute('cx', -width / 2 + 17); vehicle.wheels[1].setAttribute('cx', width / 2 - 17);
  }
  function add(x) {
    const cargo = CARGO[next++ % CARGO.length];
    const group = make('g', { class: 'vehicle' }, traffic);
    const box = make('g', { class: 'vehicle-box' }, group);
    const vehicle = { x, cargo, group, body: make('rect', { y: -46, height: 38, rx: 8 }, box), text: make('text', { y: -20, 'text-anchor': 'middle' }, box), wheels: [make('circle', { cy: -6, r: 6 }, box), make('circle', { cy: -6, r: 6 }, box)], built: false };
    load(vehicle, cargo[0]);
    if (x > CENTRE) build(vehicle);
    vehicles.push(vehicle);
    place(vehicle);
  }
  function build(vehicle) {
    vehicle.built = true;
    load(vehicle, vehicle.cargo[1]);
    vehicle.group.classList.add('built');
    keystone.classList.remove('flash'); void keystone.getBoundingClientRect(); keystone.classList.add('flash');
  }
  const place = vehicle => vehicle.group.setAttribute('transform', `translate(${vehicle.x.toFixed(1)} ${DECK})`);

  function step(now) {
    frame = 0;
    const seconds = Math.min((now - last) / 1000, .05);
    last = now;
    const edge = reach() + 120;
    if (!paused) {
      vehicles.forEach(vehicle => {
        const before = vehicle.x;
        vehicle.x += SPEED * seconds;
        cables.forEach(cable => { if (before < cable.x && vehicle.x >= cable.x) cable.speed += 130; });
        if (!vehicle.built && vehicle.x >= CENTRE) build(vehicle);
        place(vehicle);
      });
      vehicles = vehicles.filter(vehicle => { if (vehicle.x < CENTRE + edge) return true; vehicle.group.remove(); return false; });
      if (!vehicles.length || vehicles[vehicles.length - 1].x > CENTRE - edge + SPACING) add(CENTRE - edge);
    }
    // Two small steps keep the springs stable at low frame rates.
    let moving = false;
    cables.forEach(cable => {
      for (let i = 0; i < 2; i += 1) {
        cable.speed += (-STIFFNESS * cable.bend - DAMPING * cable.speed) * seconds / 2;
        cable.bend += cable.speed * seconds / 2;
      }
      if (Math.abs(cable.bend) < .05 && Math.abs(cable.speed) < 1) { cable.bend = 0; cable.speed = 0; } else moving = true;
      cable.path.setAttribute('d', `M${cable.x} ${cable.top}Q${(cable.x + cable.bend * 2).toFixed(1)} ${(cable.top + DECK) / 2} ${cable.x} ${DECK}`);
    });
    if (!paused || moving) run();
  }
  function run() {
    if (frame || !onScreen || document.hidden || still.matches) return;
    frame = requestAnimationFrame(step);
  }
  function resume() { last = performance.now(); run(); }

  function setup() {
    cancelAnimationFrame(frame); frame = 0;
    traffic.replaceChildren(); vehicles = [];
    pause.hidden = still.matches;
    // Start with the road already busy; without motion this is the finished picture.
    add(CENTRE + 180); add(CENTRE - 170);
    resume();
  }

  let pointer = null;
  svg.addEventListener('pointermove', event => {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (pointer && point.y > 60 && point.y < DECK) cables.forEach(cable => {
      if (point.y > cable.top && (pointer.x - cable.x) * (point.x - cable.x) <= 0 && pointer.x !== point.x) {
        cable.speed += Math.max(-420, Math.min(420, (point.x - pointer.x) * 45));
        if (!frame) resume();
      }
    });
    pointer = point;
  });
  svg.addEventListener('pointerleave', () => { pointer = null; });
  pause.addEventListener('click', () => {
    paused = !paused;
    scene.classList.toggle('is-paused', paused);
    pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    if (!paused) resume();
  });
  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; if (onScreen) resume(); }).observe(scene);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
  still.addEventListener('change', setup);
  setup();
}
