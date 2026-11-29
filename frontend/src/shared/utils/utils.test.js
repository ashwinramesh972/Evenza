import { describe, expect, it } from "vitest";

import { hasRole, homePathFor } from "./roles";
import { validateEmail, validateNewPassword } from "./validation";

describe("homePathFor", () => {
  it("sends each role to its own dashboard, admin first", () => {
    expect(homePathFor({ roles: ["joiner"] })).toBe("/home");
    expect(homePathFor({ roles: ["creator"] })).toBe("/host");
    expect(homePathFor({ roles: ["creator", "admin"] })).toBe("/admin");
  });

  it("hasRole handles missing users", () => {
    expect(hasRole(null, "admin")).toBe(false);
    expect(hasRole({ roles: ["joiner"] }, "creator", "joiner")).toBe(true);
  });
});

describe("validation", () => {
  it("checks emails", () => {
    expect(validateEmail("")).toBeTruthy();
    expect(validateEmail("nope")).toBeTruthy();
    expect(validateEmail("a@b.co")).toBe("");
  });

  it("matches the backend password rules", () => {
    expect(validateNewPassword("short1")).toBeTruthy();
    expect(validateNewPassword("12345678")).toBeTruthy();
    expect(validateNewPassword("abcdefgh")).toBeTruthy();
    expect(validateNewPassword("pass1234")).toBe("");
  });
});
