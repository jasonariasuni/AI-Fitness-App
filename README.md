# AI Fitness App

A one-page fitness tracker for logging meals and exercises, with an assistant that builds a week of meals and workouts from ten questions. Created as a group project for CMSC 355 (Software Engineering).

## Features

- **Calories:** add, edit and remove foods, and see the total against a daily goal.
- **Exercises:** log reps and weight, and see which plates to load on a 45 lb bar.
- **Fitness assistant:** answers become a calorie target, macros, seven days of meals and a workout schedule. The meals and exercises can be sent straight to the logs.
- **Private:** everything is saved in the browser with `localStorage`. There is no server or account.

## How the assistant works

The assistant is rule based. It does not call an outside AI model, so it needs no API key and works offline.

1. It asks ten questions and checks each answer.
2. Calories come from the Mifflin-St Jeor formula, multiplied by activity level and adjusted for the goal.
3. Foods carry tags such as `meat` or `gluten`, and each diet filters out the tags it can't have.
4. Workouts are picked from lists based on goal, equipment, level and time.

The results are general estimates, not medical advice.

## Files

| File | What it does |
|------|--------------|
| `index.html` | The page |
| `styles.css` | Layout, colors and animations |
| `js/planner.js` | The math and rules behind the meal and workout plans |
| `js/tracker.js` | The calorie and exercise logs, saving, and the plate calculator |
| `js/assistant.js` | The chat questions and showing the plan |
| `js/motion.js` | Scroll animations |

## Run it

Download the repository and open `index.html` in a browser. There is nothing to install.

To publish it with GitHub Pages, go to **Settings > Pages**, choose **Deploy from a branch**, and pick `main` and `/ (root)`.

## Built with

HTML, CSS and JavaScript, with no frameworks.

## Contributors

Jason Arias, with classmates from CMSC 355.
