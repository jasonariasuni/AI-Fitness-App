// assistant.js
// the fitness assistant. it is rule based: it asks a fixed list of questions,
// checks each answer, then hands the answers to planner.js. no outside ai is called.

const PROFILE_KEY = "FitnessAssistant.profile";

// options are [value, button label, words that count as this answer when typed]
const QUESTIONS = [
  {
    key: "goal",
    text: "What is your main fitness goal?",
    options: [
      ["weight-loss", "Lose weight", "lose", "loss", "cut", "slim"],
      ["muscle-gain", "Build muscle", "muscle", "bulk", "gain", "strength"],
      ["maintain", "Maintain weight", "maintain", "same"],
      ["endurance", "Improve endurance", "endurance", "cardio", "stamina"],
    ],
  },
  { key: "age", text: "How old are you?", min: 18, max: 100, unit: "years" },
  { key: "weight", text: "What do you weigh, in pounds?", min: 80, max: 500, unit: "lbs" },
  { key: "height", text: "How tall are you, in inches? (5 feet 8 is 68)", min: 48, max: 96, unit: "inches" },
  {
    key: "activity",
    text: "How active are you day to day?",
    options: [
      ["sedentary", "Mostly sitting", "sitting", "sedentary", "desk"],
      ["light", "Lightly active", "light", "walk"],
      ["moderate", "Moderately active", "moderate", "regular"],
      ["very", "Very active", "very", "active", "intense"],
    ],
  },
  {
    key: "diets",
    text: "Do you follow any of these diets? You can type more than one.",
    many: true, // the only question that accepts several answers
    options: [
      ["none", "None", "none", "no", "nope", "nothing"],
      ["vegetarian", "Vegetarian", "vegetarian", "no meat"],
      ["vegan", "Vegan", "vegan"],
      ["keto", "Keto", "keto", "low carb"],
      ["gluten-free", "Gluten-free", "gluten", "celiac"],
      ["dairy-free", "Dairy-free", "dairy", "lactose"],
    ],
  },
  {
    key: "frequency",
    text: "How many days a week can you work out?",
    options: [[3, "3 days"], [4, "4 days"], [5, "5 days"], [6, "6 days"]],
  },
  {
    key: "duration",
    text: "How long is each workout?",
    options: [[30, "30 minutes"], [45, "45 minutes"], [60, "60 minutes"], [90, "90 minutes"]],
  },
  {
    key: "level",
    text: "What is your fitness level?",
    options: [
      ["beginner", "Beginner", "beginner", "new", "starting"],
      ["intermediate", "Intermediate", "intermediate", "some"],
      ["advanced", "Advanced", "advanced", "expert", "experienced"],
    ],
  },
  {
    key: "equipment",
    text: "What equipment do you have?",
    options: [
      ["bodyweight", "None, just bodyweight", "bodyweight", "none", "no equipment"],
      ["basic", "Dumbbells at home", "dumbbell", "dumbbells", "basic", "home"],
      ["gym", "Full gym", "gym", "full"],
    ],
  },
];

const chat = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const quickOptions = document.getElementById("quick-options");
const progress = document.getElementById("chat-progress");
const planSection = document.getElementById("plan");
const planStatus = document.getElementById("plan-status");

let step = 0;
let profile = {};
let plan = null;
let busy = false; // true while the assistant is "typing", so fast clicks can't skip a question

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

function addMessage(text, sender) {
  const bubble = document.createElement("p");
  bubble.className = sender;
  bubble.textContent = text;
  chat.append(bubble);
  chat.scrollTop = chat.scrollHeight;
  return bubble;
}

function askQuestion() {
  const question = QUESTIONS[step];
  addMessage(question.text, "bot");
  progress.value = step;
  progress.previousElementSibling.textContent = `Question ${step + 1} of ${QUESTIONS.length}`;
  chatInput.placeholder = question.min ? `${question.min} to ${question.max} ${question.unit}` : "Type or pick an answer";
  quickOptions.replaceChildren(
    ...(question.options ?? []).map(([, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => answer(label));
      return button;
    })
  );
}

// returns the cleaned up answer, or null if it doesn't make sense for the question
function readAnswer(question, text) {
  const typed = text.toLowerCase();
  const number = parseFloat(typed);

  if (question.min) return number >= question.min && number <= question.max ? number : null;

  const matches = question.options
    .filter(([value, label, ...words]) =>
      typeof value === "number"
        ? value === number
        : label.toLowerCase() === typed || words.some((word) => new RegExp(`\\b${word}\\b`).test(typed))
    )
    .map(([value]) => value);

  if (!matches.length) return null;
  // "no meat" also matches "no", so real diets win over "none"
  if (question.many) return matches.filter((value) => value !== "none");
  return matches[0];
}

async function answer(text) {
  if (busy || step >= QUESTIONS.length || !text.trim()) return;
  busy = true;
  addMessage(text.trim(), "user");
  chatInput.value = "";

  const question = QUESTIONS[step];
  const value = readAnswer(question, text.trim());

  const typing = addMessage("", "bot typing");
  typing.innerHTML = "<i></i><i></i><i></i>";
  await wait(600);
  typing.remove();
  busy = false;

  if (value === null) {
    addMessage(
      question.min
        ? `I need a number from ${question.min} to ${question.max}.`
        : `I can only use one of these: ${question.options.map(([, label]) => label).join(", ")}.`,
      "bot"
    );
    return;
  }

  profile[question.key] = value;
  step += 1;
  if (step < QUESTIONS.length) return askQuestion();

  save(PROFILE_KEY, profile);
  finishChat("Your plan is ready below.");
  planSection.scrollIntoView();
}

function finishChat(message) {
  step = QUESTIONS.length;
  addMessage(message, "bot");
  quickOptions.replaceChildren();
  progress.value = QUESTIONS.length;
  progress.previousElementSibling.textContent = "All questions answered";
  chatForm.hidden = true;
  showPlan();
}

// planner.js only returns text from its own lists, so building html from it is safe
function showPlan() {
  const diet = makeDietPlan(profile);
  const workouts = makeWorkoutPlan(profile);
  plan = { diet, workouts };

  document.getElementById("plan-figures").innerHTML = [
    ["Calories a day", diet.calories.toLocaleString()],
    ["Protein", `${diet.protein} g`],
    ["Carbs", `${diet.carbs} g`],
    ["Fat", `${diet.fat} g`],
  ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");

  document.getElementById("plan-workouts").innerHTML = workouts.map(({ day, title, note, exercises }) => `
    <li class="rise">
      <h4>${day}</h4>
      <div><h5>${title}</h5><p>${note}</p></div>
      <ul>${exercises.map(({ name, detail }) => `<li><span>${name}</span> <b>${detail}</b></li>`).join("")}</ul>
    </li>`).join("");

  document.getElementById("plan-meals").innerHTML = diet.days.map(({ day, meals }) => `
    <li class="rise">
      <h4>${day}</h4>
      ${meals.map(({ meal, food, calories, protein }) => `
        <div><h5>${meal}</h5><p>${food}</p><b>${calories} cal, ${protein} g protein</b></div>`).join("")}
    </li>`).join("");

  document.getElementById("plan-diets").textContent = profile.diets.length
    ? `Meals are ${profile.diets.join(", ")}.`
    : "";
  planStatus.textContent = "";
  planSection.hidden = false;
}

// adds today's meals to the calorie log and uses the plan's target as the goal
document.getElementById("save-diet").addEventListener("click", () => {
  const today = plan.diet.days[(new Date().getDay() + 6) % 7]; // getDay starts on sunday, our list on monday
  foodLog.add(today.meals.map(({ food, calories }) => ({ name: food, calories })), `Added ${today.day}'s meals from your plan.`);
  setCalorieGoal(plan.diet.calories);
  planStatus.textContent = `Added ${today.day}'s four meals to Calories and set your goal to ${plan.diet.calories.toLocaleString()}.`;
});

// adds each exercise once, starting at no added weight for the user to fill in
document.getElementById("save-workout").addEventListener("click", () => {
  const exercises = new Map(); // keyed by name so repeats across days collapse into one
  for (const { exercises: list } of plan.workouts) {
    for (const { name, reps, detail } of list) {
      // warm-ups and cool-downs have no reps, and cardio is logged with its minutes
      if (reps) exercises.set(name, { name: reps === 1 ? `${name}, ${detail}` : name, reps, weight: 0 });
    }
  }
  exerciseLog.add([...exercises.values()], "Added the exercises from your plan.");
  planStatus.textContent = `Added ${exercises.size} ${exercises.size === 1 ? "exercise" : "exercises"} to your exercise log.`;
});

document.getElementById("new-plan").addEventListener("click", () => {
  step = 0;
  profile = {};
  save(PROFILE_KEY, null);
  planSection.hidden = true;
  chat.replaceChildren();
  chatForm.hidden = false;
  askQuestion();
  document.getElementById("assistant").scrollIntoView();
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  answer(chatInput.value);
});

// bring back the last plan if there is one, otherwise start the questions
const savedProfile = load(PROFILE_KEY, null);
if (savedProfile) {
  profile = savedProfile;
  finishChat("Welcome back. Your last plan is below.");
} else {
  addMessage("Hi, I can build you a week of meals and workouts. It takes ten short questions.", "bot");
  askQuestion();
}
