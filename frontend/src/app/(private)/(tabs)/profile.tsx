import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Car,
  Coins,
  FileText,
  Flame,
  Footprints,
  Gem,
  Heart,
  Key,
  Landmark,
  Lock,
  LogOut,
  Pencil,
  PiggyBank,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
  Zap,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { computeLeagueProgress } from "@/lib/streak";
import { supabase } from "@/lib/supabase";
import { useProgress } from "@/hooks/useProgress";
import { useRewards } from "@/hooks/useRewards";
import { useAuth } from "@/providers/AuthProvider";
import { useTutorial } from "@/providers/TutorialProvider";
import { UNIT_BADGES, UnitBadge } from "@/constants/categoryRewards";
import { updateUsername, USERNAME_MAX_LENGTH } from "@/services/profileService";

const BADGE_ICON_MAP: Record<string, any> = {
  Footprints,
  PiggyBank,
  Coins,
  ShieldCheck,
  Heart,
  FileText,
  Landmark,
  Car,
  Key,
  Award,
  Sparkles,
};

// Ensemble de tous les badges disponibles sur l'application Cézame
const ALL_AVAILABLE_BADGES: { key: string; label: string; icon: any; color: string }[] = [
  { key: "premier-pas", label: "Premier Pas", icon: Footprints, color: "#9B6CFF" },
  ...Object.values(UNIT_BADGES).flat().map((b: UnitBadge) => ({
    key: b.key,
    label: b.label,
    icon: BADGE_ICON_MAP[b.iconName] || Award,
    color: b.color,
  })),
];

const RANK_INFO: Record<'bronze' | 'silver' | 'gold' | 'diamond' | 'rainbow', { label: string; color: string }> = {
  bronze: { label: "Bronze", color: "#CD7F32" },
  silver: { label: "Argent", color: "#9CA3AF" },
  gold: { label: "Or", color: "#E8B923" },
  diamond: { label: "Diamant", color: "#4FC3D9" },
  rainbow: { label: "Arc-en-ciel", color: "#B14EFF" },
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: progress } = useProgress();
  const { gems, unlockedBadges } = useRewards();
  const { requestTutorial } = useTutorial();
  const queryClient = useQueryClient();

  // Modification du profil (crayon)
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [draftUsername, setDraftUsername] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleLogout = () => {
    const doLogout = () => {
      supabase.auth.signOut();
      router.replace("/login");
    };

    if (Platform.OS === 'web') {
      if (window.confirm("Veux-tu vraiment te déconnecter ?")) {
        doLogout();
      }
      return;
    }

    Alert.alert("Déconnexion", "Veux-tu vraiment te déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: doLogout,
      },
    ]);
  };

  const handleReplayTutorial = () => {
    requestTutorial();
    router.replace("/categories");
  };

  const username = (user?.user_metadata?.username as string | undefined) || "Explorateur";

  const openEdit = () => {
    setDraftUsername((user?.user_metadata?.username as string | undefined) ?? "");
    setEditError(null);
    setIsEditOpen(true);
  };

  const closeEdit = () => {
    if (isSaving) return;
    setIsEditOpen(false);
  };

  const handleSaveProfile = async () => {
    if (!user || isSaving) return;
    setIsSaving(true);
    setEditError(null);
    const result = await updateUsername(user.id, draftUsername);
    setIsSaving(false);
    if (!result.success) {
      setEditError(result.error);
      return;
    }
    // La session est rafraîchie par Supabase (USER_UPDATED) : le nouveau pseudo
    // s'affiche partout. On invalide aussi le profil en cache (table users).
    queryClient.invalidateQueries({ queryKey: ["userProfile", user.id] });
    setIsEditOpen(false);
  };
  const streak = progress?.streak ?? 0;
  const xp = progress?.xp ?? 0;
  const league = computeLeagueProgress(xp);
  const rank = RANK_INFO[league.rank];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.logoContainer}
          onPress={() => router.push("/categories")}>
          <Image
            source={require("@/images/logo-horizontal.png")}
            style={styles.logoImage}
            contentFit="contain"
          />
        </TouchableOpacity>

        <View style={styles.stat}>
          <Gem size={18} color="#29B6F6" />
          <Text style={styles.blue}>{gems}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={openEdit}
            testID="profile-edit-button"
            accessibilityRole="button"
            accessibilityLabel="Modifier mon profil"
            hitSlop={10}>
            <Pencil size={14} color="#8A8A99" />
          </TouchableOpacity>

          <View style={styles.avatar}>
            <UserRound size={36} color="#8B5CF6" />
          </View>

          <Text style={styles.name}>{username}</Text>
          <Text style={styles.subtitle}>Explorateur Administratif</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#FFE9CC" }]}>
              <Flame size={20} color="#FF9800" />
            </View>
            <Text style={styles.statValue}>{streak}</Text>
            <Text style={styles.statLabel}>JOURS DE SUITE</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#D6F3FB" }]}>
              <Zap size={20} color="#29B6F6" />
            </View>
            <Text style={styles.statValue}>{xp}</Text>
            <Text style={styles.statLabel}>XP TOTAL</Text>
          </View>
        </View>

        <View style={styles.leagueCard}>
          <View style={styles.leagueHeaderRow}>
            <Text style={styles.leagueLabel}>LIGUE ACTUELLE</Text>
            <Text style={styles.leagueXpTarget}>
              {league.nextThreshold ? `${xp} / ${league.nextThreshold} XP` : `${xp} XP (Rang Max)`}
            </Text>
          </View>
          <View style={styles.leagueRow}>
            <Shield size={20} color={rank.color} />
            <Text style={[styles.leagueName, { color: rank.color }]}>{rank.label}</Text>
          </View>
          <View style={styles.leagueProgressTrack}>
            <View
              style={[
                styles.leagueProgressFill,
                { backgroundColor: rank.color, width: `${league.progressPercent}%` },
              ]}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Badges Réussis</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.badgesRow}>
          {[...ALL_AVAILABLE_BADGES]
            .sort((a, b) => {
              const aUnlocked = unlockedBadges.includes(a.key) ? 1 : 0;
              const bUnlocked = unlockedBadges.includes(b.key) ? 1 : 0;
              return bUnlocked - aUnlocked;
            })
            .map(({ key, label, icon: Icon, color }) => {
              const isUnlocked = unlockedBadges.includes(key);
              return (
                <View key={key} style={styles.badgeItem}>
                  <View
                    style={[
                      styles.badgeCircle,
                      { backgroundColor: isUnlocked ? color : "#ECEAF1" },
                    ]}>
                    {isUnlocked ? (
                      <Icon size={24} color="#FFFFFF" />
                    ) : (
                      <Lock size={20} color="#AFAFB8" />
                    )}
                  </View>
                  <Text style={[styles.badgeLabel, !isUnlocked && styles.badgeLabelLocked]}>
                    {label}
                  </Text>
                </View>
              );
            })}
        </ScrollView>

        <View style={styles.speechWrapper}>
          <Image
            source={require("@/images/RicoHappy.svg")}
            style={styles.mascot}
            contentFit="contain"
          />
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>
              Tu es en feu, {username} !{"\n"}Continue comme ça 🔥
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.replayButton} onPress={handleReplayTutorial}>
          <RotateCcw size={18} color="#7C4DFF" />
          <Text style={styles.replayText}>Revoir le tutoriel</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <LogOut size={18} color="#FF4B6E" />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={isEditOpen} transparent animationType="fade" onRequestClose={closeEdit}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Modifier mon profil</Text>
              <TouchableOpacity onPress={closeEdit} hitSlop={10} accessibilityLabel="Fermer">
                <X size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Pseudo</Text>
            <TextInput
              style={[styles.fieldInput, editError ? styles.fieldInputError : null]}
              testID="profile-username-input"
              value={draftUsername}
              onChangeText={(value) => {
                setDraftUsername(value);
                if (editError) setEditError(null);
              }}
              onSubmitEditing={handleSaveProfile}
              returnKeyType="done"
              placeholder="Ton pseudo"
              placeholderTextColor="#AFAFB8"
              maxLength={USERNAME_MAX_LENGTH}
              autoCapitalize="words"
              autoCorrect={false}
              autoFocus
              editable={!isSaving}
            />
            {editError && (
              <Text style={styles.fieldError} testID="profile-edit-error" accessibilityRole="alert">
                {editError}
              </Text>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={closeEdit} disabled={isSaving}>
                <Text style={styles.cancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                onPress={handleSaveProfile}
                disabled={isSaving}
                testID="profile-save-button">
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveText}>Enregistrer</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1A1A1A",
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#60646C",
    marginBottom: 6,
  },
  fieldInput: {
    borderWidth: 2,
    borderColor: "#E5E5E5",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 15,
    color: "#1A1A1A",
    backgroundColor: "#FBFAF8",
  },
  fieldInputError: {
    borderColor: "#D93025",
    backgroundColor: "#FFF6F5",
  },
  fieldError: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: "600",
    color: "#D93025",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
  },
  cancelButton: {
    paddingHorizontal: 18,
    height: 46,
    borderRadius: 100,
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#8A8A99",
  },
  saveButton: {
    backgroundColor: "#7C4DFF",
    paddingHorizontal: 24,
    height: 46,
    minWidth: 130,
    borderRadius: 100,
    justifyContent: "center",
    alignItems: "center",
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveText: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  container: {
    flex: 1,
    backgroundColor: "#F6F5F8",
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderColor: "#E7E7E7",
    backgroundColor: "#F6F5F8",
  },
  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logoImage: {
    width: 112,
    height: 38,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  blue: {
    color: "#29B6F6",
    fontWeight: "700",
  },
  content: {
    padding: 20,
    gap: 16,
  },
  profileCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
  },
  editButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    justifyContent: "center",
    alignItems: "center",
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EDE4FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  name: {
    fontSize: 18,
    fontWeight: "700",
    color: "#000000",
  },
  subtitle: {
    fontSize: 14,
    color: "#8A8A99",
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    gap: 4,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#000000",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#8A8A99",
    letterSpacing: 0.3,
  },
  leagueCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    gap: 10,
  },
  leagueHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  leagueLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#8A8A99",
    letterSpacing: 0.3,
  },
  leagueXpTarget: {
    fontSize: 11,
    fontWeight: "700",
    color: "#64748B",
  },
  leagueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  leagueName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#CD7F32",
  },
  leagueProgressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "#F0F0F3",
    overflow: "hidden",
  },
  leagueProgressFill: {
    width: "40%",
    height: "100%",
    borderRadius: 5,
    backgroundColor: "#CD7F32",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#000000",
    marginTop: 4,
  },
  badgesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  badgeItem: {
    alignItems: "center",
    gap: 6,
    width: 76,
  },
  badgeCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#3C3C43",
    textAlign: "center",
  },
  badgeLabelLocked: {
    color: "#AFAFB8",
  },
  speechWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    marginTop: 8,
  },
  mascot: {
    width: 64,
    height: 64,
  },
  bubble: {
    flex: 1,
    backgroundColor: "#EDE4FF",
    padding: 16,
    borderRadius: 18,
  },
  bubbleText: {
    fontWeight: "700",
    fontSize: 15,
    color: "#3C1D6B",
  },
  replayButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#EDE4FF",
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 8,
  },
  replayText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#7C4DFF",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FDEAEC",
    borderRadius: 16,
    paddingVertical: 14,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FF4B6E",
  },
});
