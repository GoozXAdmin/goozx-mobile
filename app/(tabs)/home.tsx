import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/lib/auth-context";
import { api, type Transaction, type FxQuote } from "@/lib/api-client";

export default function HomeScreen() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [rate, setRate] = useState<FxQuote | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [txResult, rateResult] = await Promise.allSettled([
        api.transactions.list({ limit: 5 }),
        api.rates.getQuote("USD", "ETB"),
      ]);
      if (txResult.status === "fulfilled") setTransactions(txResult.value.items || []);
      if (rateResult.status === "fulfilled") setRate(rateResult.value);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const displayName = user?.firstName || user?.name || user?.email?.split("@")[0] || "User";

  const statusColor = (s: string) => {
    if (s === "completed") return "#16A34A";
    if (s === "failed") return "#DC2626";
    return "#F59E0B";
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#fff" }}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C3AED" />}
    >
      {/* Header */}
      <View style={{ backgroundColor: "#7C3AED", paddingTop: 60, paddingBottom: 32, paddingHorizontal: 24, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <View>
            <Text style={{ fontSize: 14, color: "#DDD6FE" }}>Welcome back</Text>
            <Text style={{ fontSize: 22, fontWeight: "800", color: "#fff" }}>{displayName}</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/(tabs)/profile")}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center" }}
          >
            <Ionicons name="person" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Rate Card */}
        {rate && (
          <View style={{ backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 16, padding: 16 }}>
            <Text style={{ fontSize: 12, color: "#DDD6FE", fontWeight: "600" }}>USD → ETB Rate</Text>
            <Text style={{ fontSize: 28, fontWeight: "800", color: "#fff", marginTop: 4 }}>
              1 USD = {rate.rate?.toFixed(2) || "—"} ETB
            </Text>
            {rate.provider && (
              <Text style={{ fontSize: 11, color: "#C4B5FD", marginTop: 4 }}>via {rate.provider}</Text>
            )}
          </View>
        )}
      </View>

      {/* Quick Actions */}
      <View style={{ paddingHorizontal: 24, marginTop: 24 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 12 }}>Quick Actions</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          {[
            { icon: "paper-plane" as const, label: "Send Money", color: "#7C3AED", bg: "#F5F3FF", route: "/(tabs)/send" },
            { icon: "trending-up" as const, label: "View Rates", color: "#2563EB", bg: "#EFF6FF", route: "/(tabs)/rates" },
            { icon: "receipt" as const, label: "Activity", color: "#059669", bg: "#ECFDF5", route: "/(tabs)/transactions" },
          ].map((action) => (
            <TouchableOpacity
              key={action.label}
              onPress={() => router.push(action.route as any)}
              style={{ flex: 1, backgroundColor: action.bg, borderRadius: 16, padding: 16, alignItems: "center" }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: action.color + "18", justifyContent: "center", alignItems: "center", marginBottom: 8 }}>
                <Ionicons name={action.icon} size={22} color={action.color} />
              </View>
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#374151" }}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Recent Transactions */}
      <View style={{ paddingHorizontal: 24, marginTop: 28, marginBottom: 32 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827" }}>Recent Activity</Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/transactions")}>
            <Text style={{ fontSize: 13, color: "#7C3AED", fontWeight: "600" }}>See All</Text>
          </TouchableOpacity>
        </View>

        {transactions.length === 0 ? (
          <View style={{ backgroundColor: "#fff", borderRadius: 16, padding: 32, alignItems: "center" }}>
            <Ionicons name="receipt-outline" size={40} color="#D1D5DB" />
            <Text style={{ fontSize: 14, color: "#9CA3AF", marginTop: 12 }}>No transactions yet</Text>
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/send")}
              style={{ marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: "#7C3AED", borderRadius: 10 }}
            >
              <Text style={{ color: "#fff", fontWeight: "600", fontSize: 13 }}>Send Money</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ backgroundColor: "#fff", borderRadius: 16, overflow: "hidden" }}>
            {transactions.slice(0, 5).map((tx, i) => (
              <TouchableOpacity
                key={tx.id}
                onPress={() => router.push({ pathname: "/(tabs)/transactions", params: { txId: tx.id } })}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 16,
                  borderBottomWidth: i < transactions.length - 1 ? 1 : 0,
                  borderBottomColor: "#F3F4F6",
                }}
              >
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#F5F3FF", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                  <Ionicons name="arrow-up-circle" size={20} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>
                    {tx.receiver?.fullName || tx.referenceNumber || "Transfer"}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 2 }}>
                    {new Date(tx.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}>
                    ${tx.amount?.toFixed(2)}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: "600", color: statusColor(tx.status), marginTop: 2 }}>
                    {tx.status?.toUpperCase()}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
