import { SpecError } from "./types.ts";

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const fail = (where: string, message: string): never => {
  throw new SpecError(`${where}: ${message}`);
};

export const readFields = (
  value: unknown,
  where: string,
  allowed: string[],
): Fields => {
  if (!isFields(value)) return fail(where, "オブジェクトで書く");
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0)
    fail(where, `知らない欄がある: ${unknown.join("、")}`);
  return value;
};

export const readText = (
  fields: Fields,
  key: string,
  where: string,
): string => {
  const value = fields[key];
  return typeof value === "string" && value.trim() !== ""
    ? value
    : fail(where, `${key} に文字を書く`);
};

export const readOptionalText = (
  fields: Fields,
  key: string,
  where: string,
): string | undefined =>
  fields[key] === undefined ? undefined : readText(fields, key, where);

export const readList = (
  fields: Fields,
  key: string,
  where: string,
): unknown[] => {
  const value = fields[key] ?? [];
  return Array.isArray(value) ? value : fail(where, `${key} は配列で書く`);
};

export const readTexts = (
  fields: Fields,
  key: string,
  where: string,
): string[] =>
  readList(fields, key, where).map((value) =>
    typeof value === "string" && value.trim() !== ""
      ? value
      : fail(where, `${key} は文字の配列で書く`),
  );

export const isPositiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1;

export const readAt = (fields: Fields, where: string): [number, number] => {
  const at = fields["at"];
  if (Array.isArray(at) && at.length === 2) {
    const [column, row]: unknown[] = at;
    if (isPositiveInteger(column) && isPositiveInteger(row))
      return [column, row];
  }
  return fail(where, "at は [列, 行] を 1 から始まる整数で書く");
};
