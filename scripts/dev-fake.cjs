// Runs the app with the 5 fake leads and no paid services: npm run dev:fake (http://localhost:3001).
// Uses its own database (data/dev-fake.db) and build folder, so it never touches your real data,
// and emails (confirm links, password resets) are printed in this window instead of sent.
const { spawn } = require("child_process");
const path = require("path");

const root = path.join(__dirname, "..");
const env = {
  ...process.env,
  // empty (not missing) so .env.local can't switch the real keys back on
  APIFY_TOKEN: "",
  GEMINI_API_KEY: "",
  RESEND_API_KEY: "",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  TURSO_DATABASE_URL: "",
  TURSO_AUTH_TOKEN: "",
  DB_PATH: path.join(root, "data", "dev-fake.db"),
  NEXT_DIST_DIR: ".next-fake",
  APP_URL: "http://localhost:3001",
};
const child = spawn(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "-p", "3001"], {
  cwd: root,
  env,
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
