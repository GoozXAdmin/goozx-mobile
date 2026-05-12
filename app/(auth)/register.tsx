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
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { api } from "@/lib/api-client";

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password.trim()) {
      Alert.alert("Missing Fields", "Please fill in all required fields.");
      return;
    }
    if (password.length < 8) {
      Alert.alert("Weak Password", "Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      await api.auth.register({
        email: email.trim().toLowerCase(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password,
        phoneNumber: phone.trim() || undefined,
      });
      Alert.alert("Account Created", "Please log in with your new account.", [
        { text: "OK", onPress: () => router.replace("/(auth)/login") },
      ]);
    } catch (err: any) {
      Alert.alert("Registration Failed", err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (value: string) => ({
    height: 50,
    borderWidth: 1.5,
    borderColor: value ? "#7C3AED" : "#E5E7EB",
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 15,
    color: "#111827",
    backgroundColor: "#F9FAFB",
  });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: "#fff" }}
    >
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 80, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity onPress={() => router.back()} style={{ marginBottom: 24 }}>
          <Text style={{ fontSize: 16, color: "#7C3AED", fontWeight: "600" }}>← Back</Text>
        </TouchableOpacity>

        <Text style={{ fontSize: 28, fontWeight: "800", color: "#111827", marginBottom: 6 }}>
          Create Account
        </Text>
        <Text style={{ fontSize: 15, color: "#6B7280", marginBottom: 32 }}>
          Join GoozX and start sending money today
        </Text>

        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>First Name *</Text>
              <TextInput value={firstName} onChangeText={setFirstName} placeholder="John" placeholderTextColor="#9CA3AF" style={inputStyle(firstName)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Last Name *</Text>
              <TextInput value={lastName} onChangeText={setLastName} placeholder="Doe" placeholderTextColor="#9CA3AF" style={inputStyle(lastName)} />
            </View>
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Email *</Text>
            <TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#9CA3AF" keyboardType="email-address" autoCapitalize="none" style={inputStyle(email)} />
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Phone</Text>
            <TextInput value={phone} onChangeText={setPhone} placeholder="+1 (555) 000-0000" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" style={inputStyle(phone)} />
          </View>

          <View>
            <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Password *</Text>
            <TextInput value={password} onChangeText={setPassword} placeholder="Min 8 characters" placeholderTextColor="#9CA3AF" secureTextEntry style={inputStyle(password)} />
          </View>
        </View>

        <TouchableOpacity
          onPress={handleRegister}
          disabled={loading}
          activeOpacity={0.8}
          style={{
            height: 52,
            borderRadius: 14,
            backgroundColor: loading ? "#DDD6FE" : "#7C3AED",
            justifyContent: "center",
            alignItems: "center",
            marginTop: 28,
          }}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Create Account</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.replace("/(auth)/login")} style={{ alignItems: "center", marginTop: 20 }}>
          <Text style={{ fontSize: 14, color: "#6B7280" }}>
            Already have an account? <Text style={{ color: "#7C3AED", fontWeight: "600" }}>Log in</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
