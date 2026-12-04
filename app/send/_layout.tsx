import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Redirect, Stack } from "expo-router";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth-context";
import { fetchLiveKyc, isApprovedStatus, isCachedApproved, withKycStatus } from "@/lib/kyc-status";

export default function SendLayout() {
  const { c } = useTheme();
  const { isAuthenticated, user, session, setUser } = useAuth();
  const cached = isCachedApproved(user);
  const [live, setLive] = useState<boolean | null>(cached ? true : null);

  // Same as the website: if the saved status isn't approved, check the live one before deciding.
  useEffect(() => {
    if (!isAuthenticated || cached) return;
    let cancelled = false;
    fetchLiveKyc(session?.token).then((r) => {
      if (cancelled) return;
      setLive(!!r?.approved);
      if (r?.approved && user) setUser(withKycStatus(user, isApprovedStatus(r.kycStatus) ? r.kycStatus : "active"));
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, cached, session?.token, user, setUser]);

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!cached && live === null) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg }}>
        <ActivityIndicator color={c.purple} />
      </View>
    );
  }
  // Not approved yet: the verification screen shows what's left or that it's under review.
  if (!cached && !live) return <Redirect href="/verify" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />;
}
