// Checks public/projects.json against content.schema.json, plus what a schema can't express.
// Runs before every build: content can be edited from the admin site, and a bad edit must not go live.
import fs from "fs";
import path from "path";
import Ajv from "ajv";

const root = path.join(import.meta.dirname, "..");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

function fail(errors) {
  console.error(`public/projects.json has ${errors.length} problem(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

let content;
try {
  content = readJson("public/projects.json");
} catch (e) {
  fail([e.message]);
}

/** Turns "/projects/3/type" into "projects > squisito > type". */
function describe(pointer) {
  let value = content;
  const names = pointer.split("/").slice(1).map((key) => {
    value = value?.[key];
    return value?.id || (/^\d+$/.test(key) ? `#${Number(key) + 1}` : key);
  });
  return names.join(" > ") || "file";
}

const ajv = new Ajv({ allErrors: true, verbose: true });
// Hints for the admin site's form.
ajv.addVocabulary(["x-multiline", "x-locked", "x-ref"]);
const validate = ajv.compile(readJson("content.schema.json"));

if (!validate(content)) {
  fail(
    validate.errors.map(({ instancePath, message, params, parentSchema }) => {
      const extra = params.additionalProperty ?? params.allowedValues?.join(", ");
      let reason = message + (extra ? `: ${extra}` : "");
      if (params.pattern === "\\S") reason = "must not be empty";
      else if (params.pattern) reason = `not valid. ${parentSchema.description}`;
      return `${describe(instancePath)}: ${reason}`;
    })
  );
}

const errors = [];
for (const list of ["projects", "technologies"]) {
  const seen = new Set();
  for (const { id } of content[list]) {
    if (seen.has(id)) errors.push(`${list} > ${id}: this ID is used twice`);
    seen.add(id);
  }
}
const projectIds = new Set(content.projects.map((p) => p.id));
for (const { id, projects, icon } of content.technologies) {
  for (const project of projects) {
    if (!projectIds.has(project)) errors.push(`technologies > ${id}: there is no project "${project}"`);
  }
  if (icon.startsWith("/") && !fs.existsSync(path.join(root, "public", icon))) {
    errors.push(`technologies > ${id}: the icon public${icon} doesn't exist`);
  }
}
if (errors.length) fail(errors);

console.log(`Content OK: ${content.projects.length} projects, ${content.technologies.length} technologies.`);
