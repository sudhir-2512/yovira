const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const PLAN = require("./data/plan.json");
const DB_FILE = path.join(__dirname, "data", "progress.json");

app.use(express.json());
console.log("PUBLIC FOLDER:", path.join(__dirname, "public"));
app.use(express.static(path.join(__dirname, "public")));

const readDB = () => { try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch { return {}; } };
const writeDB = (db) => fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
const cleanId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "guest";
const today = () => new Date().toISOString().slice(0, 10);
const empty = () => ({ completedDays: [], streak: 0, lastDate: null, history: [] });

app.get("/api/plan", (req, res) => res.json(PLAN));

app.get("/api/progress/:id", (req, res) => {
  res.json(readDB()[cleanId(req.params.id)] || empty());
});

app.post("/api/progress/:id/complete", (req, res) => {
  const day = Number(req.body.day);
  if (!Number.isInteger(day) || day < 1 || day > PLAN.days.length) return res.status(400).json({ error: "Invalid day" });
  const db = readDB();
  const id = cleanId(req.params.id);
  const p = db[id] || empty();
  const t = today();
  if (p.lastDate !== t) {
    const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    p.streak = p.lastDate === y ? p.streak + 1 : 1;
    p.lastDate = t;
  }
  if (!p.completedDays.includes(day)) p.completedDays.push(day);
  p.history.push({ day, date: t });
  db[id] = p;
  writeDB(db);
  res.json(p);
});

app.delete("/api/progress/:id", (req, res) => {
  const db = readDB();
  delete db[cleanId(req.params.id)];
  writeDB(db);
  res.json(empty());
});

app.listen(PORT, () => console.log(`Yoga coach running at http://localhost:${PORT}`));
