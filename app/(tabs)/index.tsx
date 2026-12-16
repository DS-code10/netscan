import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { executeAgentNmap, type AgentScanResult } from "@/lib/agent-client";
import { trpc } from "@/lib/trpc";

const COLORS = {
  bg: "#101418",
  panel: "#171D21",
  panelRaised: "#1D2529",
  border: "#2A3632",
  text: "#F2F6F4",
  muted: "#8C9A94",
  green: "#35D07F",
  greenDim: "#173E2C",
  amber: "#F0A341",
  amberDim: "#422C16",
  red: "#F06B6B",
};

type Profile = "discovery" | "ports" | "services";

const PROFILES: { id: Profile; label: string; detail: string; icon: string }[] = [
  { id: "discovery", label: "Découverte", detail: "Hôtes actifs", icon: "radar" },
  { id: "ports", label: "Ports TCP", detail: "Top 100", icon: "lan-connect" },
  { id: "services", label: "Services", detail: "Top 20 · léger", icon: "server-network" },
];

export default function HomeScreen() {
  const [target, setTarget] = useState("192.168.1.1");
  const [profile, setProfile] = useState<Profile>("discovery");
  const [result, setResult] = useState<AgentScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const recordScan = trpc.scans.record.useMutation();

  const selectedProfile = useMemo(
    () => PROFILES.find((item) => item.id === profile) ?? PROFILES[0],
    [profile],
  );
  const totalPorts = result?.hosts.reduce((sum, host) => sum + host.ports.length, 0) ?? 0;

  const startScan = async () => {
    if (!target.trim() || isPending) return;
    setIsPending(true);
    setScanError(null);
    setResult(null);
    try {
      const scanResult = await executeAgentNmap(target.trim(), profile);
      setResult(scanResult);
      recordScan.mutate({
        tool: "nmap",
        profile: scanResult.profile,
        target: scanResult.target,
        status: scanResult.status,
        durationMs: scanResult.durationMs,
        hostsFound: scanResult.hosts.length,
        portsFound: scanResult.hosts.reduce((sum, host) => sum + host.ports.length, 0),
        message: scanResult.message,
      });
    } catch (error) {
      setScanError(error instanceof Error ? error.message : "Impossible de joindre l’agent.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]} safeAreaClassName="bg-background">
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <MaterialCommunityIcons name="radar" size={18} color={COLORS.green} />
            </View>
            <View>
              <Text style={styles.eyebrow}>NETSCAN</Text>
              <Text style={styles.version}>NETWORK DIAGNOSTICS / 0.1</Text>
            </View>
          </View>
          <View style={styles.readyBadge}>
            <View style={styles.greenDot} />
            <Text style={styles.readyText}>PRÊT</Text>
          </View>
        </View>

        <View style={styles.heroBlock}>
          <Text style={styles.heroTitle}>Réseau,{"\n"}sous contrôle.</Text>
          <Text style={styles.heroSubtitle}>
            Une lecture nette de ce qui répond sur une cible autorisée.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>01 / CIBLE</Text>
          <Text style={styles.sectionMeta}>IP · CIDR · HÔTE</Text>
        </View>
        <View style={styles.targetCard}>
          <View style={styles.inputLead}>
            <MaterialCommunityIcons name="target" size={20} color={COLORS.green} />
          </View>
          <TextInput
            value={target}
            onChangeText={setTarget}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="192.168.1.0/24"
            placeholderTextColor="#607069"
            style={styles.targetInput}
            accessibilityLabel="Cible du scan"
          />
          <View style={styles.lanTag}>
            <Text style={styles.lanText}>LAN</Text>
          </View>
        </View>
        {scanError ? <Text style={styles.inlineError}>{scanError}</Text> : null}

        <View style={[styles.sectionHeader, styles.profileHeader]}>
          <Text style={styles.sectionLabel}>02 / PROFIL</Text>
          <Text style={styles.sectionMeta}>SCAN PRUDENT</Text>
        </View>
        <View style={styles.profileRail}>
          {PROFILES.map((item) => {
            const isActive = item.id === profile;
            return (
              <Pressable
                key={item.id}
                onPress={() => setProfile(item.id)}
                style={({ pressed }) => [
                  styles.profileCard,
                  isActive && styles.profileCardActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                <View style={[styles.profileIcon, isActive && styles.profileIconActive]}>
                  <MaterialCommunityIcons
                    name={item.icon as "radar"}
                    size={17}
                    color={isActive ? COLORS.green : COLORS.muted}
                  />
                </View>
                <View style={styles.profileCopy}>
                  <Text style={[styles.profileLabel, isActive && styles.profileLabelActive]}>
                    {item.label}
                  </Text>
                  <Text style={styles.profileDetail}>{item.detail}</Text>
                </View>
                {isActive ? <View style={styles.selectedLine} /> : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.noticeCard}>
          <MaterialCommunityIcons name="shield-check-outline" size={19} color={COLORS.amber} />
          <View style={styles.noticeCopy}>
            <Text style={styles.noticeTitle}>AUTORISATION REQUISE</Text>
            <Text style={styles.noticeBody}>
              Scanne uniquement un réseau ou un appareil que tu possèdes ou pour lequel tu as une autorisation explicite.
            </Text>
          </View>
        </View>

        <Pressable
          onPress={startScan}
          disabled={isPending || !target.trim()}
          style={({ pressed }) => [
            styles.scanButton,
            (isPending || !target.trim()) && styles.scanButtonDisabled,
            pressed && !isPending && styles.scanButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Lancer le profil ${selectedProfile.label}`}
        >
          {isPending ? (
            <ActivityIndicator color={COLORS.bg} size="small" />
          ) : (
            <MaterialCommunityIcons name="play" size={20} color={COLORS.bg} />
          )}
          <Text style={styles.scanButtonText}>{isPending ? "ANALYSE EN COURS" : "LANCER LE SCAN"}</Text>
          {!isPending ? <Text style={styles.scanButtonArrow}>↗</Text> : null}
        </Pressable>

        {isPending ? (
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <View style={styles.progressTitleRow}>
                <View style={styles.pulseDot} />
                <Text style={styles.progressTitle}>NMAP / {selectedProfile.label.toUpperCase()}</Text>
              </View>
              <Text style={styles.progressValue}>EN COURS</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={styles.progressFill} />
            </View>
            <Text style={styles.progressMessage}>Connexion au moteur de diagnostic…</Text>
          </View>
        ) : null}

        {result ? (
          <View style={styles.resultsBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>03 / SORTIE</Text>
              <Text style={styles.sectionMeta}>{result.durationMs} MS</Text>
            </View>
            <View
              style={[
                styles.resultBanner,
                result.status === "completed" ? styles.resultBannerSuccess : styles.resultBannerWarning,
              ]}
            >
              <MaterialCommunityIcons
                name={result.status === "completed" ? "check-circle-outline" : "alert-circle-outline"}
                size={20}
                color={result.status === "completed" ? COLORS.green : COLORS.amber}
              />
              <View style={styles.resultBannerCopy}>
                <Text style={styles.resultBannerTitle}>
                  {result.status === "completed" ? "Analyse terminée" : "Moteur indisponible"}
                </Text>
                <Text style={styles.resultBannerText}>{result.message}</Text>
              </View>
            </View>

            {result.status === "completed" ? (
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{result.hosts.length}</Text>
                  <Text style={styles.statLabel}>HÔTES</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{totalPorts}</Text>
                  <Text style={styles.statLabel}>PORTS</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{result.target}</Text>
                  <Text style={styles.statLabel}>CIBLE</Text>
                </View>
              </View>
            ) : (
              <View style={styles.engineHint}>
                <Text style={styles.engineHintCode}>ENGINE_STATUS: UNAVAILABLE</Text>
                <Text style={styles.engineHintText}>
                  Installe Nmap sur le service distant ou connecte un moteur local Android pour obtenir des résultats réels.
                </Text>
              </View>
            )}

            {result.hosts.map((host) => (
              <View key={host.address} style={styles.hostCard}>
                <View style={styles.hostHeader}>
                  <View>
                    <Text style={styles.hostAddress}>{host.address}</Text>
                    {host.hostname ? <Text style={styles.hostName}>{host.hostname}</Text> : null}
                  </View>
                  <Text style={styles.hostStatus}>{host.status.toUpperCase()}</Text>
                </View>
                {host.ports.length > 0 ? (
                  host.ports.map((port) => (
                    <View key={`${port.protocol}-${port.port}`} style={styles.portRow}>
                      <Text style={styles.portNumber}>{port.port}/{port.protocol}</Text>
                      <Text style={styles.portState}>{port.state}</Text>
                      <Text style={styles.portService}>{port.service ?? "—"}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.noPorts}>Aucun port détaillé dans ce profil.</Text>
                )}
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.footerNote}>NMAP ENGINE / ARGUMENTS CONTRÔLÉS / AUCUNE DONNÉE INVENTÉE</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 36,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 36,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenDim,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: { color: COLORS.text, fontSize: 13, fontWeight: "800", letterSpacing: 2.2 },
  version: { color: COLORS.muted, fontSize: 8, letterSpacing: 1.2, marginTop: 3 },
  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.panel,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  greenDot: { width: 6, height: 6, borderRadius: 6, backgroundColor: COLORS.green },
  readyText: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 1.3 },
  heroBlock: { marginBottom: 32 },
  heroTitle: { color: COLORS.text, fontSize: 38, lineHeight: 42, fontWeight: "800", letterSpacing: -1.2 },
  heroSubtitle: { color: COLORS.muted, fontSize: 14, lineHeight: 21, marginTop: 14, maxWidth: 310 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  profileHeader: { marginTop: 26 },
  sectionLabel: { color: COLORS.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  sectionMeta: { color: COLORS.muted, fontSize: 9, letterSpacing: 1.1 },
  targetCard: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 14,
  },
  inputLead: { width: 32, alignItems: "flex-start" },
  targetInput: { flex: 1, color: COLORS.text, fontSize: 17, fontWeight: "700", letterSpacing: 0.2, paddingVertical: 16 },
  lanTag: { borderRadius: 5, backgroundColor: COLORS.greenDim, paddingHorizontal: 8, paddingVertical: 5 },
  lanText: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  inlineError: { color: COLORS.red, fontSize: 12, lineHeight: 18, marginTop: 8 },
  profileRail: { gap: 8 },
  profileCard: {
    minHeight: 67,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.panel,
    borderColor: COLORS.border,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
  },
  profileCardActive: { backgroundColor: COLORS.panelRaised, borderColor: COLORS.green },
  profileIcon: { width: 34, height: 34, borderRadius: 8, backgroundColor: "#20282B", alignItems: "center", justifyContent: "center" },
  profileIconActive: { backgroundColor: COLORS.greenDim },
  profileCopy: { marginLeft: 11 },
  profileLabel: { color: COLORS.muted, fontSize: 13, fontWeight: "800" },
  profileLabelActive: { color: COLORS.text },
  profileDetail: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  selectedLine: { width: 3, height: 27, borderRadius: 3, backgroundColor: COLORS.green, marginLeft: "auto" },
  pressed: { opacity: 0.72 },
  noticeCard: { flexDirection: "row", gap: 11, backgroundColor: COLORS.amberDim, borderWidth: 1, borderColor: "#68481F", borderRadius: 11, padding: 13, marginTop: 18 },
  noticeCopy: { flex: 1 },
  noticeTitle: { color: COLORS.amber, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  noticeBody: { color: "#D7B889", fontSize: 11, lineHeight: 17, marginTop: 5 },
  scanButton: { minHeight: 58, borderRadius: 12, marginTop: 16, paddingHorizontal: 17, flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: COLORS.green },
  scanButtonDisabled: { opacity: 0.45 },
  scanButtonPressed: { transform: [{ scale: 0.985 }] },
  scanButtonText: { color: COLORS.bg, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  scanButtonArrow: { color: COLORS.bg, fontSize: 20, marginLeft: "auto", fontWeight: "800" },
  progressCard: { backgroundColor: COLORS.panel, borderColor: COLORS.border, borderWidth: 1, borderRadius: 12, padding: 15, marginTop: 12 },
  progressHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  progressTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  pulseDot: { width: 7, height: 7, borderRadius: 7, backgroundColor: COLORS.green },
  progressTitle: { color: COLORS.text, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  progressValue: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  progressTrack: { height: 5, borderRadius: 5, backgroundColor: "#26312D", marginTop: 15, overflow: "hidden" },
  progressFill: { width: "62%", height: "100%", borderRadius: 5, backgroundColor: COLORS.green },
  progressMessage: { color: COLORS.muted, fontSize: 11, marginTop: 10 },
  resultsBlock: { marginTop: 26 },
  resultBanner: { flexDirection: "row", gap: 11, borderRadius: 11, borderWidth: 1, padding: 14 },
  resultBannerSuccess: { backgroundColor: COLORS.greenDim, borderColor: "#236A45" },
  resultBannerWarning: { backgroundColor: COLORS.amberDim, borderColor: "#68481F" },
  resultBannerCopy: { flex: 1 },
  resultBannerTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  resultBannerText: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  statsRow: { flexDirection: "row", gap: 8, marginTop: 9 },
  statCard: { flex: 1, backgroundColor: COLORS.panel, borderColor: COLORS.border, borderWidth: 1, borderRadius: 10, padding: 12 },
  statValue: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  statLabel: { color: COLORS.muted, fontSize: 9, letterSpacing: 1.1, marginTop: 5 },
  engineHint: { marginTop: 9, padding: 14, borderLeftWidth: 3, borderLeftColor: COLORS.amber, backgroundColor: COLORS.panel },
  engineHintCode: { color: COLORS.amber, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  engineHintText: { color: COLORS.muted, fontSize: 12, lineHeight: 18, marginTop: 7 },
  hostCard: { backgroundColor: COLORS.panel, borderColor: COLORS.border, borderWidth: 1, borderRadius: 11, marginTop: 9, padding: 14 },
  hostHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 11, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  hostAddress: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  hostName: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  hostStatus: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  portRow: { flexDirection: "row", alignItems: "center", paddingTop: 10 },
  portNumber: { color: COLORS.text, width: 82, fontSize: 12, fontWeight: "700" },
  portState: { color: COLORS.green, width: 62, fontSize: 11 },
  portService: { color: COLORS.muted, flex: 1, fontSize: 11 },
  noPorts: { color: COLORS.muted, fontSize: 11, marginTop: 11 },
  footerNote: { color: "#53605B", fontSize: 8, letterSpacing: 1.1, textAlign: "center", marginTop: 31 },
});
