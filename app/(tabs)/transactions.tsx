import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, type Transaction } from "@/lib/api-client";

export default function TransactionsScreen() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Transaction | null>(null);

  const fetchTx = useCallback(async () => {
    try {
      const result = await api.transactions.list({ limit: 50 });
      setTransactions(result.items || []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchTx(); }, [fetchTx]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchTx();
    setRefreshing(false);
  };

  const statusColor = (s: string) => {
    if (s === "completed") return { bg: "#ECFDF5", fg: "#16A34A" };
    if (s === "failed") return { bg: "#FEF2F2", fg: "#DC2626" };
    return { bg: "#FFFBEB", fg: "#D97706" };
  };

  if (selected) {
    const sc = statusColor(selected.status);
    return (
      <View style={{ flex: 1, backgroundColor: "#F9FAFB", paddingTop: 60, paddingHorizontal: 24 }}>
        <TouchableOpacity onPress={() => setSelected(null)} style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 16, color: "#7C3AED", fontWeight: "600" }}>← Back</Text>
        </TouchableOpacity>

        <View style={{ backgroundColor: "#fff", borderRadius: 20, padding: 24 }}>
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <Ionicons
              name={selected.status === "completed" ? "checkmark-circle" : selected.status === "failed" ? "close-circle" : "time"}
              size={48}
              color={sc.fg}
            />
            <Text style={{ fontSize: 28, fontWeight: "800", color: "#111827", marginTop: 12 }}>
              ${selected.amount?.toFixed(2)}
            </Text>
            <View style={{ backgroundColor: sc.bg, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, marginTop: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: sc.fg }}>{selected.status?.toUpperCase()}</Text>
            </View>
          </View>

          {[
            ["Reference", selected.referenceNumber || selected.id],
            ["Recipient", selected.receiver?.fullName || "—"],
            ["Bank", selected.receiverBank?.bankName || selected.receiverBank?.bankCode || "—"],
            ["Account", selected.receiverBank?.accountNumber || "—"],
            ["Currency", selected.currency || "USD"],
            ["Fee", selected.fee ? `$${selected.fee.toFixed(2)}` : "—"],
            ["Rate", selected.exchangeRate ? `${selected.exchangeRate.toFixed(2)}` : "—"],
            ["Date", new Date(selected.createdAt).toLocaleString()],
            ["Note", selected.note || "—"],
          ].map(([label, value]) => (
            <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" }}>
              <Text style={{ fontSize: 13, color: "#6B7280" }}>{label}</Text>
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#111827", maxWidth: "55%", textAlign: "right" }}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#F9FAFB" }}>
      <View style={{ paddingTop: 60, paddingHorizontal: 24, paddingBottom: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>Activity</Text>
        <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 4 }}>Your transaction history</Text>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#7C3AED" />
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C3AED" />}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", paddingTop: 60 }}>
              <Ionicons name="receipt-outline" size={48} color="#D1D5DB" />
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#9CA3AF", marginTop: 16 }}>No transactions yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const sc = statusColor(item.status);
            return (
              <TouchableOpacity
                onPress={() => setSelected(item)}
                style={{ backgroundColor: "#fff", borderRadius: 14, padding: 16, marginBottom: 10, flexDirection: "row", alignItems: "center" }}
              >
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: "#F5F3FF", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                  <Ionicons name="arrow-up-circle" size={22} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>
                    {item.receiver?.fullName || item.referenceNumber || "Transfer"}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 2 }}>
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#111827" }}>${item.amount?.toFixed(2)}</Text>
                  <View style={{ backgroundColor: sc.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginTop: 4 }}>
                    <Text style={{ fontSize: 10, fontWeight: "700", color: sc.fg }}>{item.status?.toUpperCase()}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}
