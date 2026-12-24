// motion.js
// scroll animations. javascript only measures how far things have scrolled (0 to 1)
// and stores it in css variables. styles.css decides what moves.

const root = document.documentElement;
const hero = document.querySelector(".hero");
const lift = document.querySelector(".lift");
const calm = matchMedia("(prefers-reduced-motion: reduce)"); // the visitor asked for less motion
const clamp = (number) => Math.min(1, Math.max(0, number));

// the plates that slide on one by one, and the total after each one
const scenePlates = PLATES.slice(0, 4);
const sceneTotals = [BAR_WEIGHT];
for (const plate of scenePlates) sceneTotals.push(sceneTotals.at(-1) + plate.weight * 2);

const sceneBar = lift.querySelector(".scene-bar");
const sceneTotal = lift.querySelector(".scene-total b");
const captions = [...lift.querySelectorAll(".captions p")];
sceneBar.innerHTML = drawBarbell(scenePlates);
const scenePlateShapes = [...sceneBar.querySelectorAll(".plate")];

let places = [];
let queued = false;

// offsetTop ignores transforms, so positions stay right while things move
function pageTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

// measuring is slow, so it only runs when the page changes size, not on every scroll
function measure() {
  places = [...document.querySelectorAll(".rise")].map((element) => ({ element, top: pageTop(element) }));
  update();
}

function showSceneStep(count) {
  // both sides share the same --i index, so left and right plates move together
  for (const plate of scenePlateShapes) {
    plate.classList.toggle("on", Number(plate.style.getPropertyValue("--i")) < count);
  }
  sceneTotal.textContent = sceneTotals[count];
}

function update() {
  queued = false;
  if (calm.matches) return;
  const view = innerHeight;
  const pageEnd = root.scrollHeight - view;

  hero.style.setProperty("--h", clamp(scrollY / hero.offsetHeight).toFixed(3));

  // the barbell scene stays pinned while this goes from 0 to 1
  const through = clamp((scrollY - pageTop(lift)) / (lift.offsetHeight - view));
  showSceneStep(Math.min(4, Math.floor(through * 6)));
  lift.style.setProperty("--up", clamp((through - 0.78) / 0.17).toFixed(3));
  const caption = through < 0.4 ? 0 : through < 0.78 ? 1 : 2;
  captions.forEach((text, i) => text.classList.toggle("on", i === caption));

  for (const { element, top } of places) {
    // items near the end of the page finish before scrolling runs out
    const start = Math.min(top - view, pageEnd - view * 0.3);
    element.style.setProperty("--p", clamp((scrollY - start) / (view * 0.3)).toFixed(3));
  }
}

// scroll can fire many times per frame, so only one update is queued at a time
function queue() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(update);
}

function setMotion() {
  root.classList.toggle("motion", !calm.matches);
  if (calm.matches) showSceneStep(4); // show the finished barbell with no movement
  measure();
}

addEventListener("scroll", queue, { passive: true });
new ResizeObserver(measure).observe(document.body);
calm.addEventListener("change", setMotion);
setMotion();
