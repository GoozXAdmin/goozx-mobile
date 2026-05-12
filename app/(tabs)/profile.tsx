import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth-context";

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  const displayName = user?.firstName
    ? `${user.firstName} ${user.lastName || ""}`.trim()
    : user?.name || "User";

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const menuItems = [
    { icon: "person-outline" as const, label: "Personal Info", desc: "Name, email, phone" },
    { icon: "shield-checkmark-outline" as const, label: "Security", desc: "Password, MFA settings" },
    { icon: "card-outline" as const, label: "Payment Methods", desc: "Manage cards & accounts" },
    { icon: "notifications-outline" as const, label: "Notifications", desc: "Push & email preferences" },
    { icon: "help-circle-outline" as const, label: "Help & Support", desc: "FAQ, contact us" },
    { icon: "document-text-outline" as const, label: "Legal", desc: "Terms, privacy policy" },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#F9FAFB" }}>
      {/* Profile Header */}
      <View style={{ paddingTop: 60, paddingHorizontal: 24, paddingBottom: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: "#7C3AED",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 24, fontWeight: "800", color: "#fff" }}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: "800", color: "#111827" }}>{displayName}</Text>
            <Text style={{ fontSize: 13, color: "#6B7280", marginTop: 2 }}>{user?.email || ""}</Text>
            {user?.customerReferenceNo && (
              <Text style={{ fontSize: 11, color: "#9CA3AF", marginTop: 2 }}>
                Ref: {user.customerReferenceNo}
              </Text>
            )}
          </View>
        </View>

        {/* KYC / MFA status */}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: user?.emailVerified ? "#ECFDF5" : "#FEF3C7",
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
            }}
          >
            <Ionicons
              name={user?.emailVerified ? "checkmark-circle" : "alert-circle"}
              size={14}
              color={user?.emailVerified ? "#16A34A" : "#D97706"}
            />
            <Text
              style={{
                fontSize: 11,
                fontWeight: "600",
                color: user?.emailVerified ? "#16A34A" : "#D97706",
              }}
            >
              {user?.emailVerified ? "Verified" : "Unverified"}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: user?.mfaEnabled ? "#EFF6FF" : "#F3F4F6",
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
            }}
          >
            <Ionicons
              name={user?.mfaEnabled ? "lock-closed" : "lock-open"}
              size={14}
              color={user?.mfaEnabled ? "#2563EB" : "#9CA3AF"}
            />
            <Text
              style={{
                fontSize: 11,
                fontWeight: "600",
                color: user?.mfaEnabled ? "#2563EB" : "#9CA3AF",
              }}
            >
              {user?.mfaEnabled ? `MFA (${user.mfaMethod})` : "MFA Off"}
            </Text>
          </View>
        </View>
      </View>

      {/* Menu Items */}
      <View style={{ paddingHorizontal: 24, gap: 8, marginBottom: 16 }}>
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.label}
            activeOpacity={0.7}
            style={{
              backgroundColor: "#fff",
              borderRadius: 14,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: "#F5F3FF",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}
            >
              <Ionicons name={item.icon} size={20} color="#7C3AED" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>{item.label}</Text>
              <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 1 }}>{item.desc}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#D1D5DB" />
          </TouchableOpacity>
        ))}
      </View>

      {/* Logout */}
      <View style={{ paddingHorizontal: 24, marginBottom: 40 }}>
        <TouchableOpacity
          onPress={handleLogout}
          style={{
            backgroundColor: "#fff",
            borderRadius: 14,
            padding: 16,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            borderWidth: 1,
            borderColor: "#FEE2E2",
          }}
        >
          <Ionicons name="log-out-outline" size={20} color="#DC2626" />
          <Text style={{ fontSize: 15, fontWeight: "600", color: "#DC2626" }}>Log Out</Text>
        </TouchableOpacity>

        <Text style={{ textAlign: "center", fontSize: 11, color: "#D1D5DB", marginTop: 16 }}>
          GoozX Mobile v1.0.0
        </Text>
      </View>
    </ScrollView>
  );
}
