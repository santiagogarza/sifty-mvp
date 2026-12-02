import { authErrorMessage, credentialsError, emailError, validatorField } from "@/lib/auth/client";
import { describe, expect, it } from "vitest";

const CHECK = "Check your email and password and try again.";

describe("authErrorMessage", () => {
  it("hides Better Auth validator output behind plain copy", () => {
    expect(
      authErrorMessage({
        code: "VALIDATION_ERROR",
        message:
          "[body.email] Invalid email address; [body.password] Too small: expected string to have >=1 characters",
      }),
    ).toBe(CHECK);
    expect(authErrorMessage({ code: "SOMETHING_NEW", message: "[body.name] Required" })).toBe(
      CHECK,
    );
  });

  it("only mentions the password when the validator flagged it", () => {
    const BAD_EMAIL = "That email doesn't look right.";
    expect(
      authErrorMessage({ code: "VALIDATION_ERROR", message: "[body.email] Invalid email address" }),
    ).toBe(BAD_EMAIL);
    expect(authErrorMessage({ message: "[body.email] Invalid email address" })).toBe(BAD_EMAIL);
    expect(
      authErrorMessage({
        code: "VALIDATION_ERROR",
        message: "[body.email] Invalid email address; [body.password] Too small",
      }),
    ).toBe(CHECK);
    expect(
      authErrorMessage({ code: "VALIDATION_ERROR", message: "[body.password] Too small" }),
    ).toBe(CHECK);
    expect(authErrorMessage({ code: "VALIDATION_ERROR" })).toBe(CHECK);
  });

  it("states the password length limits as next steps", () => {
    expect(authErrorMessage({ code: "PASSWORD_TOO_SHORT" })).toBe("Use at least 8 characters.");
    expect(authErrorMessage({ code: "PASSWORD_TOO_LONG" })).toBe("Use 200 characters or fewer.");
  });

  it("maps a server-rejected email to the same copy as the client check", () => {
    expect(authErrorMessage({ code: "INVALID_EMAIL", message: "Invalid email" })).toBe(
      "That email doesn't look right.",
    );
  });

  it("keeps the existing codes and readable server messages", () => {
    expect(authErrorMessage({ code: "INVALID_EMAIL_OR_PASSWORD" })).toBe(
      "Email or password is incorrect.",
    );
    expect(authErrorMessage({ message: "Too many attempts. Try again in a minute." })).toBe(
      "Too many attempts. Try again in a minute.",
    );
    expect(authErrorMessage(null)).toBe("Something went wrong. Try again.");
  });
});

describe("validatorField", () => {
  it("is the email only when every flagged field is the email", () => {
    expect(validatorField("[body.email] Invalid email address")).toBe("email");
    expect(validatorField("[body.email] Invalid email address; [body.password] Too small")).toBe(
      "both",
    );
    expect(validatorField("[body.password] Too small")).toBe("both");
    expect(validatorField(undefined)).toBe("both");
  });
});

describe("emailError", () => {
  it("asks for an email, then a plausible one", () => {
    expect(emailError("")).toEqual({ message: "Enter your email.", field: "email" });
    expect(emailError("maya@")).toBeNull();
    expect(emailError("maya")).toEqual({
      message: "That email doesn't look right.",
      field: "email",
    });
  });
});

describe("credentialsError", () => {
  it("asks for an email first, then a plausible one", () => {
    expect(credentialsError("sign-up", "", "")).toEqual({
      message: "Enter your email.",
      field: "email",
    });
    expect(credentialsError("sign-in", "   ", "pw")).toEqual({
      message: "Enter your email.",
      field: "email",
    });
    expect(credentialsError("sign-in", "nope", "pw")).toEqual({
      message: "That email doesn't look right.",
      field: "email",
    });
  });

  it("needs 8 characters on sign-up and any password on sign-in", () => {
    expect(credentialsError("sign-up", "a@b.co", "short")).toEqual({
      message: "Use at least 8 characters.",
      field: "password",
    });
    expect(credentialsError("sign-up", "a@b.co", "12345678")).toBeNull();
    expect(credentialsError("sign-in", "a@b.co", "")).toEqual({
      message: "Enter your password.",
      field: "password",
    });
    expect(credentialsError("sign-in", "a@b.co", "x")).toBeNull();
  });
});
