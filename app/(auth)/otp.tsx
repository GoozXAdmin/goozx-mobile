import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api-client";

const OTP_LENGTH = 6;

export default function OtpScreen() {
  const { email, sessionToken } = useLocalSearchParams<{
    email: string;
    sessionToken: string;
    otpType: string;
  }>();

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const inputs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleChange = (value: string, index: number) => {
    // Handle paste
    if (value.length > 1) {
      const digits = value.replace(/\D/g, "").slice(0, OTP_LENGTH).split("");
      const next = [...otp];
      digits.forEach((d, i) => {
        if (index + i < OTP_LENGTH) next[index + i] = d;
      });
      setOtp(next);
      const focusIdx = Math.min(index + digits.length, OTP_LENGTH - 1);
      inputs.current[focusIdx]?.focus();
      if (next.every((d) => d !== "")) handleVerify(next.join(""));
      return;
    }

    const next = [...otp];
    next[index] = value;
    setOtp(next);

    if (value && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
    if (next.every((d) => d !== "")) handleVerify(next.join(""));
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      const next = [...otp];
      next[index - 1] = "";
      setOtp(next);
      inputs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (code?: string) => {
    const otpCode = code || otp.join("");
    if (otpCode.length !== OTP_LENGTH) {
      Alert.alert("Incomplete", "Please enter the full 6-digit code.");
      return;
    }

    setLoading(true);
    try {
      const result = await api.auth.verifyOtp(otpCode);
      router.push({
        pathname: "/(auth)/password",
        params: {
          email: email || "",
          tempToken: result.tempToken,
          userName: result.user?.firstName || result.user?.name || "",
        },
      });
    } catch (err: any) {
      Alert.alert("Verification Failed", err.message || "Invalid OTP code");
      setOtp(Array(OTP_LENGTH).fill(""));
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    try {
      await api.auth.userLookup(email || "");
      setCountdown(60);
      Alert.alert("Sent", "A new OTP has been sent to your email.");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to resend OTP");
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: "#fff" }}
    >
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
        {/* Back button */}
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ position: "absolute", top: 60, left: 24 }}
        >
          <Text style={{ fontSize: 16, color: "#7C3AED", fontWeight: "600" }}>← Back</Text>
        </TouchableOpacity>

        <View style={{ alignItems: "center", marginBottom: 40 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: "#F3F0FF",
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <Text style={{ fontSize: 28 }}>📧</Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>
            Check your email
          </Text>
          <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 6, textAlign: "center" }}>
            We sent a verification code to{"\n"}
            <Text style={{ fontWeight: "600", color: "#111827" }}>{email}</Text>
          </Text>
        </View>

        {/* OTP Inputs */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 10, marginBottom: 32 }}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => { inputs.current[i] = ref; }}
              value={digit}
              onChangeText={(v) => handleChange(v, i)}
              onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={i === 0 ? OTP_LENGTH : 1}
              selectTextOnFocus
              style={{
                width: 48,
                height: 56,
                borderWidth: 2,
                borderColor: digit ? "#7C3AED" : "#E5E7EB",
                borderRadius: 12,
                textAlign: "center",
                fontSize: 22,
                fontWeight: "700",
                color: "#111827",
                backgroundColor: digit ? "#F5F3FF" : "#F9FAFB",
              }}
            />
          ))}
        </View>

        {/* Verify Button */}
        <TouchableOpacity
          onPress={() => handleVerify()}
          disabled={loading || otp.some((d) => !d)}
          activeOpacity={0.8}
          style={{
            height: 52,
            borderRadius: 14,
            backgroundColor: loading || otp.some((d) => !d) ? "#DDD6FE" : "#7C3AED",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Verify Code</Text>
          )}
        </TouchableOpacity>

        {/* Resend */}
        <TouchableOpacity onPress={handleResend} disabled={countdown > 0} style={{ alignItems: "center" }}>
          <Text style={{ fontSize: 14, color: countdown > 0 ? "#9CA3AF" : "#7C3AED", fontWeight: "600" }}>
            {countdown > 0 ? `Resend code in ${countdown}s` : "Resend code"}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
