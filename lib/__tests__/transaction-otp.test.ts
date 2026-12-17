import { confirmTransactionOtp, resendTransactionOtp } from "../send-flow";

const mockConfirm = jest.fn();
const mockResendOTP = jest.fn();
jest.mock("../web/api-client", () => ({
  apiClient: {
    sendMoney: {
      confirm: (...args: unknown[]) => mockConfirm(...args),
      resendOTP: (...args: unknown[]) => mockResendOTP(...args),
    },
  },
}));

describe("confirmTransactionOtp", () => {
  beforeEach(() => jest.clearAllMocks());

  it("rejects non-6-digit codes before calling the API", async () => {
    await expect(confirmTransactionOtp("tx1", "12345")).rejects.toThrow("6-digit");
    expect(mockConfirm).not.toHaveBeenCalled();
  });

  it("passes token + transaction id + otp through to confirm", async () => {
    mockConfirm.mockResolvedValue({ success: true, data: { verified: true, nextStep: "payment_gateway" } });
    const res = await confirmTransactionOtp("tx1", "123456", "tok");
    expect(mockConfirm).toHaveBeenCalledWith("tok", "tx1", "123456");
    expect(res.nextStep).toBe("payment_gateway");
  });

  it("throws the server message on failure", async () => {
    mockConfirm.mockResolvedValue({ success: false, error: { message: "Invalid OTP" } });
    await expect(confirmTransactionOtp("tx1", "123456")).rejects.toThrow("Invalid OTP");
    mockConfirm.mockResolvedValue({ success: false });
    await expect(confirmTransactionOtp("tx1", "123456")).rejects.toThrow("Invalid or expired code");
  });
});

describe("resendTransactionOtp", () => {
  beforeEach(() => jest.clearAllMocks());

  it("forwards the chosen channel to resendOTP", async () => {
    mockResendOTP.mockResolvedValue({ success: true, data: { message: "sent" } });
    await resendTransactionOtp("tx1", "email", "tok");
    expect(mockResendOTP).toHaveBeenCalledWith("tx1", "tok", "email");
  });

  it("throws when resend fails", async () => {
    mockResendOTP.mockResolvedValue({ success: false, error: { message: "Rate limited" } });
    await expect(resendTransactionOtp("tx1", "sms")).rejects.toThrow("Rate limited");
  });
});
