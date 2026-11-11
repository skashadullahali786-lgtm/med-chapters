import { z } from "zod";

/** One highlight, optionally with the reader's own note. Offsets are within the chapter text. */
export const noteItemSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  text: z.string().max(600).default(""),
  note: z.string().max(2000).optional(),
  at: z.string().max(40).optional(),
});
export type NoteItem = z.infer<typeof noteItemSchema>;
export const chapterNotesSchema = z.object({
  slug: z.string().min(1).max(120),
  title: z.string().max(300),
  version: z.number().int().min(0),
  items: z.array(noteItemSchema).max(100),
});
export type ChapterNotes = z.infer<typeof chapterNotesSchema>;
/** Everything kept under the reader's "~notes" record, keyed by chapter slug. */
export type NotesRecord = Record<string, Omit<ChapterNotes, "slug"> & { updatedAt: string }>;
