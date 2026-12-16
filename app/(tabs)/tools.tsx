import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { TOOL_CATALOG, TOOL_CATEGORIES, type ToolCategory, type ToolMode } from "@/constants/tool-catalog";
import { AGENT_TOKEN_KEY, AGENT_URL_KEY } from "@/constants/agent";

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
  cyan: "#63C7D8",
  cyanDim: "#17353A",
};

const MODE_META: Record<ToolMode, { label: string; color: string; background: string }> = {
  LOCAL: { label: "LOCAL", color: COLORS.green, background: COLORS.greenDim },
  AGENT: { label: "AGENT", color: COLORS.cyan, background: COLORS.cyanDim },
  API: { label: "API", color: COLORS.amber, background: COLORS.amberDim },
  LICENCE: { label: "LICENCE", color: COLORS.amber, background: COLORS.amberDim },
};

export default function ToolsScreen() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"Tous" | ToolCategory>("Tous");
  const [agentUrl, setAgentUrl] = useState("http://192.168.1.10:8787");
  const [agentToken, setAgentToken] = useState("");
  const [agentState, setAgentState] = useState<"idle" | "checking" | "connected" | "error">("idle");
  const [agentMessage, setAgentMessage] = useState("Aucun agent vérifié");

  useEffect(() => {
    Promise.all([SecureStore.getItemAsync(AGENT_URL_KEY), SecureStore.getItemAsync(AGENT_TOKEN_KEY)])
      .then(([url, token]) => {
        if (url) setAgentUrl(url);
        if (token) setAgentToken(token);
      })
      .catch(() => undefined);
  }, []);

  const checkAgent = async () => {
    const baseUrl = agentUrl.trim().replace(/\/$/, "");
    if (!baseUrl) return;
    setAgentState("checking");
    setAgentMessage("Connexion à l’agent…");
    try {
      const response = await fetch(`${baseUrl}/v1/health`, {
        headers: agentToken.trim() ? { Authorization: `Bearer ${agentToken.trim()}` } : undefined,
      });
      const payload = (await response.json()) as { ok?: boolean; enabledTools?: string[] };
      if (!response.ok || !payload.ok) throw new Error("Agent inaccessible");
      if (agentToken.trim()) {
        await SecureStore.setItemAsync(AGENT_TOKEN_KEY, agentToken.trim());
      }
      await SecureStore.setItemAsync(AGENT_URL_KEY, baseUrl);
      setAgentState("connected");
      setAgentMessage(`Connecté · ${(payload.enabledTools ?? []).join(" / ") || "aucun moteur déclaré"}`);
    } catch {
      setAgentState("error");
      setAgentMessage("Connexion impossible. Vérifie l’URL, le réseau privé et le pare-feu.");
    }
  };

  const filteredTools = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return TOOL_CATALOG.filter((tool) => {
      const matchesCategory = category === "Tous" || tool.category === category;
      const matchesQuery = !normalizedQuery || `${tool.name} ${tool.description}`.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [category, query]);

  return (
    <ScreenContainer edges={["top", "left", "right"]} safeAreaClassName="bg-background">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>NETSCAN / TOOLBOX</Text>
            <Text style={styles.title}>Boîte à outils.</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countValue}>{TOOL_CATALOG.length}</Text>
            <Text style={styles.countLabel}>OUTILS</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          Tous les modules demandés, avec leur mode d’intégration réel. Les moteurs s’exécutent uniquement sur un appareil ou un agent que tu contrôles.
        </Text>

        <View style={styles.agentCard}>
          <View style={styles.agentHeader}>
            <View style={styles.agentTitleRow}>
              <View style={[styles.agentStatusDot, agentState === "connected" && styles.agentStatusDotConnected, agentState === "error" && styles.agentStatusDotError]} />
              <Text style={styles.agentTitle}>AGENT DISTANT</Text>
            </View>
            <Text style={styles.agentStateLabel}>{agentState === "connected" ? "ONLINE" : agentState === "checking" ? "TEST…" : "OFFLINE"}</Text>
          </View>
          <Text style={styles.agentDescription}>Linux ou desktop · profils allowlistés · token conservé dans le stockage sécurisé du téléphone.</Text>
          <View style={styles.agentInputRow}>
            <MaterialCommunityIcons name="link-variant" size={17} color={COLORS.muted} />
            <TextInput value={agentUrl} onChangeText={setAgentUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://agent-prive.example" placeholderTextColor="#607069" style={styles.agentInput} />
          </View>
          <View style={styles.agentInputRow}>
            <MaterialCommunityIcons name="key-outline" size={17} color={COLORS.muted} />
            <TextInput value={agentToken} onChangeText={setAgentToken} autoCapitalize="none" autoCorrect={false} secureTextEntry placeholder="Token agent" placeholderTextColor="#607069" style={styles.agentInput} />
          </View>
          <View style={styles.agentActionRow}>
            <Text style={[styles.agentMessage, agentState === "error" && styles.agentMessageError, agentState === "connected" && styles.agentMessageConnected]}>{agentMessage}</Text>
            <Pressable onPress={checkAgent} disabled={agentState === "checking"} style={({ pressed }) => [styles.checkButton, pressed && styles.checkButtonPressed]}>
              {agentState === "checking" ? <ActivityIndicator color={COLORS.bg} size="small" /> : <Text style={styles.checkButtonText}>VÉRIFIER</Text>}
            </Pressable>
          </View>
        </View>

        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={19} color={COLORS.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un outil…"
            placeholderTextColor="#607069"
            autoCapitalize="none"
            style={styles.searchInput}
          />
          <Text style={styles.resultCount}>{filteredTools.length}</Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
          {TOOL_CATEGORIES.map((item) => {
            const active = category === item;
            return (
              <Pressable key={item} onPress={() => setCategory(item)} style={[styles.categoryChip, active && styles.categoryChipActive]}>
                <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{item}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="lan-connect" size={19} color={COLORS.cyan} />
          <View style={styles.infoCopy}>
            <Text style={styles.infoTitle}>ARCHITECTURE AGENT</Text>
            <Text style={styles.infoText}>L’APK orchestre les outils. Les binaires restent sur un agent autorisé, avec journalisation et prérequis propres à chaque module.</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>MODULES DISPONIBLES</Text>
          <Text style={styles.sectionMeta}>{filteredTools.length} RÉSULTAT{filteredTools.length > 1 ? "S" : ""}</Text>
        </View>

        <View style={styles.toolList}>
          {filteredTools.map((tool) => {
            const mode = MODE_META[tool.mode];
            return (
              <View key={tool.id} style={styles.toolCard}>
                <View style={styles.toolIcon}>
                  <MaterialCommunityIcons name={tool.icon as "radar"} size={21} color={COLORS.green} />
                </View>
                <View style={styles.toolCopy}>
                  <View style={styles.toolTitleRow}>
                    <Text style={styles.toolName}>{tool.name}</Text>
                    <View style={[styles.modeBadge, { backgroundColor: mode.background }]}>
                      <Text style={[styles.modeText, { color: mode.color }]}>{mode.label}</Text>
                    </View>
                  </View>
                  <Text style={styles.toolCategory}>{tool.category}</Text>
                  <Text style={styles.toolDescription}>{tool.description}</Text>
                  <Text style={styles.toolRequirement}>{tool.requirement}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={styles.footerNote}>AUTHORIZED LABS ONLY / AGENT STATUS: {agentState === "connected" ? "CONNECTED" : "NOT CONNECTED"}</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 36, backgroundColor: COLORS.bg },
  topBar: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 15 },
  eyebrow: { color: COLORS.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: COLORS.text, fontSize: 34, lineHeight: 39, fontWeight: "800", letterSpacing: -1, marginTop: 7 },
  countBadge: { alignItems: "flex-end", paddingBottom: 3 },
  countValue: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  countLabel: { color: COLORS.muted, fontSize: 8, letterSpacing: 1.2, marginTop: 2 },
  subtitle: { color: COLORS.muted, fontSize: 13, lineHeight: 20, marginBottom: 21 },
  agentCard: { backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 13, marginBottom: 16 },
  agentHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  agentTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  agentStatusDot: { width: 7, height: 7, borderRadius: 7, backgroundColor: COLORS.muted },
  agentStatusDotConnected: { backgroundColor: COLORS.green },
  agentStatusDotError: { backgroundColor: COLORS.amber },
  agentTitle: { color: COLORS.text, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  agentStateLabel: { color: COLORS.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  agentDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 9, marginBottom: 11 },
  agentInputRow: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg, borderRadius: 8, paddingHorizontal: 10, marginTop: 7 },
  agentInput: { flex: 1, color: COLORS.text, fontSize: 12, paddingVertical: 10 },
  agentActionRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 11 },
  agentMessage: { color: COLORS.muted, fontSize: 10, lineHeight: 15, flex: 1 },
  agentMessageError: { color: COLORS.amber },
  agentMessageConnected: { color: COLORS.green },
  checkButton: { minHeight: 34, paddingHorizontal: 11, borderRadius: 7, backgroundColor: COLORS.green, alignItems: "center", justifyContent: "center" },
  checkButtonPressed: { opacity: 0.75 },
  checkButtonText: { color: COLORS.bg, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  searchBox: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.panel, borderRadius: 11, paddingHorizontal: 13 },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 14 },
  resultCount: { color: COLORS.muted, fontSize: 11, fontWeight: "800" },
  categoryRail: { gap: 7, paddingVertical: 14 },
  categoryChip: { borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.panel, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  categoryChipActive: { borderColor: COLORS.green, backgroundColor: COLORS.greenDim },
  categoryText: { color: COLORS.muted, fontSize: 11, fontWeight: "700" },
  categoryTextActive: { color: COLORS.green },
  infoCard: { flexDirection: "row", gap: 11, backgroundColor: COLORS.cyanDim, borderWidth: 1, borderColor: "#24515A", borderRadius: 11, padding: 13, marginBottom: 23 },
  infoCopy: { flex: 1 },
  infoTitle: { color: COLORS.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  infoText: { color: "#A7D7DE", fontSize: 11, lineHeight: 17, marginTop: 5 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionLabel: { color: COLORS.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  sectionMeta: { color: COLORS.muted, fontSize: 9, letterSpacing: 1 },
  toolList: { gap: 8 },
  toolCard: { flexDirection: "row", gap: 11, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border, borderRadius: 11, padding: 12 },
  toolIcon: { width: 38, height: 38, borderRadius: 9, backgroundColor: COLORS.greenDim, alignItems: "center", justifyContent: "center" },
  toolCopy: { flex: 1 },
  toolTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  toolName: { color: COLORS.text, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  modeBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 4 },
  modeText: { fontSize: 8, fontWeight: "900", letterSpacing: 0.8 },
  toolCategory: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, marginTop: 4 },
  toolDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5 },
  toolRequirement: { color: "#607069", fontSize: 10, lineHeight: 15, marginTop: 6 },
  footerNote: { color: "#53605B", fontSize: 8, letterSpacing: 1.1, textAlign: "center", marginTop: 29 },
});
