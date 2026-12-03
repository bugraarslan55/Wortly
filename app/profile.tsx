import React, { useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, AlertButton, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  flushPendingChanges, getPendingChangeCount, useSessionStore, useUserStore, useWordStore,
} from '../store';
import { useAuthStore } from '../store/auth';
import { Spacing, BorderRadius, getCards } from '../constants/theme';
import { makeStyles, useColors } from '../hooks/use-theme';
import { AppIcon } from '../components/app-icon';
import { Card, IconTile, SecondaryButton, SectionTitle, SegmentedControl } from '../components/ui';
import { useAchievementViews, useOwnScenarioResults, useOwnSessions } from '../components/use-achievements';
import { makeIsKnownWordId } from '../utils/known-words';
import { isStaticWordId } from '../utils/static-word-ids';
import { buildSignOutPlan, countUnverifiedProgress } from '../utils/signout-plan';
import { replanReminders } from '../utils/reminder-sync';
import { readPronunciationRecordings } from '../utils/pronunciation-storage';
import { ReviewReminderCard } from '../components/review-reminder-card';
import { RecordingStorageCard } from '../components/recording-storage-card';
import { LegacyRecordsCard } from '../components/legacy-records-card';
import { AppearanceCard } from '../components/appearance-card';
import { ProfileEditCard } from '../components/profile-edit-card';
import { isReminderSupported } from '../utils/review-reminder';
import { isLearningSyncEnabled } from '../utils/feature-flags';
import { Level } from '../types';
import {
  countLearnedWords, DAILY_GOAL_OPTIONS, getActiveStreak, normalizeDailyGoal, summarizeCompletedExercises,
} from '../utils/progress-stats';
import { goBack } from '../utils/safe-back';

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2'];
const LEVEL_DESCRIPTIONS: Record<Level, string> = {
  A1: 'Başlangıç',
  A2: 'Temel',
  B1: 'Orta',
  B2: 'İş ve meslek Almancası',
};

function getInitials(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 0) return parts.slice(0, 2).map(part => part[0]!.toLocaleUpperCase('tr-TR')).join('');
  return (email[0] ?? '?').toLocaleUpperCase('tr-TR');
}

export default function ProfileScreen() {
  const styles = useStyles();
  const colors = useColors();
  const router = useRouter();
  const { profile, updateProfile } = useUserStore();
  const { session, signOut } = useAuthStore();
  const words = useWordStore(state => state.words);
  const reviewStates = useWordStore(state => state.reviewStates);
  const sessions = useOwnSessions();
  const scenarioResults = useOwnScenarioResults();
  const sessionTotal = useSessionStore(state => state.sessionTotal);
  const scenarioTotal = useSessionStore(state => state.scenarioTotal);

  const { badges, earnedCount } = useAchievementViews();
  const email = session?.user?.email ?? '';
  const level: Level = profile?.level ?? 'A1';
  const displayName = profile?.name?.trim() || email.split('@')[0] || 'Öğrenci';
  const dailyGoal = normalizeDailyGoal(profile?.dailyGoal);
  const goalOptions = (DAILY_GOAL_OPTIONS as readonly number[]).includes(dailyGoal)
    ? [...DAILY_GOAL_OPTIONS]
    : [...DAILY_GOAL_OPTIONS, dailyGoal].sort((a, b) => a - b);

  // Tüm sayılar yerel gerçek veriden hesaplanır; veri yoksa 0 görünür.
  // Silinmiş kelimelerin kalıntı ilerleme kayıtları sayıya girmez.
  const learnedCount = useMemo(
    () => countLearnedWords(reviewStates, words, makeIsKnownWordId(words, isStaticWordId)),
    [reviewStates, words],
  );
  // Gerçek toplam buluttan sayılır; bilinmiyorsa (çevrimdışı/ilk açılış) yerel sayı "N+" olarak gösterilir.
  const currentUserId = session?.user?.id;
  const exercises = useMemo(
    () => summarizeCompletedExercises(
      sessionTotal && sessionTotal.userId === currentUserId ? sessionTotal.count : null,
      sessions,
      scenarioResults,
      scenarioTotal && scenarioTotal.userId === currentUserId ? scenarioTotal.count : null,
    ),
    [sessionTotal, scenarioTotal, currentUserId, sessions, scenarioResults],
  );
  const streak = getActiveStreak(profile?.streak, profile?.lastStudyDate);

  const handleGoalChange = (goal: number) => {
    if (goal === dailyGoal) return;
    void updateProfile({ dailyGoal: goal });
  };

  const handleLevelChange = (next: Level) => {
    if (next === level) return;
    Alert.alert(
      `Seviyeyi ${next} yap`,
      'Konular ve önerilen plan yeni seviyeye göre değişir. Kelime ilerlemen silinmez.',
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Değiştir', onPress: () => { void updateProfile({ level: next }); } },
      ]
    );
  };

  const signingOutRef = useRef(false);

  const performSignOut = async () => {
    const userId = session?.user?.id;
    const result = await signOut();
    if (!result.ok) {
      // Oturum açık kaldı: bildirim planını yeniden kur ve kullanıcıyı bilgilendir (veri silinmedi).
      if (userId) void replanReminders(userId);
      Alert.alert('Çıkış yapılamadı', result.message);
      return;
    }
    router.replace('/auth' as any);
  };

  // Konu kelimelerinin çalışma geçmişi çıkışta cihazdan silinir. Öğrenme senkronu KAPALIYSA (varsayılan) hiçbir
  // yere kaydedilmez ve "senkronize edildi" gibi gösterilmez; veri varken kullanıcı açıkça onay vermeden çıkış
  // yapılmaz. Bayrak açık ve bu kullanıcı için bulutla senkron DOĞRULANMIŞSA yalnızca bekleyen kayıtlar uyarılır.
  // Senaryo sonuçları çıkışta SİLİNMEZ (kullanıcıya özel yerel anahtarda kalır); uyarıya dahil edilmez.
  const getLocalOnlyProgress = (userId?: string) => {
    const { reviewStates: states, words: allWords, progressSyncedUserId } = useWordStore.getState();
    return countUnverifiedProgress({
      syncEnabled: isLearningSyncEnabled(),
      syncedForUser: !!userId && progressSyncedUserId === userId,
      reviewStates: states,
      words: allWords,
    });
  };

  // Yerel telaffuz kayıtları da çıkışta silinir ve hiçbir yere senkronize edilmez.
  const withRecordingNote = async (message: string, userId?: string) => {
    if (!userId) return message;
    const count = Object.keys(await readPronunciationRecordings(userId).catch(() => ({}))).length;
    return count > 0
      ? `${message}\n\nAyrıca bu cihazdaki ${count} telaffuz kaydın da silinir. Kayıtlar yalnızca bu cihazda saklandığı için başka cihaza aktarılamaz ve geri getirilemez.`
      : message;
  };

  const confirmDeleteProgressAndSignOut = async (userId?: string) => {
    const plan = buildSignOutPlan(0, getLocalOnlyProgress(userId));
    const message = await withRecordingNote(plan.message, userId);
    Alert.alert(plan.title, message, [
      { text: 'İptal', style: 'cancel' },
      { text: 'İlerlemeyi silip çık', style: 'destructive', onPress: () => { void performSignOut(); } },
    ]);
  };

  // Buluta ulaşmamış değişiklik varsa önce senkronize etmeyi öner; senkronize edilemezse çıkış yapma.
  // Senkron başarılı olsa bile konu ilerlemesi hâlâ yalnızca bu cihazdadır; yeniden onay istenir.
  const syncThenSignOut = async (userId: string) => {
    const remaining = await flushPendingChanges(userId).catch(() => -1);
    if (remaining === 0) {
      if (getLocalOnlyProgress(userId) > 0) {
        await confirmDeleteProgressAndSignOut(userId);
        return;
      }
      await performSignOut();
      return;
    }
    Alert.alert(
      'Senkronize edilemedi',
      'Bağlantı kurulamadığı için değişikliklerin buluta gönderilemedi ve çıkış yapılmadı. İnternet bağlantını kontrol edip tekrar dene.',
      [
        { text: 'Tamam', style: 'cancel' },
        { text: 'Yine de çık', style: 'destructive', onPress: () => { void performSignOut(); } },
      ]
    );
  };

  const handleSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    try {
      const userId = session?.user?.id;
      const pending = userId ? await getPendingChangeCount(userId).catch(() => 0) : 0;
      const plan = buildSignOutPlan(pending, getLocalOnlyProgress(userId));
      const message = await withRecordingNote(plan.message, userId);

      if (plan.kind === 'plain') {
        Alert.alert(plan.title, message, [
          { text: 'İptal', style: 'cancel' },
          { text: 'Çıkış Yap', style: 'destructive', onPress: () => { void performSignOut(); } },
        ]);
        return;
      }

      const buttons: AlertButton[] = [{ text: 'İptal', style: 'cancel' }];
      if (plan.offerSync && userId) {
        buttons.push({
          text: plan.kind === 'both' ? 'Önce senkronize et' : 'Senkronize et ve çık',
          onPress: () => { void syncThenSignOut(userId); },
        });
      }
      buttons.push({
        text: plan.kind === 'pending' ? 'Yine de çık' : 'İlerlemeyi silip çık',
        style: 'destructive',
        onPress: () => { void performSignOut(); },
      });
      Alert.alert(plan.title, message, buttons);
    } finally {
      signingOutRef.current = false;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => goBack(router)}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Geri"
        >
          <AppIcon name="chevron.left" size={16} color={colors.onSurfaceVariant} />
          <Text style={styles.backText}>Geri</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profil</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profil başlığı */}
        <View style={styles.hero}>
          <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={styles.avatarText} maxFontSizeMultiplier={1.2}>
              {getInitials(profile?.name ?? '', email)}
            </Text>
          </View>
          <View style={styles.heroText}>
            <Text style={styles.name} numberOfLines={1}>{displayName}</Text>
            {!!email && <Text style={styles.email} numberOfLines={1}>{email}</Text>}
            <View style={styles.levelPill}>
              <Text style={styles.levelPillText}>Almanca · {level}</Text>
            </View>
          </View>
        </View>

        {/* Öğrenme istatistikleri */}
        <View style={styles.statsRow}>
          <StatBox icon="checkmark.seal.fill" value={learnedCount} label="Öğrenilen kelime" />
          <StatBox icon="flame.fill" value={streak} label="Günlük seri" />
          <StatBox icon="chart.bar.fill" value={exercises.exact ? exercises.count : `${exercises.count}+`} label="Tamamlanan alıştırma" />
        </View>

        {/* Başarılarım */}
        <TouchableOpacity
          style={[getCards(colors).surface, styles.achievementsRow]}
          onPress={() => router.push('/basarilarim' as any)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Başarılarım, ${badges.length} rozetten ${earnedCount} tanesi kazanıldı`}
          accessibilityHint="Rozetlerini ve ilerlemeni gösterir"
        >
          <IconTile name="medal" size={40} tone="gold" />
          <View style={styles.achievementsText}>
            <Text style={styles.prefLabel}>Başarılarım</Text>
            <Text style={styles.prefHint}>{earnedCount} / {badges.length} rozet kazanıldı</Text>
          </View>
          <AppIcon name="chevron.right" size={14} color={colors.outline} />
        </TouchableOpacity>

        {/* Profili düzenle */}
        <SectionTitle>Profili Düzenle</SectionTitle>
        <ProfileEditCard />

        {/* Öğrenme tercihleri */}
        <SectionTitle>Öğrenme tercihleri</SectionTitle>
        <Card style={styles.card}>
          <Text style={styles.prefLabel}>Günlük hedef</Text>
          <Text style={styles.prefHint}>Her gün tekrar etmek istediğin kelime sayısı.</Text>
          <SegmentedControl
            options={goalOptions.map(goal => ({
              value: goal,
              label: String(goal),
              accessibilityLabel: `Günlük hedef ${goal} kelime`,
            }))}
            value={dailyGoal}
            onChange={handleGoalChange}
          />

          <View style={styles.divider} />

          <Text style={styles.prefLabel}>Seviye</Text>
          <Text style={styles.prefHint}>Konular ve plan seçtiğin seviyeye göre hazırlanır.</Text>
          <SegmentedControl
            options={LEVELS.map(item => ({
              value: item,
              label: item,
              sublabel: LEVEL_DESCRIPTIONS[item],
              accessibilityLabel: `Seviye ${item}, ${LEVEL_DESCRIPTIONS[item]}`,
            }))}
            value={level}
            onChange={handleLevelChange}
          />
        </Card>

        {/* Bildirimler */}
        <SectionTitle>Bildirimler</SectionTitle>
        {isReminderSupported ? (
          <ReviewReminderCard userId={session?.user?.id ?? null} />
        ) : (
          <Card style={styles.card}>
            <View style={styles.infoRow}>
              <IconTile name="bell.fill" size={40} />
              <View style={styles.infoText}>
                <Text style={styles.prefLabel}>Çalışma hatırlatıcıları</Text>
                <Text style={styles.prefHint}>
                  Bu ortamda (Android Expo Go) bildirimler desteklenmiyor. Development build veya mağaza sürümünde kullanılabilir.
                </Text>
              </View>
            </View>
          </Card>
        )}

        {/* Kullanılmayan telaffuz kayıtları varsa görünür; silme yalnızca onayla */}
        <AppearanceCard />
        <RecordingStorageCard userId={session?.user?.id ?? null} />

        {/* Sahibi doğrulanamayan eski kayıtlar: yalnızca onayınla hesabına eklenir */}
        <LegacyRecordsCard userId={session?.user?.id ?? null} email={session?.user?.email ?? null} />

        {/* Hesap */}
        <SectionTitle>Hesap</SectionTitle>
        <SecondaryButton label="Çıkış Yap" onPress={handleSignOut} tone="danger" />
        <SecondaryButton
          label="Hesabımı Sil"
          onPress={() => router.push('/hesabi-sil' as any)}
          tone="danger"
          accessibilityHint="Hesabını ve tüm verilerini kalıcı olarak silme ekranını açar"
        />
        {!!email && <Text style={styles.signedInAs} numberOfLines={1}>{email} olarak giriş yapıldı</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatBox({ icon, value, label }: { icon: string; value: number | string; label: string }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={[getCards(colors).surface, styles.statBox]} accessible accessibilityLabel={`${label}: ${value}`}>
      <IconTile name={icon} size={34} />
      <Text style={styles.statValue} maxFontSizeMultiplier={1.3}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

const useStyles = makeStyles(Colors => StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.warmWhite },
  header: {
    minHeight: 56,
    paddingHorizontal: Spacing.marginMain,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: { minWidth: 72, minHeight: Spacing.touchTargetMin, flexDirection: 'row', alignItems: 'center', gap: 2 },
  backText: { fontSize: 15, fontWeight: '600', color: Colors.onSurfaceVariant },
  headerTitle: { fontSize: 17, fontWeight: '700', color: Colors.primary },
  scroll: { flex: 1 },
  content: { paddingHorizontal: Spacing.marginMain, paddingTop: Spacing.sm, paddingBottom: Spacing.xl, gap: Spacing.md },

  hero: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg,
    backgroundColor: Colors.navy, borderRadius: BorderRadius.xxl, borderCurve: 'continuous',
    boxShadow: '0 8px 22px rgba(26, 31, 43, 0.2)',
  },
  heroText: { flex: 1, gap: 2 },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.golden,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(244, 211, 94, 0.35)',
  },
  avatarText: { fontSize: 26, fontWeight: '700', color: Colors.onGolden },
  name: { fontSize: 21, lineHeight: 27, fontWeight: '700', color: Colors.onNavy },
  email: { fontSize: 13, color: '#B8BCC8' },
  levelPill: {
    alignSelf: 'flex-start', marginTop: Spacing.sm, backgroundColor: 'rgba(244, 211, 94, 0.16)',
    paddingHorizontal: 12, paddingVertical: 4, borderRadius: BorderRadius.full,
  },
  levelPillText: { fontSize: 12, fontWeight: '700', color: Colors.golden },

  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  statBox: { flex: 1, paddingVertical: Spacing.md, paddingHorizontal: Spacing.sm, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: Colors.primary },
  // İki satıra inen etiket diğer kartlardaki sayıların hizasını bozmasın.
  statLabel: { fontSize: 11, lineHeight: 14, minHeight: 28, color: Colors.onSurfaceVariant, textAlign: 'center' },

  card: { gap: Spacing.sm },
  prefLabel: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  prefHint: { fontSize: 12, color: Colors.onSurfaceVariant, lineHeight: 17, marginBottom: 4 },
  divider: { height: 1, backgroundColor: getCards(Colors).borderColor, marginVertical: Spacing.sm },
  achievementsRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, minHeight: 64 },
  achievementsText: { flex: 1 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  infoText: { flex: 1, gap: 2 },
  signedInAs: { fontSize: 12, color: Colors.onSurfaceVariant, textAlign: 'center' },
}));
