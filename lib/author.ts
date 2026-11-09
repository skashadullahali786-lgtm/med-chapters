/** The doctors who write and medically review Med Chapters, as shown publicly (About page). */
export type Author = { name: string; credentials?: string; role?: string };

export const authors: Author[] = [
  { name: "Dr Sk Ashadulla Ali", credentials: "MBBS", role: "Junior Resident, Paediatrics" },
  { name: "Dr Marufa Laskar", credentials: "MBBS" },
];

/** "Dr Name, MBBS" (credentials only when known). */
export const nameLine = (person: Author) =>
  person.credentials ? `${person.name}, ${person.credentials}` : person.name;

/** Kept for existing imports: the first author. */
export const author = authors[0];
export const authorLine = nameLine(author);

/** "A and B" / "A, B and C" for running text. */
export const authorNames = (list = authors) =>
  list.length < 2
    ? list.map(nameLine).join("")
    : list.slice(0, -1).map(nameLine).join(", ") + " and " + nameLine(list[list.length - 1]);
