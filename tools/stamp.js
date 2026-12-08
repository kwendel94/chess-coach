// Run before each release: node tools/stamp.js
// Lists the app files in sw.js and sets VERSION to a hash of their contents.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const root = path.join(__dirname, "..");
const files = ["index.html", "manifest.webmanifest", "stockfish.js", "stockfish.wasm",
  ...["js", "data", "vendor", "icons"].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => !f.startsWith(".") && f !== "lessons.src.js").map(f => d + "/" + f))];
const h = crypto.createHash("sha256");
for (const f of files) h.update(f).update(fs.readFileSync(path.join(root, f)));
const version = h.digest("hex").slice(0, 12);
const p = path.join(root, "sw.js");
let s = fs.readFileSync(p, "utf8");
s = s.replace(/const VERSION = ".*?";/, `const VERSION = "${version}";`).replace(/const FILES = \[.*?\];/s, "const FILES = " + JSON.stringify(["./", ...files]) + ";");
fs.writeFileSync(p, s);
console.log("sw.js stamped", version, files.length + 1, "files");
