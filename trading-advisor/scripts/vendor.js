// Copies the two browser libraries into public/vendor so the page needs no CDN.
import fs from "node:fs";
fs.mkdirSync("public/vendor", { recursive: true });
fs.copyFileSync("node_modules/marked/marked.min.js", "public/vendor/marked.min.js");
fs.copyFileSync("node_modules/dompurify/dist/purify.min.js", "public/vendor/purify.min.js");
console.log("vendor files copied");
