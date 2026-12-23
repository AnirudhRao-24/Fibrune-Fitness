import { z } from "zod";

const emailAddress = z.email({ pattern: z.regexes.html5Email }).max(254);
export const minNewPasswordLength = 12;
export const maxPasswordLength = 256;

export function checkedEmail(value: string) {
  const address = emailAddress.safeParse(value.trim().toLowerCase());
  if (!address.success) throw Error("Enter a valid email address.");
  return address.data;
}

export function checkPassword(password: string, signup: boolean) {
  if (password.length < (signup ? minNewPasswordLength : 1) ||
      password.length > maxPasswordLength)
    throw Error(signup
      ? "Choose a password of 12 to 256 characters."
      : "Enter a password of up to 256 characters.");
}
