import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { TOOL_CATALOG, TOOL_CATEGORIES, type SecurityTool, type ToolCategory, type ToolMode } from "@/constants/tool-catalog";
import { AGENT_TOKEN_KEY, AGENT_URL_KEY } from "@/constants/agent";
import { executeAgentTool, type AgentToolExecution } from "@/lib/agent-client";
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
  cyan: "#63C7D8",
  cyanDim: "#17353A",
};

const MODE_META: Record<ToolMode, { label: string; color: string; background: string }> = {
  LOCAL: { label: "LOCAL", color: COLORS.green, background: COLORS.greenDim },
  AGENT: { label: "AGENT", color: COLORS.cyan, background: COLORS.cyanDim },
  API: { label: "API", color: COLORS.amber, background: COLORS.amberDim },
  LICENCE: { label: "LICENCE", color: COLORS.amber, background: COLORS.amberDim },
};

const NMAP_PROFILES = [
  { id: "discovery", label: "Hôtes" },
  { id: "ports", label: "Ports" },
  { id: "services", label: "Services" },
] as const;

export default function ToolsScreen() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"Tous" | ToolCategory>("Tous");
  const [agentUrl, setAgentUrl] = useState("http://192.168.1.10:8787");
  const [agentToken, setAgentToken] = useState("");
  const [agentState, setAgentState] = useState<"idle" | "checking" | "connected" | "error">("idle");
  const [agentMessage, setAgentMessage] = useState("Aucun agent vérifié");
  const [enabledTools, setEnabledTools] = useState<string[]>([]);
  const [selectedTool, setSelectedTool] = useState<SecurityTool | null>(null);
  const [toolTarget, setToolTarget] = useState("192.168.1.1");
  const [nmapProfile, setNmapProfile] = useState<(typeof NMAP_PROFILES)[number]["id"]>("discovery");
  const [isRunning, setIsRunning] = useState(false);
  const [execution, setExecution] = useState<AgentToolExecution | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const recordScan = trpc.scans.record.useMutation();
  const history = trpc.scans.history.useQuery();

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
      setEnabledTools(payload.enabledTools ?? []);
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

  const selectTool = (tool: SecurityTool) => {
    setSelectedTool((current) => (current?.id === tool.id ? null : tool));
    setExecution(null);
    setActionError(null);
  };

  const runSelectedTool = async () => {
    if (!selectedTool || isRunning) return;
    if (selectedTool.id !== "nmap" && selectedTool.id !== "masscan") {
      setActionError("Ce module est visible dans le catalogue, mais n’est pas encore activé par l’agent.");
      return;
    }
    if (!enabledTools.includes(selectedTool.id)) {
      setActionError("Cet outil n’est pas déclaré comme actif par l’agent. Vérifie son installation côté Linux/Termux.");
      return;
    }
    if (!toolTarget.trim()) {
      setActionError("Renseigne une cible privée ou locale avant de lancer l’action.");
      return;
    }
    setIsRunning(true);
    setExecution(null);
    setActionError(null);
    try {
      const profile = selectedTool.id === "nmap" ? nmapProfile : "quick";
      const nextExecution = await executeAgentTool(selectedTool.id, profile, toolTarget.trim());
      setExecution(nextExecution);
      recordScan.mutate(
        {
          tool: nextExecution.tool,
          profile: nextExecution.profile,
          target: nextExecution.target,
          status: nextExecution.exitCode === 0 ? "completed" : "failed",
          durationMs: nextExecution.durationMs,
          message: nextExecution.exitCode === 0 ? "Exécution terminée par l’agent distant." : nextExecution.stderr || "L’outil a retourné une erreur.",
          outputPreview: nextExecution.stdout.slice(0, 20_000),
        },
        { onSuccess: () => void history.refetch() },
      );
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Impossible d’exécuter l’action.");
    } finally {
      setIsRunning(false);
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

        {selectedTool ? (
          <View style={styles.actionCard}>
            <View style={styles.actionHeader}>
              <View style={styles.actionTitleRow}>
                <View style={styles.actionIcon}>
                  <MaterialCommunityIcons name={selectedTool.icon as "radar"} size={20} color={COLORS.green} />
                </View>
                <View style={styles.actionTitleCopy}>
                  <Text style={styles.actionEyebrow}>ACTION SÉLECTIONNÉE</Text>
                  <Text style={styles.actionTitle}>{selectedTool.name}</Text>
                </View>
              </View>
              <Pressable onPress={() => selectTool(selectedTool)} hitSlop={10} accessibilityLabel="Fermer le panneau outil">
                <MaterialCommunityIcons name="close" size={20} color={COLORS.muted} />
              </Pressable>
            </View>
            <Text style={styles.actionDescription}>{selectedTool.description}</Text>

            {selectedTool.id === "nmap" || selectedTool.id === "masscan" ? (
              <>
                <Text style={styles.fieldLabel}>CIBLE AUTORISÉE</Text>
                <View style={styles.actionInputRow}>
                  <MaterialCommunityIcons name="target" size={17} color={COLORS.green} />
                  <TextInput
                    value={toolTarget}
                    onChangeText={setToolTarget}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    placeholder="192.168.1.1 ou 192.168.1.0/24"
                    placeholderTextColor="#607069"
                    style={styles.actionInput}
                  />
                </View>
                {selectedTool.id === "nmap" ? (
                  <>
                    <Text style={styles.fieldLabel}>PROFIL DE DIAGNOSTIC</Text>
                    <View style={styles.actionProfileRail}>
                      {NMAP_PROFILES.map((item) => (
                        <Pressable
                          key={item.id}
                          onPress={() => setNmapProfile(item.id)}
                          style={[styles.actionProfileChip, nmapProfile === item.id && styles.actionProfileChipActive]}
                        >
                          <Text style={[styles.actionProfileText, nmapProfile === item.id && styles.actionProfileTextActive]}>{item.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : (
                  <Text style={styles.actionHint}>Profil rapide · ports TCP 1–1024 · débit limité par l’agent.</Text>
                )}
                <Pressable
                  onPress={runSelectedTool}
                  disabled={isRunning}
                  style={({ pressed }) => [styles.runButton, isRunning && styles.runButtonDisabled, pressed && !isRunning && styles.runButtonPressed]}
                >
                  {isRunning ? <ActivityIndicator color={COLORS.bg} size="small" /> : <MaterialCommunityIcons name="play" size={17} color={COLORS.bg} />}
                  <Text style={styles.runButtonText}>{isRunning ? "EXÉCUTION EN COURS" : `LANCER ${selectedTool.name.toUpperCase()}`}</Text>
                </Pressable>
              </>
            ) : (
              <View style={styles.notReadyCard}>
                <MaterialCommunityIcons name={selectedTool.mode === "API" ? "key-outline" : "information-outline"} size={19} color={COLORS.amber} />
                <View style={styles.notReadyCopy}>
                  <Text style={styles.notReadyTitle}>{selectedTool.mode === "API" ? "CONFIGURATION API REQUISE" : selectedTool.mode === "LICENCE" ? "INSTALLATION REQUISE" : "MODULE NON ACTIVÉ"}</Text>
                  <Text style={styles.notReadyText}>{selectedTool.requirement}</Text>
                </View>
              </View>
            )}

            {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}
            {execution ? (
              <View style={styles.executionCard}>
                <View style={styles.executionHeader}>
                  <View style={styles.executionStatusRow}>
                    <View style={[styles.executionDot, execution.exitCode === 0 ? styles.executionDotOk : styles.executionDotError]} />
                    <Text style={styles.executionTitle}>{execution.exitCode === 0 ? "ACTION TERMINÉE" : "ACTION À VÉRIFIER"}</Text>
                  </View>
                  <Text style={styles.executionDuration}>{execution.durationMs} MS</Text>
                </View>
                <Text style={styles.executionTarget}>{execution.tool.toUpperCase()} · {execution.target}</Text>
                <Text style={styles.executionSummary}>
                  {execution.stdout.trim() ? `${execution.stdout.trim().split(/\r?\n/).filter(Boolean).length} ligne(s) de résultat reçue(s)` : "Aucun résultat renvoyé par l’outil."}
                </Text>
                {execution.stdout.trim() ? (
                  <Text style={styles.executionPreview} numberOfLines={6}>{execution.stdout.trim()}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>MODULES DISPONIBLES</Text>
          <Text style={styles.sectionMeta}>{filteredTools.length} RÉSULTAT{filteredTools.length > 1 ? "S" : ""}</Text>
        </View>

        <View style={styles.toolList}>
          {filteredTools.map((tool) => {
            const mode = MODE_META[tool.mode];
            return (
                <Pressable
                  key={tool.id}
                  onPress={() => selectTool(tool)}
                  style={({ pressed }) => [
                    styles.toolCard,
                    selectedTool?.id === tool.id && styles.toolCardSelected,
                    pressed && styles.toolCardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedTool?.id === tool.id }}
                >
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
                  <MaterialCommunityIcons
                    name={selectedTool?.id === tool.id ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={selectedTool?.id === tool.id ? COLORS.green : COLORS.muted}
                  />
                </Pressable>
              );
          })}
        </View>

        {history.data && history.data.length > 0 ? (
          <View style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <View style={styles.historyTitleRow}>
                <MaterialCommunityIcons name="history" size={17} color={COLORS.cyan} />
                <Text style={styles.historyTitle}>HISTORIQUE RÉCENT</Text>
              </View>
              <Text style={styles.historyMeta}>{history.data.length} ENREGISTREMENT{history.data.length > 1 ? "S" : ""}</Text>
            </View>
            {history.data.slice(0, 5).map((run) => (
              <View key={run.id} style={styles.historyRow}>
                <View style={[styles.historyStatus, run.status === "completed" ? styles.historyStatusOk : styles.historyStatusError]} />
                <View style={styles.historyCopy}>
                  <Text style={styles.historyRunTitle}>{run.tool.toUpperCase()} · {run.profile}</Text>
                  <Text style={styles.historyRunTarget}>{run.target} · {run.hostsFound} hôte(s) · {run.portsFound} port(s)</Text>
                </View>
                <Text style={styles.historyDuration}>{run.durationMs} ms</Text>
              </View>
            ))}
          </View>
        ) : null}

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
  actionCard: { backgroundColor: COLORS.panelRaised, borderWidth: 1, borderColor: COLORS.green, borderRadius: 12, padding: 14, marginBottom: 23 },
  actionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  actionTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  actionIcon: { width: 38, height: 38, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.greenDim },
  actionTitleCopy: { gap: 3 },
  actionEyebrow: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  actionTitle: { color: COLORS.text, fontSize: 19, fontWeight: "800" },
  actionDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 17, marginTop: 12, marginBottom: 14 },
  fieldLabel: { color: COLORS.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1, marginTop: 7, marginBottom: 6 },
  actionInputRow: { minHeight: 43, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.bg, borderRadius: 8, paddingHorizontal: 10 },
  actionInput: { flex: 1, color: COLORS.text, fontSize: 12, paddingVertical: 10 },
  actionProfileRail: { flexDirection: "row", gap: 7, marginBottom: 12 },
  actionProfileChip: { flex: 1, alignItems: "center", borderWidth: 1, borderColor: COLORS.border, borderRadius: 7, paddingVertical: 9, backgroundColor: COLORS.bg },
  actionProfileChipActive: { borderColor: COLORS.green, backgroundColor: COLORS.greenDim },
  actionProfileText: { color: COLORS.muted, fontSize: 10, fontWeight: "800" },
  actionProfileTextActive: { color: COLORS.green },
  actionHint: { color: COLORS.muted, fontSize: 10, lineHeight: 16, marginBottom: 12 },
  runButton: { minHeight: 43, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 8, backgroundColor: COLORS.green },
  runButtonDisabled: { opacity: 0.65 },
  runButtonPressed: { opacity: 0.78 },
  runButtonText: { color: COLORS.bg, fontSize: 10, fontWeight: "900", letterSpacing: 0.8 },
  notReadyCard: { flexDirection: "row", gap: 10, backgroundColor: COLORS.amberDim, borderWidth: 1, borderColor: "#704A20", borderRadius: 8, padding: 11 },
  notReadyCopy: { flex: 1 },
  notReadyTitle: { color: COLORS.amber, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  notReadyText: { color: "#D5B37C", fontSize: 10, lineHeight: 15, marginTop: 4 },
  actionError: { color: COLORS.amber, fontSize: 10, lineHeight: 15, marginTop: 10 },
  executionCard: { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 11, marginTop: 12 },
  executionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  executionStatusRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  executionDot: { width: 7, height: 7, borderRadius: 7 },
  executionDotOk: { backgroundColor: COLORS.green },
  executionDotError: { backgroundColor: COLORS.amber },
  executionTitle: { color: COLORS.text, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  executionDuration: { color: COLORS.muted, fontSize: 9, fontWeight: "800" },
  executionTarget: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, marginTop: 9 },
  executionSummary: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  executionPreview: { color: "#A7D7DE", fontSize: 9, lineHeight: 14, marginTop: 9, padding: 8, backgroundColor: COLORS.panel, borderRadius: 6 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionLabel: { color: COLORS.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  sectionMeta: { color: COLORS.muted, fontSize: 9, letterSpacing: 1 },
  toolList: { gap: 8 },
  toolCard: { flexDirection: "row", alignItems: "flex-start", gap: 11, backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border, borderRadius: 11, padding: 12 },
  toolCardSelected: { borderColor: COLORS.green, backgroundColor: COLORS.panelRaised },
  toolCardPressed: { opacity: 0.8 },
  toolIcon: { width: 38, height: 38, borderRadius: 9, backgroundColor: COLORS.greenDim, alignItems: "center", justifyContent: "center" },
  toolCopy: { flex: 1 },
  toolTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  toolName: { color: COLORS.text, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  modeBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 4 },
  modeText: { fontSize: 8, fontWeight: "900", letterSpacing: 0.8 },
  toolCategory: { color: COLORS.green, fontSize: 9, fontWeight: "800", letterSpacing: 0.8, marginTop: 4 },
  toolDescription: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5 },
  toolRequirement: { color: "#607069", fontSize: 10, lineHeight: 15, marginTop: 6 },
  historyCard: { backgroundColor: COLORS.panel, borderWidth: 1, borderColor: COLORS.border, borderRadius: 11, padding: 13, marginTop: 22 },
  historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  historyTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  historyTitle: { color: COLORS.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  historyMeta: { color: COLORS.muted, fontSize: 8, letterSpacing: 0.8 },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 9, borderTopWidth: 1, borderTopColor: COLORS.border, paddingVertical: 10 },
  historyStatus: { width: 7, height: 7, borderRadius: 7 },
  historyStatusOk: { backgroundColor: COLORS.green },
  historyStatusError: { backgroundColor: COLORS.amber },
  historyCopy: { flex: 1 },
  historyRunTitle: { color: COLORS.text, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  historyRunTarget: { color: COLORS.muted, fontSize: 9, marginTop: 3 },
  historyDuration: { color: COLORS.muted, fontSize: 9 },
  footerNote: { color: "#53605B", fontSize: 8, letterSpacing: 1.1, textAlign: "center", marginTop: 29 },
});
