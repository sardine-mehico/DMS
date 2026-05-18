import { Readable } from "stream";
import { google, drive_v3 } from "googleapis";

let _drive: drive_v3.Drive | null = null;

export function getDrive(): drive_v3.Drive {
  if (_drive) return _drive;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set");
  const credentials = JSON.parse(raw);
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  _drive = google.drive({ version: "v3", auth });
  return _drive;
}

export async function listInboxFiles(inboxId: string) {
  const drive = getDrive();
  const { data } = await drive.files.list({
    q: `'${inboxId}' in parents and trashed = false`,
    fields: "files(id,name,mimeType,size,createdTime)",
    pageSize: 100,
  });
  return data.files ?? [];
}

export async function downloadFile(fileId: string): Promise<Buffer> {
  const drive = getDrive();
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "arraybuffer" },
  );
  return Buffer.from(res.data as ArrayBuffer);
}

export async function renameAndMoveFile(
  fileId: string,
  newName: string,
  inboxId: string,
  processedId: string,
) {
  const drive = getDrive();
  await drive.files.update({
    fileId,
    requestBody: { name: newName },
    addParents: processedId,
    removeParents: inboxId,
    fields: "id, name, parents",
  });
}

export function driveLinkFor(fileId: string): string {
  return `https://drive.google.com/file/d/${fileId}/view`;
}

export async function uploadFile(
  buffer: Buffer,
  name: string,
  mimeType: string,
  parentFolderId: string,
) {
  const drive = getDrive();
  const { data } = await drive.files.create({
    requestBody: { name, parents: [parentFolderId], mimeType },
    media: { mimeType, body: Readable.from(buffer) },
    fields: "id, name",
  });
  return data;
}
