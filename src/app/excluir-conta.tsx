import { router, useLocalSearchParams, type Href } from 'expo-router';
import { createElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { fonts, ui } from '@/constants/theme';
import {
  canContinueSurvey,
  clipComment,
  COMMENT_LIMIT,
  deletionMessages,
  exitReasons,
  type ExitReason,
} from '@/lib/account-deletion';
import {
  deleteOwnAccount,
  sessionSignInIsRecent,
  type AccountAccess,
} from '@/lib/account-deletion-api';
import { clearExitDraft, markAccountDeletionReturn, readExitDraft, writeExitDraft } from '@/lib/account-deletion-draft';
import { getSessionUserId, signInWithGoogle } from '@/lib/accounts';
import { areDevPreviewsAllowed } from '@/lib/dev-preview';

const page = '#050505';
const deleteRed = '#C45656';
const deleteRedSoft = 'rgba(196, 86, 86, 0.12)';
const gold = ui.champagne;
const goldDeep = ui.champagneDeep;
const goldLine = 'rgba(232, 201, 155, 0.42)';
const goldSoft = 'rgba(196, 165, 116, 0.28)';
const goldFaint = 'rgba(196, 165, 116, 0.14)';

const DELETED_FLAG = 'utime.account-deleted';

/** Atmosfera interestelar suave (arco/brilho canto superior) — sem foto de planeta dominante. */
function SoftHorizonGlow() {
  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={styles.glowFrame}>
        {createElement(
          'style',
          null,
          `
.excluir-horizon {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 90% 70% at 88% -8%, rgba(224, 138, 40, 0.28) 0%, rgba(232, 201, 155, 0.1) 28%, transparent 58%),
    radial-gradient(ellipse 70% 55% at 102% 18%, rgba(196, 165, 116, 0.16) 0%, transparent 55%),
    radial-gradient(ellipse 50% 40% at 70% 0%, rgba(243, 239, 232, 0.05) 0%, transparent 50%);
}
.excluir-horizon-arc {
  position: absolute;
  width: 140%;
  height: 220px;
  right: -42%;
  top: -118px;
  border-radius: 50%;
  pointer-events: none;
  box-shadow:
    0 0 48px 8px rgba(224, 138, 40, 0.18),
    0 0 90px 24px rgba(232, 201, 155, 0.08),
    inset 0 -1px 0 rgba(232, 201, 155, 0.22);
  background: radial-gradient(ellipse at 50% 100%, rgba(232, 201, 155, 0.12) 0%, transparent 62%);
}
`,
        )}
        {createElement('div', { className: 'excluir-horizon' })}
        {createElement('div', { className: 'excluir-horizon-arc' })}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.glowFrame}>
      <View style={styles.glowOrb} />
      <View style={styles.glowArc} />
      <View style={styles.glowWash} />
    </View>
  );
}

const impactItems = [
  { icon: 'habits' as const, label: 'Seus hábitos, progresso e histórico serão removidos.' },
  { icon: 'user' as const, label: 'Se você voltar depois, começará com uma nova conta.' },
  { icon: 'card' as const, label: 'Assinaturas externas não são canceladas automaticamente.' },
];

function markDeleted() {
  if (typeof sessionStorage === 'undefined') {
    return;
  }
  try {
    sessionStorage.setItem(DELETED_FLAG, '1');
  } catch {
    // Sessão sem storage: o replace já evita voltar ao fluxo.
  }
}

function wasDeleted() {
  if (typeof sessionStorage === 'undefined') {
    return false;
  }
  try {
    return sessionStorage.getItem(DELETED_FLAG) === '1';
  } catch {
    return false;
  }
}

function clearDeletedFlag() {
  if (typeof sessionStorage === 'undefined') {
    return;
  }
  try {
    sessionStorage.removeItem(DELETED_FLAG);
  } catch {
    // Ignora.
  }
}

function svg(size: number, color: string, ...children: ReactNode[]) {
  return createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, fill: 'none' },
    ...children.map((child) => child),
  );
}

function stroke(color: string) {
  return {
    fill: 'none',
    stroke: color,
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };
}

function Glyph({ name, size = 18, color = ui.champagneDeep }: { name: string; size?: number; color?: string }) {
  if (Platform.OS !== 'web') {
    return <View style={[styles.nativeGlyph, { backgroundColor: color }]} />;
  }
  const pen = stroke(color);
  if (name === 'trash') {
    return svg(
      size,
      color,
      createElement('path', { d: 'M5 7.5h14', ...pen }),
      createElement('path', { d: 'M9.2 7.4V5.6h5.6v1.8', ...pen }),
      createElement('path', { d: 'M7.2 7.5 8.1 19h7.8l.9-11.5', ...pen }),
      createElement('path', { d: 'M10.2 10.6v5.2', ...pen }),
      createElement('path', { d: 'M13.8 10.6v5.2', ...pen }),
    );
  }
  if (name === 'habits') {
    return svg(
      size,
      color,
      createElement('path', { d: 'M8 6.5h11', ...pen }),
      createElement('path', { d: 'M8 12h11', ...pen }),
      createElement('path', { d: 'M8 17.5h11', ...pen }),
      createElement('path', { d: 'M4.8 6.5h.2', ...pen }),
      createElement('path', { d: 'M4.8 12h.2', ...pen }),
      createElement('path', { d: 'M4.8 17.5h.2', ...pen }),
    );
  }
  if (name === 'user') {
    return svg(
      size,
      color,
      createElement('circle', { cx: 12, cy: 8.2, r: 2.8, ...pen }),
      createElement('path', { d: 'M6 18.2c.8-2.8 2.8-4.2 6-4.2s5.2 1.4 6 4.2', ...pen }),
    );
  }
  if (name === 'card') {
    return svg(
      size,
      color,
      createElement('rect', { x: 3.5, y: 6.5, width: 17, height: 11, rx: 2, ...pen }),
      createElement('path', { d: 'M3.5 10.2h17', ...pen }),
      createElement('path', { d: 'M7 14.2h4', ...pen }),
    );
  }
  return svg(
    size,
    color,
    createElement('path', { d: 'M15 18l-6-6 6-6', ...pen }),
  );
}

function leaveToProfile() {
  clearExitDraft();
  if (getSessionUserId()) {
    router.replace('/perfil' as Href);
    return;
  }
  router.replace('/' as Href);
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function DeleteAccountScreen() {
  const params = useLocalSearchParams<{ retorno?: string | string[]; preview?: string | string[]; estado?: string | string[] }>();
  const retorno = firstParam(params.retorno);
  const previewUi = areDevPreviewsAllowed() && firstParam(params.preview) === '1';
  const previewEstado = previewUi ? firstParam(params.estado) : undefined;
  const draft = readExitDraft();
  const signedIn = previewUi || getSessionUserId() !== null;
  const [reason, setReason] = useState<ExitReason | null>(draft.reason ?? (previewUi ? 'prefer_not' : null));
  const [comment, setComment] = useState(draft.comment);
  const [confirmOpen, setConfirmOpen] = useState(previewEstado === 'modal' || previewEstado === 'nao');
  const [reauth, setReauth] = useState<AccountAccess | null>(null);
  const [password, setPassword] = useState('');
  const [googleFresh, setGoogleFresh] = useState(retorno === 'google');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(() => wasDeleted() || previewEstado === 'sucesso');
  const busyRef = useRef(false);

  useEffect(() => {
    if (retorno !== 'google') {
      return;
    }
    let active = true;
    sessionSignInIsRecent()
      .then((value) => {
        if (active) {
          setGoogleFresh(value.recent);
          if (value.recent) {
            setReauth((current) => current ?? { email: value.email, password: false, google: true });
            setConfirmOpen(true);
          }
        }
      })
      .catch(() => {
        if (active) {
          setGoogleFresh(false);
        }
      });
    return () => {
      active = false;
    };
  }, [retorno]);

  function choose(next: ExitReason) {
    const value = reason === next ? null : next;
    setReason(value);
    writeExitDraft({ reason: value, comment });
  }

  function editComment(value: string) {
    const next = clipComment(value);
    setComment(next);
    writeExitDraft({ reason, comment: next });
  }

  async function runDelete(options?: { password?: string; googleFresh?: boolean }) {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setNotice('');
    const current = readExitDraft();
    try {
      const result = await deleteOwnAccount({
        reason: current.reason,
        comment: current.comment,
        password: options?.password,
        googleFresh: options?.googleFresh ?? googleFresh,
      });
      if (!result.ok) {
        if (result.needReauth && result.access) {
          setReauth(result.access);
          setConfirmOpen(true);
        }
        setNotice(result.message);
        busyRef.current = false;
        setBusy(false);
        return;
      }
      markDeleted();
      clearExitDraft();
      setConfirmOpen(false);
      setReauth(null);
      setPassword('');
      busyRef.current = false;
      setBusy(false);
      setDone(true);
    } catch {
      setNotice(deletionMessages.unknown);
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function confirmGoogle() {
    if (busyRef.current) {
      return;
    }
    setNotice('');
    markAccountDeletionReturn();
    const result = await signInWithGoogle();
    if (!result.ok) {
      setNotice(result.message);
      return;
    }
    if (result.next === 'app') {
      const recent = await sessionSignInIsRecent();
      if (recent.recent) {
        setGoogleFresh(true);
        await runDelete({ googleFresh: true });
      } else {
        setNotice('Confirme com o Google novamente. Sua conta não foi excluída.');
      }
    }
  }

  if (done) {
    return <SuccessStep />;
  }

  if (!signedIn) {
    return <PublicStep />;
  }

  return (
    <AppScreen width="narrow" showNav={false} backgroundColor={page} backdrop={<SoftHorizonGlow />}>
      <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={leaveToProfile} style={styles.backRow}>
        <Glyph name="back" size={18} color={ui.text} />
      </Pressable>

      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>
          EXCLUIR CONTA
        </Text>
        <View style={styles.trashBadge}>
          <Glyph name="trash" size={18} color={deleteRed} />
        </View>
      </View>

      <Text style={styles.lead}>
        Você pode excluir sua conta de forma definitiva. Antes de continuar, confirme se realmente deseja seguir.
      </Text>

      <View style={styles.impactCard}>
        <Text style={styles.impactCardTitle}>O QUE ACONTECE AO EXCLUIR</Text>
        {impactItems.map((item) => (
          <View key={item.icon} style={styles.impactRow}>
            <View style={styles.iconWell}>
              <Glyph name={item.icon} size={16} color={goldDeep} />
            </View>
            <Text style={styles.impactLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.reasonTitle}>QUAL O MOTIVO DA SUA SAÍDA?</Text>
      <Text style={styles.reasonHint}>Sua opinião é opcional e nos ajuda a melhorar o UTime.</Text>

      <View style={styles.reasonCard}>
        {exitReasons.map((item, index) => {
          const selected = reason === item.id;
          return (
            <View key={item.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => choose(item.id)}
                style={styles.option}>
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected ? <View style={styles.radioDot} /> : null}
                </View>
                <Text style={styles.optionLabel}>{item.label}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      {reason === 'other' ? (
        <View style={styles.noteBlock}>
          <TextInput
            value={comment}
            onChangeText={editComment}
            multiline
            textAlignVertical="top"
            placeholder="Conte-nos detalhadamente o motivo da sua decisão, se desejar."
            placeholderTextColor={ui.faint}
            style={styles.note}
          />
          <Text style={styles.counter}>
            {Array.from(comment).length} / {COMMENT_LIMIT}
          </Text>
        </View>
      ) : null}

      {notice && !confirmOpen ? <Text style={styles.notice}>{notice}</Text> : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => {
          if (!canContinueSurvey(reason, comment)) {
            return;
          }
          setNotice('');
          setConfirmOpen(true);
        }}
        style={({ pressed }) => [styles.destroy, (pressed || busy) && styles.pressed]}>
        <Text style={styles.destroyLabel}>EXCLUIR MINHA CONTA</Text>
      </Pressable>

      <Modal transparent animationType="fade" visible={confirmOpen} onRequestClose={() => !busy && setConfirmOpen(false)}>
        <View style={styles.overlay}>
          <View style={styles.dialogShell}>
            <View style={styles.dialogGlowTop} />
            <View style={styles.dialogGlowBottom} />
            <View style={styles.dialog}>
            <View style={styles.dialogIcon}>
              <Glyph name="trash" size={22} color={deleteRed} />
            </View>
            <Text style={styles.dialogTitle}>VOCÊ TEM CERTEZA?</Text>
            <Text style={styles.dialogBody}>
              Esta ação é definitiva. Ao excluir sua conta, seus dados do UTime serão apagados. Se você voltar depois,
              poderá criar uma nova conta, mas seu histórico não será recuperado. Assinaturas externas não são
              canceladas automaticamente.
            </Text>
            <View style={styles.dialogDivider} />
            <Text style={styles.dialogLegal}>
              Dados que precisem ser mantidos por obrigação legal poderão permanecer pelo prazo necessário.
            </Text>

            {reauth ? (
              <View style={styles.reauthBox}>
                <Text style={styles.reauthTitle}>CONFIRME SUA IDENTIDADE</Text>
                <Text style={styles.reauthBody}>
                  Sua sessão atual não atende ao requisito de segurança para excluir a conta. Confirme abaixo — só
                  nesta situação excepcional.
                </Text>
                {reauth.password ? (
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    editable={!busy}
                    textContentType="password"
                    autoComplete="current-password"
                    placeholder="Senha da conta"
                    placeholderTextColor={ui.faint}
                    style={styles.input}
                  />
                ) : null}
                {reauth.google && !reauth.password ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={confirmGoogle}
                    style={({ pressed }) => [styles.secondary, pressed && styles.pressed, busy && styles.pressed]}>
                    <Text style={styles.secondaryLabel}>{googleFresh ? 'GOOGLE CONFIRMADO' : 'CONFIRMAR COM GOOGLE'}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <View style={styles.dialogActions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  setConfirmOpen(false);
                  setNotice('');
                  setReauth(null);
                  setPassword('');
                }}
                style={({ pressed }) => [styles.modalCancel, pressed && styles.pressed]}>
                <Text style={styles.modalCancelLabel}>NÃO, VOLTAR</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  if (reauth?.password) {
                    void runDelete({ password });
                    return;
                  }
                  if (reauth?.google && !reauth.password) {
                    if (googleFresh) {
                      void runDelete({ googleFresh: true });
                      return;
                    }
                    void confirmGoogle();
                    return;
                  }
                  void runDelete();
                }}
                style={({ pressed }) => [styles.modalDestroy, (pressed || busy) && styles.pressed]}>
                <Text style={styles.modalDestroyLabel}>{busy ? 'EXCLUINDO…' : 'SIM, EXCLUIR'}</Text>
              </Pressable>
            </View>
            </View>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

function SuccessStep() {
  return (
    <AppScreen width="narrow" showNav={false} backgroundColor={page} backdrop={<SoftHorizonGlow />}>
      <View style={styles.successHero}>
        <View style={styles.trashBadgeLarge}>
          <Glyph name="trash" size={28} color={deleteRed} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          CONTA EXCLUÍDA
        </Text>
        <Text style={[styles.lead, styles.successLead]}>
          Sua conta e os dados associados foram removidos. Você pode criar uma nova conta com o mesmo e-mail quando
          quiser — ela começa do zero, como Free.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          clearDeletedFlag();
          clearExitDraft();
          router.replace('/' as Href);
        }}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
        <Text style={styles.primaryLabel}>VOLTAR AO INÍCIO</Text>
      </Pressable>
    </AppScreen>
  );
}

function PublicStep() {
  return (
    <AppScreen width="narrow" showNav={false} backgroundColor={page} backdrop={<SoftHorizonGlow />}>
      <Text style={styles.eyebrow}>UTIME</Text>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={styles.title}>
          EXCLUIR CONTA
        </Text>
        <View style={styles.trashBadge}>
          <Glyph name="trash" size={18} color={deleteRed} />
        </View>
      </View>
      <Text style={styles.lead}>
        Esta página permanente permite solicitar a exclusão da sua conta, mesmo sem o aplicativo instalado. O endereço
        é https://utime.app.br/excluir-conta.
      </Text>
      <View style={styles.impactCard}>
        <Text style={styles.impactCardTitle}>O QUE ACONTECE AO EXCLUIR</Text>
        {impactItems.map((item) => (
          <View key={item.icon} style={styles.impactRow}>
            <View style={styles.iconWell}>
              <Glyph name={item.icon} size={16} color={goldDeep} />
            </View>
            <Text style={styles.impactLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.lead}>
        Depois de entrar, você pode informar um motivo ou seguir sem responder. Em seguida confirma a exclusão
        definitiva. Não é preciso falar com o suporte.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/entrar?retorno=excluir' as Href)}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
        <Text style={styles.primaryLabel}>ENTRAR PARA EXCLUIR</Text>
      </Pressable>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  glowFrame: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  glowOrb: {
    position: 'absolute',
    top: -48,
    right: -36,
    width: 240,
    height: 200,
    borderRadius: 120,
    backgroundColor: 'rgba(224, 138, 40, 0.14)',
  },
  glowArc: {
    position: 'absolute',
    top: -130,
    right: -90,
    width: 320,
    height: 220,
    borderRadius: 160,
    borderWidth: 1,
    borderColor: 'rgba(232, 201, 155, 0.18)',
    backgroundColor: 'rgba(232, 201, 155, 0.06)',
  },
  glowWash: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 180,
    height: 160,
    backgroundColor: 'rgba(232, 201, 155, 0.05)',
  },
  backRow: {
    alignSelf: 'flex-start',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  eyebrow: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 12,
    letterSpacing: 2.6,
    textTransform: 'uppercase',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  title: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  trashBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(196, 86, 86, 0.7)',
    backgroundColor: deleteRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trashBadgeLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(196, 86, 86, 0.7)',
    backgroundColor: deleteRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  lead: {
    marginTop: 14,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 15,
    lineHeight: 22,
  },
  successLead: {
    textAlign: 'center',
    maxWidth: 360,
  },
  impactCard: {
    marginTop: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: goldLine,
    backgroundColor: 'rgba(12, 11, 10, 0.88)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  impactCardTitle: {
    marginBottom: 12,
    color: gold,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  impactRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  iconWell: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: goldLine,
    backgroundColor: 'rgba(232, 201, 155, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  impactLabel: {
    flex: 1,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
  },
  reasonTitle: {
    marginTop: 26,
    color: ui.muted,
    fontFamily: fonts.display,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  reasonHint: {
    marginTop: 6,
    color: ui.faint,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 18,
  },
  reasonCard: {
    marginTop: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: goldFaint,
    backgroundColor: 'rgba(14, 13, 12, 0.55)',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    backgroundColor: ui.lineSoft,
  },
  option: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  radio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: goldDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: {
    borderColor: gold,
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: gold,
  },
  optionLabel: {
    flex: 1,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
  },
  noteBlock: {
    marginTop: 14,
  },
  note: {
    minHeight: 120,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: goldFaint,
    backgroundColor: 'rgba(17, 18, 20, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 15,
    lineHeight: 22,
  },
  counter: {
    marginTop: 6,
    color: ui.faint,
    fontFamily: fonts.text,
    fontSize: 12,
    textAlign: 'right',
  },
  input: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: goldSoft,
    backgroundColor: 'rgba(17, 18, 20, 0.72)',
    paddingHorizontal: 14,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 16,
  },
  primary: {
    marginTop: 22,
    minHeight: 52,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: goldLine,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryLabel: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 14,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  secondary: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: goldLine,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryLabel: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  destroy: {
    marginTop: 28,
    marginBottom: 24,
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: deleteRed,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  destroyLabel: {
    color: '#1A0C0C',
    fontFamily: fonts.display,
    fontSize: 15,
    letterSpacing: 1.1,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  notice: {
    marginTop: 14,
    color: deleteRed,
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  dialogShell: {
    width: '100%',
    maxWidth: 420,
    position: 'relative',
  },
  dialogGlowTop: {
    position: 'absolute',
    top: -14,
    left: '12%',
    right: '12%',
    height: 28,
    borderRadius: 999,
    backgroundColor: 'rgba(232, 201, 155, 0.16)',
    zIndex: 0,
  },
  dialogGlowBottom: {
    position: 'absolute',
    bottom: -14,
    left: '12%',
    right: '12%',
    height: 28,
    borderRadius: 999,
    backgroundColor: 'rgba(232, 201, 155, 0.12)',
    zIndex: 0,
  },
  dialog: {
    width: '100%',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: goldLine,
    backgroundColor: '#100E0C',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 22,
    alignItems: 'center',
    overflow: 'hidden',
    zIndex: 1,
  },
  dialogIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: 'rgba(196, 86, 86, 0.75)',
    backgroundColor: deleteRedSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  dialogTitle: {
    color: ui.text,
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  dialogBody: {
    marginTop: 14,
    color: ui.text,
    fontFamily: fonts.text,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  dialogDivider: {
    marginTop: 16,
    marginBottom: 2,
    width: '72%',
    height: 1,
    backgroundColor: goldLine,
  },
  dialogLegal: {
    marginTop: 12,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  reauthBox: {
    marginTop: 16,
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: goldSoft,
    backgroundColor: 'rgba(17, 18, 20, 0.72)',
    padding: 14,
  },
  reauthTitle: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  reauthBody: {
    marginTop: 8,
    color: ui.muted,
    fontFamily: fonts.text,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  dialogActions: {
    marginTop: 20,
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },
  modalCancel: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modalCancelLabel: {
    color: gold,
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  modalDestroy: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: deleteRed,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modalDestroyLabel: {
    color: '#1A0C0C',
    fontFamily: fonts.display,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  successHero: {
    alignItems: 'center',
    paddingTop: 40,
  },
  pressed: {
    opacity: 0.72,
  },
  nativeGlyph: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
