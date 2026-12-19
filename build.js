import * as esbuild from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const dev = process.argv.includes("--dev");
const options = {
  entryPoints: ["main.jsx"],
  bundle: true,
  minify: !dev,
  outfile: "dist/app.js",
  define: {
    "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
  },
};
mkdirSync("dist", { recursive: true });
const html = readFileSync("index.html", "utf8").replace(
  'type="module" src="./main.jsx"',
  'src="./app.js"',
);
writeFileSync("dist/index.html", html);
const css = readFileSync("style.css", "utf8");
writeFileSync("dist/style.css", css);
if (dev) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({
    host: "127.0.0.1",
    servedir: "dist",
    port: 5173,
  });
  console.log("http://127.0.0.1:" + port);
} else {
  await esbuild.build(options);
  const js = readFileSync("dist/app.js", "utf8");
  writeFileSync(
    "apps-script/Index.html",
    html
      .replace('<html lang="en">', '<html lang="en" data-mode="private">')
      .replace(/<link .*?>/, () => "<style>" + css + "</style>")
      .replace(/<script.*?<\/script>/, () => "<script>" + js + "</script>"),
  );
}
if (!dev) {
  const { gzipSync } = await import("node:zlib");
  const html = readFileSync("apps-script/Index.html", "utf8");
  writeFileSync(
    "PMMPL-React.html",
    html.replace('data-mode="private"', 'data-mode="preview"'),
  );
  const bits = gzipSync(html)
    .toString("base64")
    .match(/.{1,6000}/g);
  const body = readFileSync("backend.gs", "utf8");
  writeFileSync(
    "apps-script/Code.gs",
    body +
    '\nfunction ui_(){return HtmlService.createHtmlOutputFromFile("Index");}\n',
  );
  const packed =
    "\nfunction ui_(){\n const chunks=" +
    JSON.stringify(bits, null, 2) +
    ';\n const compressed=Utilities.newBlob(Utilities.base64Decode(chunks.join("")),"application/x-gzip","app.html.gz");\n return HtmlService.createHtmlOutput(Utilities.ungzip(compressed).getDataAsString("UTF-8"));\n}\n';
  writeFileSync("INSTALL_Code.gs", body + packed);
}
if (!dev) {
  const body = readFileSync("backend.gs", "utf8");
  writeFileSync(
    "API_ONLY.gs",
    body.replace(
      /function doGet\(\)[\s\S]*?function setup\(/,
      "function setup(",
    ) +
    "\n" +
    readFileSync("api-tail.txt", "utf8"),
  );
}
