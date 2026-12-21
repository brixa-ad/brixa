import { squareAvatar } from "./avatar";

/** What to do with a person's photo on saving: a new one, take it away (null), or leave it as it is (undefined). */
export type PhotoChange = FormData | null | undefined;

/** A photo from the phone or the computer, square and small. On a tall photo the face is above the middle. */
export const contactPhoto = (file: File) => squareAvatar(file, 0.2);

/** The photo, ready to be sent with a server action. */
export function photoForm(photo: Blob): FormData {
  const form = new FormData();
  form.set("photo", photo, "photo.jpg");
  return form;
}
