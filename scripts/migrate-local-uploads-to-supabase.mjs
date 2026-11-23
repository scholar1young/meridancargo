import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

dotenv.config({ path: ".env.local" });

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_STORAGE_BUCKET;
const root = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads")
);

if (!url || !serviceKey || !bucket) {
  throw new Error(
    "Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or SUPABASE_STORAGE_BUCKET."
  );
}

if (!/^https:\/\//i.test(url)) {
  throw new Error("SUPABASE_URL must be an HTTPS URL.");
}

const rootStat = await stat(root).catch(() => null);
if (!rootStat?.isDirectory()) {
  throw new Error(`Local upload directory not found: ${root}`);
}

const supabase = createClient(url, serviceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

const contentTypes = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".csv": "text/csv",
  ".txt": "text/plain",
};

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

async function findFiles(directory) {
  const found = [];

  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      found.push(...(await findFiles(fullPath)));
    } else if (entry.isFile()) {
      found.push(fullPath);
    }
  }

  return found;
}

const files = await findFiles(root);

if (files.length === 0) {
  throw new Error("No local files found. Nothing was uploaded.");
}

console.log(`Found ${files.length} local files. Starting migration.`);

let totalBytes = 0;

for (const fullPath of files) {
  const storageKey = path.relative(root, fullPath).split(path.sep).join("/");
  const localBytes = await readFile(fullPath);
  const contentType =
    contentTypes[path.extname(fullPath).toLowerCase()] ||
    "application/octet-stream";

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storageKey, localBytes, {
      contentType,
      upsert: true,
    });

  if (uploadError) {
    throw new Error(
      `Upload failed for ${storageKey}: ${uploadError.message}`
    );
  }

  const { data, error: downloadError } = await supabase.storage
    .from(bucket)
    .download(storageKey);

  if (downloadError || !data) {
    throw new Error(
      `Verification download failed for ${storageKey}: ${
        downloadError?.message || "No file returned"
      }`
    );
  }

  const remoteBytes = Buffer.from(await data.arrayBuffer());

  if (sha256(localBytes) !== sha256(remoteBytes)) {
    throw new Error(`Checksum mismatch for ${storageKey}.`);
  }

  totalBytes += localBytes.length;
  console.log(`VERIFIED ${storageKey} (${localBytes.length} bytes)`);
}

console.log(
  `SUCCESS: Verified ${files.length} files (${totalBytes} bytes).`
);
console.log("Local originals were not changed or deleted.");
