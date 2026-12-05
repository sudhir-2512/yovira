import { PoseLandmarker, FilesetResolver, DrawingUtils } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
import { setSize, bodyVisible, checkPose, templates } from "./poses.js";

const $ = (id) => document.getElementById(id);
const uid = localStorage.yogaUid || (localStorage.yogaUid = "u" + Math.random().toString(36).slice(2, 12));
let plan, progress, landmarker, stream;
let day = null, poseIdx = 0, running = false, paused = false, muted = false;
let goodSince = null, lastGood = 0, lastSpoken = 0, lastVideoTime = -1;

// ---------- voice ----------
function speak(text, force = false) {
  if (muted || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  if (force) synth.cancel(); else if (synth.speaking) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  synth.speak(u);
}
const say = (text, force) => { $("message").textContent = text; speak(text, force); };

// ---------- home screen ----------
async function api(path, opts) { const r = await fetch(path, opts); return r.json(); }
async function loadHome() {
  plan = plan || (await api("/api/plan"));
  progress = await api(`/api/progress/${uid}`);
  $("streak").textContent = `${progress.completedDays.length} of 7 days done · streak ${progress.streak} day${progress.streak === 1 ? "" : "s"}`;
  $("days").innerHTML = "";
  plan.days.forEach((d) => {
    const done = progress.completedDays.includes(d.day);
    const open = d.day === 1 || progress.completedDays.includes(d.day - 1) || done;
    const b = document.createElement("button");
    b.className = "day" + (done ? " done" : "");
    b.disabled = !open;
    b.innerHTML = `<b>Day ${d.day}</b>${d.title}<span>${d.poses.length} poses</span><span class="s">${done ? "Completed" : open ? "Ready" : "Locked"}</span>`;
    b.onclick = () => startDay(d);
    $("days").appendChild(b);
  });
}
$("reset").onclick = async () => { if (confirm("Reset all progress?")) { await api(`/api/progress/${uid}`, { method: "DELETE" }); loadHome(); } };

// ---------- camera + model ----------
async function setup() {
  if (landmarker) return;
  const fileset = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task", delegate },
    runningMode: "VIDEO", numPoses: 1,
  });
  try { landmarker = await PoseLandmarker.createFromOptions(fileset, opts("GPU")); }
  catch { landmarker = await PoseLandmarker.createFromOptions(fileset, opts("CPU")); }
}
async function startCamera() {
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false });
  const v = $("video");
  v.srcObject = stream;
  await v.play();
  $("overlay").width = v.videoWidth; $("overlay").height = v.videoHeight;
  setSize(v.videoWidth, v.videoHeight);
}
function stopCamera() { stream?.getTracks().forEach((t) => t.stop()); stream = null; }

// ---------- session ----------
async function startDay(d) {
  day = d; poseIdx = 0;
  $("home").hidden = true; $("session").hidden = false; $("loading").hidden = false;
  try { await setup(); await startCamera(); }
  catch (e) {
    $("loading").textContent = "Camera or model could not start. Allow camera access and check your internet connection.";
    console.error(e); return;
  }
  $("loading").hidden = true;
  running = true;
  speak(`Welcome to day ${d.day}, ${d.title}. Let's begin.`, true);
  beginPose();
  requestAnimationFrame(loop);
}
function drawTemplate(id) {
  const t = templates[id], L = (a, b) => `<line x1="${t[a][0]}" y1="${t[a][1]}" x2="${t[b][0]}" y2="${t[b][1]}"/>`;
  $("template").innerHTML = `<circle cx="${t.h[0]}" cy="${t.h[1]}" r="9"/>` +
    [["ls","rs"],["rs","rh"],["rh","lh"],["lh","ls"],["ls","le"],["le","lw"],["rs","re"],["re","rw"],["lh","lk"],["lk","la"],["rh","rk"],["rk","ra"]].map(([a, b]) => L(a, b)).join("");
}
function beginPose() {
  const id = day.poses[poseIdx], p = plan.poses[id];
  goodSince = null; lastGood = 0; paused = false;
  $("poseName").textContent = p.name; $("sanskrit").textContent = p.sanskrit;
  $("progressText").textContent = `Pose ${poseIdx + 1} of ${day.poses.length} · hold ${day.hold} seconds`;
  $("say").textContent = p.say; $("bar").style.width = "0";
  drawTemplate(id);
  setState("idle");
  say(`${p.name}. ${p.say}`, true);
  lastSpoken = performance.now() + 4000; // let the intro finish before corrections
}
function setState(s) { $("frame").dataset.state = s; $("light").setAttribute("aria-label", s === "green" ? "Correct" : s === "red" ? "Needs adjustment" : "Waiting"); }

function nextPose() {
  paused = true;
  setState("green");
  say(poseIdx + 1 < day.poses.length ? "Perfect! Well done. Get ready for the next pose." : "Perfect! That was your last pose.", true);
  setTimeout(async () => {
    poseIdx++;
    if (poseIdx < day.poses.length) beginPose(); else finishDay();
  }, 3500);
}
async function finishDay() {
  running = false; stopCamera();
  progress = await api(`/api/progress/${uid}/complete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ day: day.day }) });
  $("doneTitle").textContent = `Day ${day.day} complete`;
  $("doneText").textContent = day.day === 7 ? "You finished the whole week. Wonderful work." : `Streak: ${progress.streak} day${progress.streak === 1 ? "" : "s"}. Come back tomorrow for day ${day.day + 1}.`;
  $("done").hidden = false;
  speak(`Day ${day.day} complete. Great work.`, true);
}
$("doneBtn").onclick = () => { $("done").hidden = true; $("session").hidden = true; $("home").hidden = false; loadHome(); };
$("stop").onclick = () => { running = false; stopCamera(); speechSynthesis.cancel(); $("session").hidden = true; $("home").hidden = false; loadHome(); };
$("skip").onclick = () => { if (running && !paused) nextPose(); };
$("mute").onclick = () => { muted = !muted; $("mute").textContent = `Voice: ${muted ? "off" : "on"}`; if (muted) speechSynthesis.cancel(); };

// ---------- main loop ----------
function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  const v = $("video");
  if (v.currentTime === lastVideoTime) return;
  lastVideoTime = v.currentTime;
  const now = performance.now();
  const res = landmarker.detectForVideo(v, now);
  const lm = res.landmarks?.[0];
  const ctx = $("overlay").getContext("2d");
  ctx.clearRect(0, 0, $("overlay").width, $("overlay").height);
  if (paused) return;

  if (!lm) { setState("idle"); goodSince = null; return hint("Step into the camera view.", now); }
  if (!bodyVisible(lm)) { setState("idle"); goodSince = null; draw(ctx, lm, "#9db3b0"); return hint("Step back so your whole body is visible, from head to feet.", now); }

  const issues = checkPose(day.poses[poseIdx], lm);
  if (issues.length === 0) { lastGood = now; if (!goodSince) { goodSince = now; say("Good, hold it there.", true); } }
  else if (now - lastGood > 500) goodSince = null;

  const green = goodSince !== null;
  setState(green ? "green" : "red");
  draw(ctx, lm, green ? "#3ddc84" : "#ff4d5e");
  $("bar").style.width = green ? Math.min(100, ((now - goodSince) / (day.hold * 1000)) * 100) + "%" : "0";
  if (green && now - goodSince >= day.hold * 1000) return nextPose();
  if (!green) hint(issues[0], now, true);
}
function hint(text, now, speakIt = true) {
  $("message").textContent = text;
  if (speakIt && now - lastSpoken > 5000) { lastSpoken = now; speak(text); }
}
function draw(ctx, lm, color) {
  const d = new DrawingUtils(ctx);
  d.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color, lineWidth: 5 });
  d.drawLandmarks(lm, { color, radius: 4 });
}

loadHome().catch(() => ($("streak").textContent = "Cannot reach the server. Run: npm start"));

