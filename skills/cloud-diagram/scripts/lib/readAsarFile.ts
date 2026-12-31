const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export const readAsarFile = (archive: Buffer, path: string): string => {
  const headerSize = archive.readUInt32LE(4);
  const jsonLength = archive.readUInt32LE(12);
  let entry: unknown = JSON.parse(
    archive.toString("utf8", 16, 16 + jsonLength),
  );
  for (const name of path.split("/")) {
    entry =
      isRecord(entry) && isRecord(entry["files"])
        ? entry["files"][name]
        : undefined;
  }
  if (!isRecord(entry) || typeof entry["size"] !== "number") {
    throw new Error(`draw.io の中に ${path} が無い`);
  }
  const start = 8 + headerSize + Number(entry["offset"]);
  return archive.toString("utf8", start, start + entry["size"]);
};
