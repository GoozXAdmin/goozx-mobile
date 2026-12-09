import { isPersonName } from "../validation";

describe("isPersonName", () => {
  it("accepts plain English names", () => {
    expect(isPersonName("Abebe Kebede")).toBe(true);
    expect(isPersonName("Mary-Jane O'Neil")).toBe(true);
    expect(isPersonName("J. Smith")).toBe(true);
  });

  it("accepts accented Latin names", () => {
    expect(isPersonName("José García")).toBe(true);
    expect(isPersonName("Søren Åström")).toBe(true);
  });

  it("accepts Amharic names", () => {
    expect(isPersonName("አበበ ከበደ")).toBe(true);
  });

  it("rejects digits and symbols", () => {
    expect(isPersonName("John3 Doe")).toBe(false);
    expect(isPersonName("user@example.com")).toBe(false);
    expect(isPersonName("123456")).toBe(false);
  });

  it("requires at least two letters", () => {
    expect(isPersonName("J")).toBe(false);
    expect(isPersonName("J.")).toBe(false);
    expect(isPersonName("Jo")).toBe(true);
  });

  it("rejects empty and whitespace-only input", () => {
    expect(isPersonName("")).toBe(false);
    expect(isPersonName("   ")).toBe(false);
  });
});
