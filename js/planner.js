// planner.js
// turns the user's answers into a diet plan and a workout plan.
// nothing here touches the page, so the math is easy to read and test alone.

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// how much a person's activity raises the calories they burn at rest
const ACTIVITY = { sedentary: 1.2, light: 1.375, moderate: 1.55, very: 1.725 };

// calories added or removed per day, and grams of protein per kg of body weight
const GOALS = {
  "weight-loss": { calories: -500, protein: 1.2 },
  "muscle-gain": { calories: 300, protein: 1.6 },
  maintain: { calories: 0, protein: 1 },
  endurance: { calories: 0, protein: 1 },
};

// each diet lists the tags it can't have. foods below carry those tags.
const DIETS = {
  vegetarian: ["meat"],
  vegan: ["meat", "dairy", "egg"],
  keto: ["carbs"],
  "gluten-free": ["gluten"],
  "dairy-free": ["dairy"],
};

// every list ends up with at least one untagged food, so any mix of diets still gets a meal
const FOODS = {
  breakfast: [
    ["Oatmeal with berries", "carbs", "gluten"],
    ["Scrambled eggs with spinach and avocado", "egg"],
    ["Tofu scramble with spinach and avocado"],
  ],
  snack: [["Greek yogurt with berries", "dairy"], ["Mixed nuts"]],
  protein: [
    ["Chicken breast", "meat"], ["Salmon", "meat"], ["Lean beef", "meat"], ["Eggs", "egg"],
    ["Turkey", "meat"], ["Tuna", "meat"], ["Tofu"], ["Lentils", "carbs"],
    ["Chickpeas", "carbs"], ["Black beans", "carbs"],
  ],
  side: [
    ["brown rice", "carbs"], ["whole wheat bread", "carbs", "gluten"], ["quinoa", "carbs"],
    ["sweet potato", "carbs"], ["broccoli"], ["cauliflower"], ["zucchini"],
  ],
};

// share of the day's calories and protein that goes to each meal (adds up to 1)
const MEALS = { Breakfast: 0.25, Lunch: 0.35, Snack: 0.1, Dinner: 0.3 };

const LEVELS = {
  beginner: { sets: 3, upper: "8-10", lower: "10-12" },
  intermediate: { sets: 4, upper: "10-12", lower: "12-15" },
  advanced: { sets: 4, upper: "12-15", lower: "15-20" },
};

const EXERCISES = {
  full: {
    bodyweight: ["Push-ups", "Bodyweight squats", "Lunges", "Chair dips", "Glute bridges"],
    basic: ["Dumbbell press", "Dumbbell squats", "Dumbbell rows", "Dumbbell lunges", "Dumbbell shoulder press"],
    gym: ["Bench press", "Squats", "Barbell rows", "Deadlifts", "Overhead press"],
  },
  upper: {
    bodyweight: ["Push-ups", "Pike push-ups", "Chair dips", "Pull-ups"],
    basic: ["Dumbbell press", "Dumbbell rows", "Dumbbell shoulder press", "Dumbbell bicep curls"],
    gym: ["Bench press", "Bent-over rows", "Overhead press", "Pull-ups"],
  },
  lower: {
    bodyweight: ["Bodyweight squats", "Lunges", "Bulgarian split squats", "Glute bridges"],
    basic: ["Dumbbell squats", "Dumbbell lunges", "Dumbbell Romanian deadlifts", "Dumbbell calf raises"],
    gym: ["Barbell squats", "Romanian deadlifts", "Leg press", "Leg curls"],
  },
};

// which days to train (0 is monday), spaced so rest days fall between sessions
const SCHEDULE = { 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };

// keep only the foods that don't carry a tag banned by one of the user's diets
function allowedFoods(foods, diets) {
  const banned = diets.flatMap((diet) => DIETS[diet]);
  return foods
    .filter(([, ...tags]) => !tags.some((tag) => banned.includes(tag)))
    .map(([name]) => name);
}

function makeDietPlan({ goal, age, weight, height, activity, diets }) {
  const kg = weight / 2.20462;
  const cm = height * 2.54;

  // mifflin-st jeor formula for calories burned at rest.
  // it uses +5 for men and -161 for women. we don't ask, so -78 is the middle.
  const resting = 10 * kg + 6.25 * cm - 5 * age - 78;

  // never suggest under 1200 calories, even if the formula lands lower
  const calories = Math.max(1200, Math.round(resting * ACTIVITY[activity] + GOALS[goal].calories));

  // protein and carbs have 4 calories per gram and fat has 9. fat fills what is left.
  const protein = Math.round(kg * GOALS[goal].protein);
  const carbs = Math.round((calories * (diets.includes("keto") ? 0.05 : 0.45)) / 4);
  const fat = Math.round((calories - protein * 4 - carbs * 4) / 9);

  const options = Object.fromEntries(
    Object.entries(FOODS).map(([type, foods]) => [type, allowedFoods(foods, diets)])
  );
  // % wraps back to the start of a list, so short lists still cover all seven days
  const pick = (type, i) => options[type][i % options[type].length];

  const days = DAYS.map((day, i) => {
    const food = {
      Breakfast: pick("breakfast", i),
      Lunch: `${pick("protein", i)} with ${pick("side", i)}`,
      Snack: pick("snack", i),
      Dinner: `${pick("protein", i + 1)} with ${pick("side", i + 1)}`,
    };
    const meals = Object.entries(MEALS).map(([meal, share]) => ({
      meal,
      food: food[meal],
      calories: Math.round(calories * share),
      protein: Math.round(protein * share),
    }));
    return { day, meals };
  });

  return { calories, protein, carbs, fat, days };
}

function makeStrengthDay(type, { duration, level, equipment }) {
  const { sets, upper, lower } = LEVELS[level];
  const reps = type === "lower" ? lower : upper;
  // shorter sessions get fewer exercises: 3 for 30 min, 4 for 45, 5 for an hour or more
  const count = Math.min(5, duration / 15 + 1);
  return {
    title: { full: "Full body", upper: "Upper body", lower: "Lower body" }[type],
    note: `Rest ${equipment === "gym" ? 90 : 60} seconds between sets.`,
    exercises: EXERCISES[type][equipment].slice(0, count).map((name) => ({
      name,
      detail: `${sets} sets of ${reps}`,
      reps: parseInt(reps), // "8-10" becomes 8, the number to start from
    })),
  };
}

function makeCardioDay({ goal, duration, level }) {
  const steady = level === "beginner" ? "Jog, walking when needed" : "Steady run";
  const quick = goal === "endurance" ? "Running intervals" : "Interval circuit";
  return {
    title: goal === "endurance" ? "Endurance" : "Cardio",
    note: "Build up the pace a little each week.",
    exercises: [
      { name: "Warm-up", detail: "5 min" },
      // warm-up and cool-down take 10 minutes, the main part gets the rest
      { name: duration === 30 ? quick : steady, detail: `${duration - 10} min`, reps: 1 },
      { name: "Cool-down and stretching", detail: "5 min" },
    ],
  };
}

function makeWorkoutPlan(profile) {
  const { goal, frequency } = profile;
  const cardioDays = Math.ceil(frequency * 0.6);

  return SCHEDULE[frequency].map((dayIndex, i) => {
    let session;
    if (goal === "muscle-gain") session = makeStrengthDay(i % 2 ? "lower" : "upper", profile);
    else if (goal === "endurance") session = makeCardioDay(profile);
    else {
      // weight loss does its cardio days first, maintain alternates
      const cardio = goal === "weight-loss" ? i < cardioDays : i % 2 === 1;
      session = cardio ? makeCardioDay(profile) : makeStrengthDay("full", profile);
    }
    return { day: DAYS[dayIndex], ...session };
  });
}
