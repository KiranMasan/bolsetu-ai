
import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters")
    .max(120, "Name is too long"),

  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(320, "Email address is too long")
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(12, "Password must contain at least 12 characters")
    .max(128, "Password is too long")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 1024,
      "Password is too long",
    ),
});

export type RegisterInput = z.infer<typeof registerSchema>;
