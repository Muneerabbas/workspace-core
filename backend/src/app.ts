import express from "express";

console.log("🔥 app.ts executed");

const app = express();

app.get("/", (req, res) => {
  console.log("GET / hit");
  res.send("Hello World");
});

export default app;
