import { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, type BankRate, type FxQuote } from "@/lib/api-client";

export default function RatesScreen() {
  const [quote, setQuote] = useState<FxQuote | null>(null);
  const [bankRates, setBankRates] = useState<BankRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRates = useCallback(async () => {
    try {
      const [q, banks] = await Promise.allSettled([
        api.rates.getQuote("USD", "ETB"),
        api.rates.getCurrent(),
      ]);
      if (q.status === "fulfilled") setQuote(q.value);
      if (banks.status === "fulfilled") setBankRates(Array.isArray(banks.value) ? banks.value : []);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchRates(); }, [fetchRates]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRates();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F9FAFB" }}>
        <ActivityIndicator size="large" color="#7C3AED" />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C3AED" />}
    >
      <View style={{ paddingTop: 60, paddingHorizontal: 24, paddingBottom: 32 }}>
        <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>Exchange Rates</Text>
        <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 4 }}>Live USD → ETB rates</Text>
      </View>

      {/* Main Rate Card */}
      {quote && (
        <View style={{ marginHorizontal: 24, backgroundColor: "#7C3AED", borderRadius: 20, padding: 24, marginBottom: 24 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center" }}>
              <Text style={{ fontSize: 18 }}>🇺🇸</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color="#DDD6FE" />
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.2)", justifyContent: "center", alignItems: "center" }}>
              <Text style={{ fontSize: 18 }}>🇪🇹</Text>
            </View>
          </View>
          <Text style={{ fontSize: 36, fontWeight: "800", color: "#fff" }}>
            {quote.rate?.toFixed(2) || "—"} <Text style={{ fontSize: 16, fontWeight: "600" }}>ETB</Text>
          </Text>
          <Text style={{ fontSize: 13, color: "#DDD6FE", marginTop: 4 }}>
            1 USD = {quote.rate?.toFixed(4)} ETB
          </Text>
          {quote.provider && (
            <Text style={{ fontSize: 11, color: "#C4B5FD", marginTop: 8 }}>Provider: {quote.provider}</Text>
          )}
        </View>
      )}

      {/* Bank Rates */}
      <View style={{ paddingHorizontal: 24, marginBottom: 32 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 12 }}>Bank Rates</Text>

        {bankRates.length === 0 ? (
          <View style={{ backgroundColor: "#fff", borderRadius: 16, padding: 32, alignItems: "center" }}>
            <Ionicons name="business-outline" size={40} color="#D1D5DB" />
            <Text style={{ fontSize: 14, color: "#9CA3AF", marginTop: 12 }}>No bank rates available</Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {bankRates.map((bank, i) => (
              <View key={bank.bankCode || i} style={{ backgroundColor: "#fff", borderRadius: 14, padding: 16, flexDirection: "row", alignItems: "center" }}>
                <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: "#F5F3FF", justifyContent: "center", alignItems: "center", marginRight: 12 }}>
                  <Ionicons name="business" size={20} color="#7C3AED" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: "600", color: "#111827" }}>{bank.bankName || bank.bankCode}</Text>
                  <Text style={{ fontSize: 11, color: "#9CA3AF", marginTop: 2 }}>
                    Updated: {bank.lastUpdated ? new Date(bank.lastUpdated).toLocaleDateString() : "—"}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#111827" }}>{bank.sellRate?.toFixed(2)}</Text>
                  <Text style={{ fontSize: 10, color: "#6B7280", marginTop: 2 }}>Buy: {bank.buyRate?.toFixed(2)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
