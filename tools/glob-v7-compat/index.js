const fs = require("fs");
const path = require("path");

function loadGlob14() {
  const sibling = path.resolve(__dirname, "../glob14");
  if (fs.existsSync(path.join(sibling, "package.json"))) return require(sibling);
  const storeRoot = path.resolve(__dirname, "../../node_modules/.pnpm");
  const entry = fs
    .readdirSync(storeRoot)
    .find((name) => name.startsWith("glob@file+"));
  if (!entry) {
    throw new Error("glob 14 was not installed for the glob 7 wrapper");
  }
  return require(path.join(storeRoot, entry, "node_modules", "glob14"));
}

const real = loadGlob14();

const glob14 = real.glob ?? real;

function glob(pattern, options, callback) {
  if (typeof options === "function") {
    callback = options;
    options = {};
  }
  const promise = glob14(pattern, options);
  if (typeof callback !== "function") return promise;
  promise.then(
    (matches) => callback(null, matches),
    (error) => callback(error),
  );
}

glob.sync = glob14.sync ?? real.globSync ?? real.sync;
glob.hasMagic = glob14.hasMagic ?? real.hasMagic;
glob.glob = glob;
glob.Glob = glob14.Glob ?? real.Glob;
glob.globSync = glob.sync;

module.exports = glob;
