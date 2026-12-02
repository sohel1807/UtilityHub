const fs = require("node:fs/promises");
const path = require("node:path");

async function build() {
  const configuredUrl = process.env.MODAL_API_URL?.trim();
  if (!configuredUrl) {
    throw new Error("Set MODAL_API_URL in Vercel Environment Variables before building.");
  }

  let modalApiUrl;
  try {
    const parsedUrl = new URL(configuredUrl);
    if (!["https:", "http:"].includes(parsedUrl.protocol)) {
      throw new Error("The URL must use HTTP or HTTPS.");
    }
    if (parsedUrl.username || parsedUrl.password) {
      throw new Error("The URL must not contain credentials.");
    }
    modalApiUrl = parsedUrl.origin;
  } catch (error) {
    throw new Error(`Invalid MODAL_API_URL: ${error.message}`);
  }

  const outputDir = path.join(__dirname, "dist");
  await fs.mkdir(outputDir, { recursive: true });
  await fs.copyFile(
    path.join(__dirname, "templates", "index.html"),
    path.join(outputDir, "index.html"),
  );
  await fs.cp(
    path.join(__dirname, "static"),
    path.join(outputDir, "static"),
    { recursive: true, force: true },
  );
  await fs.writeFile(
    path.join(outputDir, "static", "js", "config.js"),
    `window.UTILITYHUB_API_BASE_URL = ${JSON.stringify(modalApiUrl)};\n`,
    "utf8",
  );

  console.log(`Built Vercel frontend with Modal API: ${modalApiUrl}`);
}

build().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
