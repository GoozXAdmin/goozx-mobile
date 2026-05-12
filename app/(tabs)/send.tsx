import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { api, type FxQuote } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

type Step = "amount" | "recipient" | "review" | "success";

export default function SendScreen() {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>("amount");
  const [amount, setAmount] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [bankCode, setBankCode] = useState("CBE");
  const [accountNumber, setAccountNumber] = useState("");
  const [rate, setRate] = useState<FxQuote | null>(null);
  const [loading, setLoading] = useState(false);
  const [txRef, setTxRef] = useState("");

  const fee = Number(amount) > 0 ? Math.max(2.99, Number(amount) * 0.015) : 0;
  const converted = rate ? Number(amount) * rate.rate : 0;

  const fetchRate = async () => {
    try {
      const r = await api.rates.getQuote("USD", "ETB", Number(amount));
      setRate(r);
    } catch {}
  };

  const handleAmountNext = async () => {
    const val = Number(amount);
    if (!val || val < 1) {
      Alert.alert("Invalid Amount", "Please enter an amount of at least $1.");
      return;
    }
    setLoading(true);
    await fetchRate();
    setLoading(false);
    setStep("recipient");
  };

  const handleRecipientNext = () => {
    if (!recipientName.trim()) {
      Alert.alert("Missing Info", "Please enter the recipient's name.");
      return;
    }
    if (!accountNumber.trim()) {
      Alert.alert("Missing Info", "Please enter the account number.");
      return;
    }
    setStep("review");
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const tx = await api.transactions.create({
        amount: Number(amount),
        currency: "USD",
        paymentMethod: "visa",
        sender: {
          fullName: user?.firstName
            ? `${user.firstName} ${user.lastName || ""}`
            : user?.name || "User",
          email: user?.email,
        },
        receiver: {
          fullName: recipientName,
          phone: recipientPhone,
          accountNumber,
        },
        receiverBank: {
          bankCode,
          accountNumber,
          country: "ET",
          targetCurrency: "ETB",
        },
        exchangeRate: rate?.rate,
      });
      setTxRef(tx.referenceNumber || tx.id || "");
      setStep("success");
    } catch (err: any) {
      Alert.alert("Transfer Failed", err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStep("amount");
    setAmount("");
    setRecipientName("");
    setRecipientPhone("");
    setAccountNumber("");
    setRate(null);
    setTxRef("");
  };

  const banks = [
    { code: "CBE", name: "Commercial Bank of Ethiopia" },
    { code: "ABY", name: "Abyssinia Bank" },
    { code: "DSH", name: "Dashen Bank" },
    { code: "AWB", name: "Awash Bank" },
    { code: "OIB", name: "Oromia International Bank" },
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: "#F9FAFB" }}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={{ paddingTop: 60, paddingHorizontal: 24, paddingBottom: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>Send Money</Text>
          <Text style={{ fontSize: 14, color: "#6B7280", marginTop: 4 }}>
            {step === "amount" ? "How much would you like to send?" : step === "recipient" ? "Who are you sending to?" : step === "review" ? "Review your transfer" : "Transfer initiated!"}
          </Text>
        </View>

        {/* Progress */}
        <View style={{ flexDirection: "row", paddingHorizontal: 24, gap: 8, marginBottom: 24 }}>
          {["amount", "recipient", "review", "success"].map((s, i) => (
            <View
              key={s}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor:
                  ["amount", "recipient", "review", "success"].indexOf(step) >= i
                    ? "#7C3AED"
                    : "#E5E7EB",
              }}
            />
          ))}
        </View>

        <View style={{ paddingHorizontal: 24 }}>
          {/* ── Step 1: Amount ────────────────────────────────────────── */}
          {step === "amount" && (
            <View style={{ gap: 20 }}>
              <View style={{ backgroundColor: "#fff", borderRadius: 20, padding: 24, alignItems: "center" }}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: "#6B7280", marginBottom: 8 }}>You send</Text>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={{ fontSize: 40, fontWeight: "800", color: "#111827" }}>$</Text>
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="0.00"
                    placeholderTextColor="#D1D5DB"
                    keyboardType="decimal-pad"
                    style={{ fontSize: 40, fontWeight: "800", color: "#111827", minWidth: 80, textAlign: "center" }}
                  />
                </View>
                <Text style={{ fontSize: 13, color: "#9CA3AF", marginTop: 8 }}>USD → ETB</Text>
              </View>

              {Number(amount) > 0 && (
                <View style={{ backgroundColor: "#F5F3FF", borderRadius: 14, padding: 16 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
                    <Text style={{ fontSize: 13, color: "#6B7280" }}>Transfer fee</Text>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: "#111827" }}>${fee.toFixed(2)}</Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 13, color: "#6B7280" }}>Total</Text>
                    <Text style={{ fontSize: 15, fontWeight: "700", color: "#7C3AED" }}>${(Number(amount) + fee).toFixed(2)}</Text>
                  </View>
                </View>
              )}

              <TouchableOpacity
                onPress={handleAmountNext}
                disabled={loading || !amount}
                activeOpacity={0.8}
                style={{ height: 52, borderRadius: 14, backgroundColor: !amount ? "#DDD6FE" : "#7C3AED", justifyContent: "center", alignItems: "center" }}
              >
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Continue</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* ── Step 2: Recipient ─────────────────────────────────────── */}
          {step === "recipient" && (
            <View style={{ gap: 16 }}>
              <View style={{ backgroundColor: "#fff", borderRadius: 20, padding: 20, gap: 16 }}>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Recipient Name *</Text>
                  <TextInput value={recipientName} onChangeText={setRecipientName} placeholder="Full name" placeholderTextColor="#9CA3AF" style={{ height: 48, borderWidth: 1.5, borderColor: recipientName ? "#7C3AED" : "#E5E7EB", borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: "#111827", backgroundColor: "#F9FAFB" }} />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Phone (optional)</Text>
                  <TextInput value={recipientPhone} onChangeText={setRecipientPhone} placeholder="+251..." placeholderTextColor="#9CA3AF" keyboardType="phone-pad" style={{ height: 48, borderWidth: 1.5, borderColor: recipientPhone ? "#7C3AED" : "#E5E7EB", borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: "#111827", backgroundColor: "#F9FAFB" }} />
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Bank</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -4 }}>
                    <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 4 }}>
                      {banks.map((b) => (
                        <TouchableOpacity
                          key={b.code}
                          onPress={() => setBankCode(b.code)}
                          style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: bankCode === b.code ? "#7C3AED" : "#E5E7EB", backgroundColor: bankCode === b.code ? "#F5F3FF" : "#fff" }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: "600", color: bankCode === b.code ? "#7C3AED" : "#6B7280" }}>{b.code}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                </View>
                <View>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#374151", marginBottom: 6 }}>Account Number *</Text>
                  <TextInput value={accountNumber} onChangeText={setAccountNumber} placeholder="1000xxxxxxxxxx" placeholderTextColor="#9CA3AF" keyboardType="number-pad" style={{ height: 48, borderWidth: 1.5, borderColor: accountNumber ? "#7C3AED" : "#E5E7EB", borderRadius: 12, paddingHorizontal: 14, fontSize: 15, color: "#111827", backgroundColor: "#F9FAFB" }} />
                </View>
              </View>

              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={() => setStep("amount")} style={{ flex: 1, height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: "#E5E7EB", justifyContent: "center", alignItems: "center" }}>
                  <Text style={{ fontSize: 15, fontWeight: "600", color: "#6B7280" }}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleRecipientNext} activeOpacity={0.8} style={{ flex: 2, height: 52, borderRadius: 14, backgroundColor: "#7C3AED", justifyContent: "center", alignItems: "center" }}>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Review</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Step 3: Review ────────────────────────────────────────── */}
          {step === "review" && (
            <View style={{ gap: 20 }}>
              <View style={{ backgroundColor: "#fff", borderRadius: 20, padding: 20, gap: 14 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#111827", marginBottom: 4 }}>Transfer Summary</Text>
                {[
                  ["Amount", `$${Number(amount).toFixed(2)}`],
                  ["Fee", `$${fee.toFixed(2)}`],
                  ["Total", `$${(Number(amount) + fee).toFixed(2)}`],
                  ["Exchange Rate", rate ? `1 USD = ${rate.rate.toFixed(2)} ETB` : "—"],
                  ["Recipient Gets", `${converted.toFixed(2)} ETB`],
                  ["Recipient", recipientName],
                  ["Bank", banks.find((b) => b.code === bankCode)?.name || bankCode],
                  ["Account", accountNumber],
                ].map(([label, value]) => (
                  <View key={label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 13, color: "#6B7280" }}>{label}</Text>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: label === "Total" || label === "Recipient Gets" ? "#7C3AED" : "#111827" }}>{value}</Text>
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={() => setStep("recipient")} style={{ flex: 1, height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: "#E5E7EB", justifyContent: "center", alignItems: "center" }}>
                  <Text style={{ fontSize: 15, fontWeight: "600", color: "#6B7280" }}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleConfirm} disabled={loading} activeOpacity={0.8} style={{ flex: 2, height: 52, borderRadius: 14, backgroundColor: loading ? "#DDD6FE" : "#7C3AED", justifyContent: "center", alignItems: "center" }}>
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Confirm & Send</Text>}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Step 4: Success ───────────────────────────────────────── */}
          {step === "success" && (
            <View style={{ alignItems: "center", paddingTop: 40, gap: 16 }}>
              <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: "#ECFDF5", justifyContent: "center", alignItems: "center" }}>
                <Ionicons name="checkmark-circle" size={48} color="#16A34A" />
              </View>
              <Text style={{ fontSize: 24, fontWeight: "800", color: "#111827" }}>Transfer Initiated!</Text>
              <Text style={{ fontSize: 14, color: "#6B7280", textAlign: "center" }}>
                Your transfer of ${Number(amount).toFixed(2)} to {recipientName} has been submitted.
              </Text>
              {txRef ? (
                <View style={{ backgroundColor: "#F5F3FF", borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10, marginTop: 8 }}>
                  <Text style={{ fontSize: 12, color: "#6B7280" }}>Reference</Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: "#7C3AED" }}>{txRef}</Text>
                </View>
              ) : null}
              <TouchableOpacity onPress={resetForm} activeOpacity={0.8} style={{ height: 52, borderRadius: 14, backgroundColor: "#7C3AED", justifyContent: "center", alignItems: "center", width: "100%", marginTop: 20 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "#fff" }}>Send Another</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
