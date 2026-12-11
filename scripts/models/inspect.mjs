/*
  3D model inspector for AUTOVÉRA.

  Reads every .glb / .gltf file under public/models/cars and reports what is
  really inside it: parts, materials, triangle count, textures, real-world
  size and position. Nothing is guessed: every number comes from the file.

  Run it with:   npm run models:inspect
  It prints a summary and writes two files:
    docs/3d-assets/model-inspection.md    (readable report)
    docs/3d-assets/model-inspection.json  (the same facts as data)

  It has no dependencies. A .glb file is a small header, then a JSON
  description of the scene, then one block of binary data. We only need the
  JSON part and a few bytes of each embedded image.
*/

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const MODELS_DIR = join(ROOT, "public/models/cars");
const OUT_DIR = join(ROOT, "docs/3d-assets");

/* ---------- Reading the file ---------- */

function readGltf(file) {
  const bytes = readFileSync(file);
  if (file.endsWith(".gltf")) {
    return { json: JSON.parse(bytes.toString("utf8")), bin: null };
  }
  if (bytes.toString("latin1", 0, 4) !== "glTF") {
    throw new Error("Not a GLB file (missing glTF header)");
  }
  let offset = 12; // skip magic, version, total length
  let json = null;
  let bin = null;
  while (offset < bytes.length) {
    const length = bytes.readUInt32LE(offset);
    const type = bytes.readUInt32LE(offset + 4);
    const chunk = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString("utf8"));
    if (type === 0x004e4942) bin = chunk;
    offset += 8 + length;
  }
  if (!json) throw new Error("GLB file has no JSON chunk");
  return { json, bin };
}

/* ---------- Small matrix helpers (glTF matrices are column-major) ---------- */

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) {
        out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
      }
    }
  }
  return out;
}

function localMatrix(node) {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [qx, qy, qz, qw] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  return [
    (1 - 2 * (qy * qy + qz * qz)) * sx,
    2 * (qx * qy + qz * qw) * sx,
    2 * (qx * qz - qy * qw) * sx,
    0,
    2 * (qx * qy - qz * qw) * sy,
    (1 - 2 * (qx * qx + qz * qz)) * sy,
    2 * (qy * qz + qx * qw) * sy,
    0,
    2 * (qx * qz + qy * qw) * sz,
    2 * (qy * qz - qx * qw) * sz,
    (1 - 2 * (qx * qx + qy * qy)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ];
}

function transformPoint(m, [x, y, z]) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

class Box {
  min = [Infinity, Infinity, Infinity];
  max = [-Infinity, -Infinity, -Infinity];
  add(point) {
    for (let i = 0; i < 3; i++) {
      this.min[i] = Math.min(this.min[i], point[i]);
      this.max[i] = Math.max(this.max[i], point[i]);
    }
  }
  get empty() {
    return this.min[0] === Infinity;
  }
  get size() {
    return this.max.map((value, i) => value - this.min[i]);
  }
  get centre() {
    return this.max.map((value, i) => (value + this.min[i]) / 2);
  }
}

/* ---------- Images: read width and height from the file header ---------- */

function imageSize(bytes, mime) {
  try {
    if (mime === "image/png") {
      return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
    }
    if (mime === "image/webp") {
      const format = bytes.toString("latin1", 12, 16);
      if (format === "VP8X") {
        return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
      }
      if (format === "VP8 ") {
        return [
          bytes.readUInt16LE(26) & 0x3fff,
          bytes.readUInt16LE(28) & 0x3fff,
        ];
      }
      if (format === "VP8L") {
        const bits = bytes.readUInt32LE(21);
        return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
      }
    }
    if (mime === "image/jpeg") {
      let offset = 2;
      while (offset < bytes.length) {
        const marker = bytes[offset + 1];
        const length = bytes.readUInt16BE(offset + 2);
        if (
          marker >= 0xc0 &&
          marker <= 0xcf &&
          ![0xc4, 0xc8, 0xcc].includes(marker)
        ) {
          return [
            bytes.readUInt16BE(offset + 7),
            bytes.readUInt16BE(offset + 5),
          ];
        }
        offset += 2 + length;
      }
    }
  } catch {
    // Fall through: the size stays unknown rather than guessed.
  }
  return null;
}

/* ---------- What each part is, judged from its material name ---------- */

// Order matters: the first rule that matches wins. "interior_trim" must be
// read as interior and "lamp_glass" as a light, and the word "trim" must not
// be mistaken for a wheel "rim".
const PART_RULES = [
  ["body paint", /^(paint|body|car_?paint)$/],
  ["brake calipers", /caliper/],
  ["brake discs", /brake|disc/],
  ["tyres", /tyre|tire/],
  ["interior", /interior|seat|dash|leather|cabin/],
  ["wheels", /wheel|(^|_)rims?($|_)/],
  ["lights", /lamp|light/],
  ["glass", /glass|window/],
  ["badges and plates", /badge|logo|plate/],
  ["trim and other", /./],
];

function partFor(materialName) {
  const name = (materialName ?? "").toLowerCase();
  return PART_RULES.find(([, rule]) => rule.test(name))[0];
}

// glTF stores colours in linear light. Convert to the familiar #rrggbb.
function toHex([r, g, b]) {
  const channel = (value) => {
    const srgb =
      value <= 0.0031308
        ? value * 12.92
        : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, srgb)) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

/* ---------- Inspecting one model ---------- */

function inspect(file) {
  const { json, bin } = readGltf(file);
  const accessors = json.accessors ?? [];
  const usesDraco = (json.extensionsUsed ?? []).includes(
    "KHR_draco_mesh_compression",
  );

  const materials = (json.materials ?? []).map((material, index) => {
    const pbr = material.pbrMetallicRoughness ?? {};
    const textures = [
      pbr.baseColorTexture && "base colour",
      pbr.metallicRoughnessTexture && "metal/roughness",
      material.normalTexture && "normal",
      material.occlusionTexture && "occlusion",
      material.emissiveTexture && "emissive",
    ].filter(Boolean);
    const emissive = material.emissiveFactor ?? [0, 0, 0];
    return {
      index,
      name: material.name ?? `(unnamed ${index})`,
      part: partFor(material.name),
      colour: toHex(pbr.baseColorFactor ?? [1, 1, 1]),
      opacity: (pbr.baseColorFactor ?? [1, 1, 1, 1])[3],
      metallic: pbr.metallicFactor ?? 1,
      roughness: pbr.roughnessFactor ?? 1,
      alphaMode: material.alphaMode ?? "OPAQUE",
      doubleSided: material.doubleSided ?? false,
      emissive: emissive.some((value) => value > 0) ? toHex(emissive) : null,
      textures,
      extensions: Object.keys(material.extensions ?? {}),
      hasUvs: true,
      triangles: 0,
      meshes: [],
    };
  });

  const box = new Box();
  const meshes = [];
  let triangles = 0;
  let vertices = 0;

  function visit(nodeIndex, parentMatrix) {
    const node = json.nodes[nodeIndex];
    const world = multiply(parentMatrix, localMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = json.meshes[node.mesh];
      const meshBox = new Box();
      let meshTriangles = 0;
      const meshMaterials = new Set();
      for (const primitive of mesh.primitives) {
        const position = accessors[primitive.attributes.POSITION];
        const count =
          primitive.indices !== undefined
            ? accessors[primitive.indices].count
            : position.count;
        const mode = primitive.mode ?? 4;
        const primitiveTriangles =
          mode === 4 ? count / 3 : mode === 5 || mode === 6 ? count - 2 : 0;
        meshTriangles += primitiveTriangles;
        vertices += position.count;
        if (position.min && position.max) {
          for (const x of [position.min[0], position.max[0]]) {
            for (const y of [position.min[1], position.max[1]]) {
              for (const z of [position.min[2], position.max[2]]) {
                const point = transformPoint(world, [x, y, z]);
                meshBox.add(point);
                box.add(point);
              }
            }
          }
        }
        const material = materials[primitive.material];
        if (material) {
          // Texture coordinates (UVs) are what let a picture or pattern be
          // wrapped onto a surface. Without them only plain colours work.
          material.hasUvs &&= primitive.attributes.TEXCOORD_0 !== undefined;
          material.triangles += primitiveTriangles;
          material.meshes.push(node.name ?? mesh.name ?? `mesh ${node.mesh}`);
          meshMaterials.add(material.name);
        }
      }
      triangles += meshTriangles;
      meshes.push({
        name: node.name ?? mesh.name ?? `mesh ${node.mesh}`,
        materials: [...meshMaterials],
        primitives: mesh.primitives.length,
        triangles: meshTriangles,
        size: meshBox.empty ? null : meshBox.size,
      });
    }
    for (const child of node.children ?? []) visit(child, world);
  }

  const scene = json.scenes?.[json.scene ?? 0];
  for (const rootNode of scene?.nodes ?? []) visit(rootNode, IDENTITY);

  const images = (json.images ?? []).map((image, index) => {
    const view = json.bufferViews?.[image.bufferView];
    const bytes =
      view && bin
        ? bin.subarray(
            view.byteOffset ?? 0,
            (view.byteOffset ?? 0) + view.byteLength,
          )
        : null;
    return {
      name: image.name ?? `image ${index}`,
      type: image.mimeType ?? "external file",
      bytes: bytes?.length ?? null,
      size: bytes ? imageSize(bytes, image.mimeType) : null,
    };
  });

  const [width, height, length] = box.size;
  const centre = box.centre;
  const checks = {
    // A road car is roughly 3.5 to 5.6 m long. Far outside that means the
    // model is not in metres.
    realWorldScale: length > 3.5 && length < 5.6 && width > 1.6 && width < 2.4,
    lengthAlongZ: length > width,
    tyresOnGround: Math.abs(box.min[1]) < 0.02,
    centred: Math.abs(centre[0]) < 0.05 && Math.abs(centre[2]) < 0.05,
  };

  const parts = {};
  for (const material of materials) {
    (parts[material.part] ??= []).push(material.name);
  }

  return {
    file: relative(ROOT, file),
    url: "/" + relative(join(ROOT, "public"), file),
    bytes: statSync(file).size,
    generator: json.asset?.generator ?? "unknown",
    extensionsUsed: json.extensionsUsed ?? [],
    extensionsRequired: json.extensionsRequired ?? [],
    dracoCompressed: usesDraco,
    nodes: (json.nodes ?? []).length,
    meshCount: meshes.length,
    materialCount: materials.length,
    triangles,
    vertices,
    animations: (json.animations ?? []).length,
    textures: (json.textures ?? []).length,
    images,
    dimensions: { width, height, length },
    lowestPoint: box.min[1],
    centre,
    checks,
    parts,
    meshes,
    materials,
  };
}

/* ---------- Finding the files ---------- */

function findModels(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findModels(path));
    else if (/\.(glb|gltf)$/i.test(entry.name)) found.push(path);
  }
  return found.sort();
}

/* ---------- Writing the report ---------- */

const megabytes = (bytes) => `${(bytes / 1048576).toFixed(2)} MB`;
const metres = (value) => `${value.toFixed(3)} m`;
const yesNo = (value) => (value ? "Yes" : "No");
const number = (value) => Math.round(value).toLocaleString("en-US");

function markdown(reports, failures) {
  const lines = [
    "# 3D model inspection",
    "",
    "Generated by `npm run models:inspect`. Do not edit by hand: run the command again after a model changes.",
    "",
    "Every figure below is read from the model file itself. Part names are judged from material names, so a part is only listed when a material with a matching name exists.",
    "",
    "## Summary",
    "",
    "| Model | File size | Triangles | Parts | Materials | Textures | Draco | Length × width × height |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const report of reports) {
    const { width, height, length } = report.dimensions;
    lines.push(
      `| \`${report.file.split("/").pop()}\` | ${megabytes(report.bytes)} | ${number(report.triangles)} | ${report.meshCount} | ${report.materialCount} | ${report.images.length} | ${yesNo(report.dracoCompressed)} | ${length.toFixed(2)} × ${width.toFixed(2)} × ${height.toFixed(2)} m |`,
    );
  }
  for (const failure of failures) {
    lines.push(
      `| \`${failure.file}\` | could not be read: ${failure.error} | | | | | | |`,
    );
  }

  for (const report of reports) {
    const { width, height, length } = report.dimensions;
    lines.push(
      "",
      `## ${report.file.split("/").pop()}`,
      "",
      `- **File:** \`${report.file}\` (${megabytes(report.bytes)}, served at \`${report.url}\`)`,
      `- **Made with:** ${report.generator}`,
      `- **Extensions:** ${report.extensionsUsed.join(", ") || "none"}`,
      `- **Geometry:** ${number(report.triangles)} triangles, ${number(report.vertices)} vertices, ${report.meshCount} mesh parts, ${report.animations} animations`,
      `- **Textures:** ${report.images.length === 0 ? "none (every surface is a plain colour)" : report.images.map((image) => `${image.name} (${image.type}${image.size ? `, ${image.size[0]}×${image.size[1]}` : ""}${image.bytes ? `, ${(image.bytes / 1024).toFixed(0)} KB` : ""})`).join("; ")}`,
      `- **Size:** ${metres(length)} long (Z), ${metres(width)} wide (X), ${metres(height)} high (Y)`,
      `- **Position:** lowest point at y = ${report.lowestPoint.toFixed(3)} m, centre at x = ${report.centre[0].toFixed(3)}, z = ${report.centre[2].toFixed(3)}`,
      "",
      "| Check | Result |",
      "| --- | --- |",
      `| Real-world scale (metres) | ${yesNo(report.checks.realWorldScale)} |`,
      `| Length runs along the Z axis | ${yesNo(report.checks.lengthAlongZ)} |`,
      `| Tyres sit on the ground (y = 0) | ${yesNo(report.checks.tyresOnGround)} |`,
      `| Centred left-to-right and front-to-back | ${yesNo(report.checks.centred)} |`,
      "",
      "Which way the front points (+Z or −Z) cannot be read from the numbers. It is checked by eye in the browser test.",
      "",
      "**Parts found, by material name**",
      "",
      "| Part | Materials |",
      "| --- | --- |",
      ...PART_RULES.map(
        ([part]) =>
          `| ${part} | ${report.parts[part]?.map((name) => `\`${name}\``).join(", ") ?? "none"} |`,
      ),
      "",
      "**Materials**",
      "",
      "| Material | Part | Colour | Metallic | Roughness | Transparency | Glow | Textures | Can take a pattern (UVs) | Extras | Triangles |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      ...report.materials.map(
        (material) =>
          `| \`${material.name}\` | ${material.part} | ${material.colour} | ${material.metallic.toFixed(2)} | ${material.roughness.toFixed(2)} | ${material.alphaMode === "OPAQUE" ? "opaque" : `${material.alphaMode.toLowerCase()} (${material.opacity.toFixed(2)})`} | ${material.emissive ?? "no"} | ${material.textures.join(", ") || "none"} | ${yesNo(material.hasUvs)} | ${material.extensions.map((name) => name.replace("KHR_materials_", "")).join(", ") || "none"} | ${number(material.triangles)} |`,
      ),
      "",
      "**Mesh parts**",
      "",
      "| Mesh | Material | Triangles | Size (W × H × L, m) |",
      "| --- | --- | --- | --- |",
      ...report.meshes.map(
        (mesh) =>
          `| \`${mesh.name}\` | ${mesh.materials.map((name) => `\`${name}\``).join(", ")} | ${number(mesh.triangles)} | ${mesh.size ? `${mesh.size[0].toFixed(2)} × ${mesh.size[1].toFixed(2)} × ${mesh.size[2].toFixed(2)}` : "unknown"} |`,
      ),
    );
  }
  return lines.join("\n") + "\n";
}

/* ---------- Run ---------- */

const reports = [];
const failures = [];
for (const file of findModels(MODELS_DIR)) {
  try {
    reports.push(inspect(file));
  } catch (error) {
    failures.push({ file: relative(ROOT, file), error: error.message });
  }
}

if (reports.length === 0 && failures.length === 0) {
  console.log(
    `No .glb or .gltf files found under ${relative(ROOT, MODELS_DIR)}.`,
  );
  process.exit(0);
}

writeFileSync(
  join(OUT_DIR, "model-inspection.md"),
  markdown(reports, failures),
);
writeFileSync(
  join(OUT_DIR, "model-inspection.json"),
  JSON.stringify({ models: reports, failures }, null, 2) + "\n",
);

for (const report of reports) {
  const { width, height, length } = report.dimensions;
  console.log(`\n${report.file}`);
  console.log(
    `  ${megabytes(report.bytes)} | ${number(report.triangles)} triangles | ${report.meshCount} parts | ${report.materialCount} materials | ${report.images.length} textures | Draco: ${yesNo(report.dracoCompressed)}`,
  );
  console.log(
    `  ${length.toFixed(3)} m long, ${width.toFixed(3)} m wide, ${height.toFixed(3)} m high | lowest point y = ${report.lowestPoint.toFixed(3)}`,
  );
  console.log(
    `  checks: ${Object.entries(report.checks)
      .map(([name, ok]) => `${name} ${ok ? "ok" : "FAIL"}`)
      .join(", ")}`,
  );
  console.log(`  materials: ${report.materials.map((m) => m.name).join(", ")}`);
}
for (const failure of failures) {
  console.log(`\n${failure.file}\n  COULD NOT BE READ: ${failure.error}`);
}
console.log(
  `\nWrote docs/3d-assets/model-inspection.md and model-inspection.json (${reports.length} models, ${failures.length} failures).`,
);
