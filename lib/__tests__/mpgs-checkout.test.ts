import { createMpgsCheckoutSession, mpgsCheckoutLaunchUrl, mpgsResultFromUrl, mpgsTransferId } from "../send-flow";

const mockCreateMpgs = jest.fn();
jest.mock("../web/api-client", () => ({
  apiClient: {
    sendMoney: {
      createMpgsCheckoutSession: (...args: unknown[]) => mockCreateMpgs(...args),
    },
  },
}));

jest.mock("../platform/setup", () => ({
  API_ORIGIN: "https://api.test",
}));

describe("mpgsResultFromUrl", () => {
  it("detects the backend success/failed result redirects", () => {
    expect(mpgsResultFromUrl("https://airxwave.com/transfer/success?transferId=abc")).toBe("success");
    expect(mpgsResultFromUrl("https://airxwave.com/transfer/failed?reason=declined")).toBe("failed");
    expect(mpgsResultFromUrl("https://mtf.gateway.mastercard.com/checkout/pay?session.id=x")).toBeNull();
    expect(mpgsResultFromUrl("")).toBeNull();
  });
});

describe("mpgs session helpers", () => {
  beforeEach(() => {
    sessionStorage.clear();
    jest.clearAllMocks();
  });

  it("returns nulls when no transfer id is stored", () => {
    expect(mpgsTransferId()).toBeNull();
    expect(mpgsCheckoutLaunchUrl()).toBeNull();
  });

  it("builds the launch URL from the stored transfer uuid", () => {
    sessionStorage.setItem("remittance_transfer_id", "uuid-123");
    expect(mpgsCheckoutLaunchUrl()).toBe("https://api.test/api/v1/transfers/uuid-123/checkout-launch");
  });

  it("creates a session against the stored transfer id", async () => {
    sessionStorage.setItem("remittance_transfer_id", "uuid-123");
    mockCreateMpgs.mockResolvedValue({ success: true, data: { sessionId: "S1" } });
    const sid = await createMpgsCheckoutSession("tok", "a@b.com");
    expect(sid).toBe("S1");
    expect(mockCreateMpgs).toHaveBeenCalledWith("uuid-123", "tok", "a@b.com");
  });

  it("throws when the backend rejects session creation", async () => {
    sessionStorage.setItem("remittance_transfer_id", "uuid-123");
    mockCreateMpgs.mockResolvedValue({ success: false, error: { message: "nope" } });
    await expect(createMpgsCheckoutSession("tok")).rejects.toThrow("nope");
  });

  it("throws when the transfer record is missing", async () => {
    await expect(createMpgsCheckoutSession("tok")).rejects.toThrow("Transfer record missing");
    expect(mockCreateMpgs).not.toHaveBeenCalled();
  });
});
