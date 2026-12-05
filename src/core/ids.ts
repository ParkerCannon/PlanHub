import { customAlphabet } from "nanoid";

const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
const generate = customAlphabet(alphabet, 10);

/** Generates ids that are safe to use as Konva node ids (alphanumeric only). */
export function newId(prefix: string): string {
  return `${prefix}_${generate()}`;
}
