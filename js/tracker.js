// tracker.js
// the calorie log and the exercise log. both do the same job (add, edit, remove, undo),
// so they share one createTracker function and only differ in how a row looks.

// everything is kept in the browser with localStorage. there is no server or account.
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback; // storage is blocked or the saved text is damaged
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("could not save", key, error);
  }
}

function createTracker({ key, section, fillRow, onChange }) {
  const form = section.querySelector("form");
  const list = section.querySelector(".log");
  const status = section.querySelector(".status");
  const statusText = status.querySelector("span");
  const template = section.querySelector("template");
  const submitButton = form.querySelector("[type=submit]");
  const cancelButton = form.querySelector(".cancel");
  const addLabel = submitButton.textContent;

  let items = load(key, []);
  let previous = null; // copy of the list from before the last removal, used by undo
  let editingId = null;

  // every change goes through here, so the screen always matches what is saved
  function update(newItems, message = "", canUndo = false) {
    previous = canUndo ? items : null;
    items = newItems;
    save(key, items);
    statusText.textContent = message;
    status.classList.toggle("can-undo", canUndo);
    render();
  }

  function render() {
    const rows = items.map((item) => {
      const row = template.content.firstElementChild.cloneNode(true);
      // textContent keeps typed names as plain text, so they can't inject html
      row.querySelector(".name").textContent = item.name;
      fillRow(row, item);
      row.querySelector(".edit").addEventListener("click", () => startEdit(item));
      row.querySelector(".remove").addEventListener("click", () => {
        if (editingId === item.id) stopEdit();
        update(items.filter((other) => other.id !== item.id), `Removed ${item.name}.`, true);
      });
      return row;
    });
    list.replaceChildren(...rows);
    section.classList.toggle("is-empty", items.length === 0);
    onChange?.(items);
  }

  function add(newItems, message) {
    const withIds = newItems.map((item) => ({ id: crypto.randomUUID(), ...item }));
    update([...items, ...withIds], message);
  }

  // editing reuses the add form: fill it in, then save over the same id
  function startEdit(item) {
    editingId = item.id;
    for (const input of form.querySelectorAll("input")) input.value = item[input.name];
    submitButton.textContent = "Save changes";
    cancelButton.hidden = false;
    form.elements.name.focus();
  }

  function stopEdit() {
    editingId = null;
    form.reset();
    submitButton.textContent = addLabel;
    cancelButton.hidden = true;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // input names match the item's fields, and number inputs are saved as real numbers
    const values = {};
    for (const input of form.querySelectorAll("input")) {
      values[input.name] = input.type === "number" ? Number(input.value) : input.value.trim();
    }
    if (!values.name) return form.elements.name.focus();

    if (editingId) {
      update(items.map((item) => (item.id === editingId ? { ...item, ...values } : item)), `Saved ${values.name}.`);
    } else {
      add([values], `Added ${values.name}.`);
    }
    stopEdit();
  });

  cancelButton.addEventListener("click", stopEdit);
  section.querySelector(".clear").addEventListener("click", () => {
    stopEdit();
    update([], "Cleared the list.", true);
  });
  status.querySelector("button").addEventListener("click", () => update(previous, "Brought back."));

  render();
  return { add };
}

/* calories */

const GOAL_KEY = "CalorieTracker.goal";
const calorieSection = document.getElementById("calories");
const goalInput = document.getElementById("calorie-goal");
let calorieTotal = 0;
goalInput.value = load(GOAL_KEY, 2000);

function showCalories() {
  const goal = Number(goalInput.value) || 2000;
  const left = goal - calorieTotal;
  document.getElementById("calorie-total").textContent = calorieTotal.toLocaleString();
  document.getElementById("calorie-left").textContent =
    left >= 0 ? `${left.toLocaleString()} left` : `${(-left).toLocaleString()} over`;
  // the ring's path has a length of 1, so this is simply the fraction that is filled
  document.getElementById("calorie-ring").style.strokeDashoffset = 1 - Math.min(1, calorieTotal / goal);
}

function setCalorieGoal(goal) {
  goalInput.value = goal;
  save(GOAL_KEY, goal);
  showCalories();
}

goalInput.addEventListener("change", () => setCalorieGoal(Math.max(1, Math.round(goalInput.value) || 2000)));

const foodLog = createTracker({
  key: "CalorieTracker.s1",
  section: calorieSection,
  fillRow(row, food) {
    row.querySelector(".amount").textContent = Number(food.calories).toLocaleString();
  },
  onChange(foods) {
    calorieTotal = foods.reduce((sum, food) => sum + Number(food.calories), 0);
    showCalories();
  },
});

/* exercises */

const BAR_WEIGHT = 45;
// weight in lbs, color, height and thickness of each plate in the drawing
const PLATES = [
  { weight: 45, color: "#2f6bff", height: 150, width: 24 },
  { weight: 35, color: "#ffc61a", height: 132, width: 21 },
  { weight: 25, color: "#24a35a", height: 112, width: 18 },
  { weight: 10, color: "#f2f2ee", height: 78, width: 14 },
  { weight: 5, color: "#e0312f", height: 60, width: 11 },
  { weight: 2.5, color: "#9aa0a8", height: 46, width: 9 },
];

// greedy approach: keep adding the heaviest plate that still fits on one side
function platesPerSide(total) {
  let left = (total - BAR_WEIGHT) / 2;
  const result = [];
  for (const plate of PLATES) {
    while (left >= plate.weight) {
      result.push(plate);
      left -= plate.weight;
    }
  }
  return result;
}

// draws a barbell as svg. the right side is the left side mirrored.
function drawBarbell(plates) {
  let x = 196; // plates start at the collar and stack outward
  const side = plates
    .map(({ color, height, width }, i) => {
      x -= width + 2;
      return `<g class="plate" style="--i:${i}">
        <rect x="${x}" y="${80 - height / 2}" width="${width}" height="${height}" rx="5" fill="${color}"/>
        <rect x="${x + width * 0.62}" y="${80 - height / 2}" width="${width * 0.38}" height="${height}" rx="4" fill="#000" opacity=".2"/>
      </g>`;
    })
    .join("");
  const end = Math.min(x - 14, 60); // the sleeve grows if there are a lot of plates
  const half = `<rect x="${end}" y="73" width="${200 - end}" height="14" rx="3" fill="#aeb3ba"/>
    <rect x="${end}" y="82" width="${200 - end}" height="5" rx="2" fill="#7d828a"/>
    ${side}<rect x="196" y="62" width="11" height="36" rx="3" fill="#8b9098"/>`;
  return `<svg viewBox="${Math.min(0, end)} 0 ${600 - 2 * Math.min(0, end)} 160" aria-hidden="true">
    <rect x="200" y="76" width="200" height="8" fill="#c9cdd2"/>
    <g>${half}</g><g transform="translate(600) scale(-1 1)">${half}</g>
  </svg>`;
}

const exerciseLog = createTracker({
  key: "ExerciseTracker.s2",
  section: document.getElementById("exercises"),
  fillRow(row, { reps, weight }) {
    const plates = platesPerSide(Number(weight));
    row.querySelector(".amount").textContent = `${reps} ${Number(reps) === 1 ? "rep" : "reps"}`;
    row.querySelector(".weight").textContent = Number(weight) ? `${weight} lbs` : "No weight";
    if (!plates.length) return;
    row.querySelector(".bar").innerHTML = drawBarbell(plates);
    // some weights can't be made exactly, since the smallest plate is 2.5
    const loaded = BAR_WEIGHT + 2 * plates.reduce((sum, plate) => sum + plate.weight, 0);
    const label = loaded === Number(weight) ? "On a 45 lb bar" : `Closest on a 45 lb bar (${loaded} lbs)`;
    row.querySelector(".plates").textContent = `${label}: ${plates.map((plate) => plate.weight).join(" + ")} per side`;
  },
});
