const fs = require("fs");
const path = require("path");

const root = __dirname;
const dist = path.join(root, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const file of ["index.html", "app.js", "styles.css", "runtime-config.js"]) {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
}

const apiBaseUrl = (process.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
fs.writeFileSync(
  path.join(dist, "runtime-config.js"),
  `window.VISIONMATRIX_API_BASE_URL=${JSON.stringify(apiBaseUrl)};\n`
);

const indexPath = path.join(dist, "index.html");
let index = fs.readFileSync(indexPath, "utf8");
fs.writeFileSync(indexPath, index);
