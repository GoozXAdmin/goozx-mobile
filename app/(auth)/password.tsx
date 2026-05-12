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
import { router, useLocalSearchParams } from "expo-router";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export default function PasswordScreen() {
  const { email, tempToken, userName } = useLocalSearchParams<{
    email: string;
    tempToken: string;
    userName: string;
  }>();
  const { setUser } = useAuth();

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!password.trim()) {
      Alert.alert("Required", "Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const result = await api.auth.login(password, tempToken || "");

      if (result.user) {
        setUser(result.user);
      }

      router.replace("/(tabs)/home");
    } catch (err: any) {
      Alert.alert("Login Failed", err.message || "Invalid password");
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
            <Text style={{ fontSize: 28 }}>🔐</Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>
            {userName ? `Welcome back, ${userName}` : "Enter your password"}
          </Text>
          <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 6, textAlign: "center" }}>
            Enter your password to complete login
          </Text>
        </View>

        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>
            Password
          </Text>
          <View style={{ position: "relative" }}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor="#9CA3AF"
              secureTextEntry={!showPassword}
              autoComplete="password"
              style={{
                height: 52,
                borderWidth: 1.5,
                borderColor: password ? "#7C3AED" : "#E5E7EB",
                borderRadius: 14,
                paddingHorizontal: 16,
                paddingRight: 56,
                fontSize: 16,
                color: "#111827",
                backgroundColor: "#F9FAFB",
              }}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={{
                position: "absolute",
                right: 16,
                top: 0,
                bottom: 0,
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 13, color: "#7C3AED", fontWeight: "600" }}>
                {showPassword ? "Hide" : "Show"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleLogin}
          disabled={loading || !password.trim()}
          activeOpacity={0.8}
          style={{
            height: 52,
            borderRadius: 14,
            backgroundColor: loading || !password.trim() ? "#DDD6FE" : "#7C3AED",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Log In</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            Alert.alert("Forgot Password", "Password reset flow coming soon.");
          }}
          style={{ alignItems: "center" }}
        >
          <Text style={{ fontSize: 14, color: "#7C3AED", fontWeight: "600" }}>
            Forgot password?
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
