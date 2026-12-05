# Yoga AI Coach

Webcam yoga trainer: shows a target pose, checks your body with AI pose detection (MediaPipe),
turns the frame GREEN when correct and RED when wrong, speaks corrections, and moves to the
next pose after you hold it correctly. Includes a 7-day plan with progress and streak saved by the backend.

## Run in VS Code
1. Install Node.js 18+ from https://nodejs.org
2. Open this folder in VS Code (File > Open Folder)
3. Open the terminal (Ctrl+`) and run:
   npm install
   npm start
4. Open http://localhost:3000 in Chrome or Edge and allow the camera.

Needs internet (loads the MediaPipe library and pose model from CDN). Use `npm run dev` to auto-restart the server.

## Tips
- Place the camera so your whole body (head to feet) is visible, about 2 to 3 metres away, with good light.
- Face the camera. All poses are front-facing.
- Voice uses the browser's built-in speech (works in Chrome/Edge/Safari).

## Structure
- server.js: Express API (plan, progress, streak) + static hosting
- data/plan.json: 7-day plan and pose descriptions (edit to change days, poses, hold time)
- public/poses.js: pose-checking rules (joint angles) and template drawings
- public/app.js: camera, detection loop, green/red light, voice, flow
- data/progress.json: saved progress (created automatically)

## Add a new pose
1. Add an entry in data/plan.json under "poses"
2. Add a checker with the same id in public/poses.js (checkers) and a drawing (templates)
3. Add the id to a day's "poses" list

This is a practice aid, not medical advice. Do not push through pain.
