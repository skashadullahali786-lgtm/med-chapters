/** URL-friendly subject name: "Obstetrics & Gynaecology" → "obstetrics-gynaecology". */
export const subjectSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
