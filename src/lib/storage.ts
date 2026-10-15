import "server-only";

import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { randomToken } from "./auth/password";

/**
 * Private server-side storage for Meridian Cargo documents.
 * Access to documents is controlled by the application's authorised routes.
 * Never expose the service-role key to browser code.
 */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const ALLOWED: Record<string, { mime: string; magic?: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  webp: { mime: "image/webp" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    magic: [0x50, 0x4b],
  },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    magic: [0x50, 0x4b],
  },
  csv: { mime: "text/csv" },
  txt: { mime: "text/plain" },
};

export const ALLOWED_EXTENSIONS = Object.keys(ALLOWED);

export type StoredFile = {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucketName = process.env.SUPABASE_STORAGE_BUCKET;

if (!supabaseUrl || !serviceRoleKey || !bucketName) {
  throw new Error(
    "Supabase Storage is not configured. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET."
  );
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

function validateStorageKey(key: string): string {
  if (
    !key ||
    key.startsWith("/") ||
    key.includes("\\") ||
    key.includes("\0") ||
    key.split("/").some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error("Invalid storage key.");
  }

  // Keys are relative object paths, such as 2026-09/document.pdf.
  return key;
}

function makeStorageKey(extension: string): string {
  const month = new Date().toISOString().slice(0, 7);
  return `${month}/${randomToken(18)}.${extension}`;
}

async function uploadBuffer(
  key: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  const { error } = await supabase.storage.from(bucketName!).upload(
    validateStorageKey(key),
    buffer,
    {
      contentType,
      upsert: false,
    }
  );

  if (error) {
    throw new Error(`Document upload failed: ${error.message}`);
  }
}

export async function saveUpload(file: File): Promise<StoredFile> {
  if (!file || file.size === 0) {
    throw new Error("Please choose a file to upload.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File exceeds the 10 MB limit.");
  }

  const safeName = path
    .basename(file.name)
    .replace(/[^\w.\- ]/g, "_")
    .slice(0, 200);

  const ext = safeName.split(".").pop()?.toLowerCase() ?? "";
  const spec = ALLOWED[ext];

  if (!spec) {
    throw new Error(
      `File type not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  if (spec.magic && !spec.magic.every((byte, index) => buffer[index] === byte)) {
    throw new Error("File content does not match its extension.");
  }

  const storageKey = makeStorageKey(ext);

  await uploadBuffer(storageKey, buffer, spec.mime);

  return {
    storageKey,
    fileName: safeName,
    mimeType: spec.mime,
    sizeBytes: buffer.length,
  };
}

export async function saveBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<StoredFile> {
  const originalExtension = path.extname(fileName).slice(1).toLowerCase();
  const extension = /^[a-z0-9]{1,12}$/.test(originalExtension)
    ? originalExtension
    : "bin";

  const storageKey = makeStorageKey(extension);

  await uploadBuffer(storageKey, buffer, mimeType);

  return {
    storageKey,
    fileName,
    mimeType,
    sizeBytes: buffer.length,
  };
}

export async function readUpload(key: string): Promise<Buffer> {
  const { data, error } = await supabase.storage
    .from(bucketName!)
    .download(validateStorageKey(key));

  if (error || !data) {
    throw new Error(
      `Document download failed: ${error?.message ?? "No file returned"}`
    );
  }

  return Buffer.from(await data.arrayBuffer());
}

export async function deleteUpload(key: string): Promise<void> {
  const { error } = await supabase.storage
    .from(bucketName!)
    .remove([validateStorageKey(key)]);

  if (error) {
    throw new Error(`Document deletion failed: ${error.message}`);
  }
}
