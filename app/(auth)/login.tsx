import { useState } from "react";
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
import { router } from "expo-router";
import { api } from "@/lib/api-client";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@")) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    setLoading(true);
    try {
      const result = await api.auth.userLookup(trimmed);
      router.push({
        pathname: "/(auth)/otp",
        params: {
          email: trimmed,
          sessionToken: result.sessionToken,
          otpType: result.otpType,
        },
      });
    } catch (err: any) {
      Alert.alert("Error", err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: "#fff" }}
    >
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: "center" }}>
        {/* Logo / Brand */}
        <View style={{ alignItems: "center", marginBottom: 48 }}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              backgroundColor: "#7C3AED",
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <Text style={{ fontSize: 28, fontWeight: "800", color: "#fff" }}>G</Text>
          </View>
          <Text style={{ fontSize: 28, fontWeight: "800", color: "#111827" }}>
            Welcome to GoozX
          </Text>
          <Text style={{ fontSize: 15, color: "#6B7280", marginTop: 6, textAlign: "center" }}>
            Send money abroad quickly and securely
          </Text>
        </View>

        {/* Email Input */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>
            Email Address
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="#9CA3AF"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            style={{
              height: 52,
              borderWidth: 1.5,
              borderColor: email ? "#7C3AED" : "#E5E7EB",
              borderRadius: 14,
              paddingHorizontal: 16,
              fontSize: 16,
              color: "#111827",
              backgroundColor: "#F9FAFB",
            }}
          />
        </View>

        {/* Continue Button */}
        <TouchableOpacity
          onPress={handleContinue}
          disabled={loading || !email.trim()}
          activeOpacity={0.8}
          style={{
            height: 52,
            borderRadius: 14,
            backgroundColor: loading || !email.trim() ? "#DDD6FE" : "#7C3AED",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 24,
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>
              Continue
            </Text>
          )}
        </TouchableOpacity>

        {/* Register link */}
        <TouchableOpacity
          onPress={() => router.push("/(auth)/register")}
          style={{ alignItems: "center" }}
        >
          <Text style={{ fontSize: 14, color: "#6B7280" }}>
            Don't have an account?{" "}
            <Text style={{ color: "#7C3AED", fontWeight: "600" }}>Sign up</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
