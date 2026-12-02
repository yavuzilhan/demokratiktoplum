import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShieldCheck,
  Mail,
  Smartphone,
  Fingerprint,
  CheckCircle2,
  Lock,
  AlertCircle,
  LogOut,
  ArrowRight,
  KeyRound,
  RefreshCw,
  ChevronDown,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  updateProfile,
  signOut,
  reload,
  RecaptchaVerifier,
  linkWithPhoneNumber,
  PhoneAuthProvider,
  updatePhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { auth, googleProvider, appleProvider } from '../firebase';
import { AppSettings, CitizenProfile, VerificationTier } from '../types';
import { DEFAULT_APP_SETTINGS } from '../data/defaultSettings';
import {
  validateTCKN,
  hashTCKN,
  formatHashPreview,
  maskIP,
  maskPhoneNumber,
  SAMPLE_VALID_TCKNS,
  TIER_META,
  getDynamicTierDetails,
} from '../utils/tcknValidator';
import {
  checkAndRegisterDeviceQuota,
  claimTcknSha256Hash,
  loadUserProfileFromFirestore,
  syncUserProfileToFirestore,
} from '../services/firestoreService';

interface VerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  citizen: CitizenProfile;
  userVoteCount: number;
  appSettings?: AppSettings;
  maxTier2PerDevice?: number;
  initialStep?: VerificationTier;
  initialAuthMode?: 'login' | 'register';
  onSaveProfile: (profile: CitizenProfile, upgradeNote?: string) => void;
  onSignOut?: () => Promise<void> | void;
}

export const VerificationModal: React.FC<VerificationModalProps> = ({
  isOpen,
  onClose,
  citizen,
  userVoteCount,
  appSettings = DEFAULT_APP_SETTINGS,
  maxTier2PerDevice,
  initialStep,
  initialAuthMode,
  onSaveProfile,
  onSignOut,
}) => {
  const effectiveTier2Max = Math.max(
    1,
    appSettings.tier2MaxAccountsPerDevice || maxTier2PerDevice || 3
  );
  const tier1Details = getDynamicTierDetails(1, appSettings);
  const tier2Details = getDynamicTierDetails(2, appSettings);
  const tier3Details = getDynamicTierDetails(3, appSettings);
  const tier4Details = getDynamicTierDetails(4, appSettings);
  const [activeStep, setActiveStep] = useState<VerificationTier>(initialStep ?? citizen.tier);

  // Step 2: Email Auth state (defaults to 'login' so user explicitly selects 'Yeni Üyelik' if needed)
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialAuthMode ?? 'login');
  const [fullNameInput, setFullNameInput] = useState(
    citizen.uid && citizen.fullName !== 'Misafir Katılımcı' ? citizen.fullName : ''
  );
  const [emailInput, setEmailInput] = useState(citizen.uid ? citizen.email || '' : '');
  const [passwordInput, setPasswordInput] = useState('');
  const [emailVerificationSent, setEmailVerificationSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Step 3: Real Phone SMS Auth state (Firebase Phone Auth + invisible reCAPTCHA)
  const [phoneInput, setPhoneInput] = useState('');
  const [sentPhoneE164, setSentPhoneE164] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [smsResendCooldown, setSmsResendCooldown] = useState(0);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);
  const phoneVerificationIdRef = useRef<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  // Step 4: TCKN SHA-256 state (raw TCKN kept ONLY in transient input state, wiped immediately after hashing)
  const [tcknInput, setTcknInput] = useState('');
  const [legalAccepted, setLegalAccepted] = useState(true);
  const [computedHashPreview, setComputedHashPreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showStepDetails, setShowStepDetails] = useState(false);

  const clearRecaptcha = () => {
    try {
      recaptchaRef.current?.clear();
    } catch {
      // ignore cleanup errors
    }
    recaptchaRef.current = null;
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  const resetPhoneFlow = () => {
    setOtpSent(false);
    setOtpInput('');
    setSentPhoneE164('');
    setSmsResendCooldown(0);
    confirmationResultRef.current = null;
    phoneVerificationIdRef.current = null;
    clearRecaptcha();
  };

  const clearTransientFormState = () => {
    setFullNameInput('');
    setEmailInput('');
    setPasswordInput('');
    setEmailVerificationSent(false);
    setResendCooldown(0);
    setPhoneInput('');
    resetPhoneFlow();
    setTcknInput('');
    setComputedHashPreview(null);
    setError(null);
    setInfoMsg(null);
  };

  // Wipe all leftover form state immediately whenever user signs out (returns to guest)
  useEffect(() => {
    if (!citizen.uid && citizen.authProvider === 'guest') {
      clearTransientFormState();
    }
  }, [citizen.uid, citizen.authProvider]);

  useEffect(() => {
    if (isOpen) {
      setActiveStep(initialStep ?? citizen.tier);
      setAuthMode(initialAuthMode ?? 'login');
      setShowStepDetails(false);
      setError(null);
      setInfoMsg(null);
      setPasswordInput('');
      setPhoneInput('');
      resetPhoneFlow();
      setTcknInput('');
      setComputedHashPreview(null);

      const hasSignedInSession = Boolean(citizen.uid && citizen.authProvider !== 'guest');
      setFullNameInput(
        hasSignedInSession && citizen.fullName !== 'Misafir Katılımcı' ? citizen.fullName : ''
      );
      setEmailInput(hasSignedInSession ? citizen.email || '' : '');

      if (
        (auth.currentUser && !auth.currentUser.emailVerified) ||
        (hasSignedInSession && !citizen.emailVerified)
      ) {
        setEmailVerificationSent(true);
      } else {
        setEmailVerificationSent(false);
      }
    } else {
      clearRecaptcha();
    }
  }, [
    isOpen,
    initialStep,
    initialAuthMode,
    citizen.tier,
    citizen.uid,
    citizen.authProvider,
    citizen.fullName,
    citizen.email,
    citizen.emailVerified,
  ]);

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (smsResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setSmsResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [smsResendCooldown]);

  if (!isOpen) return null;

  const mapFirebaseAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'Bu e-posta adresi zaten kayıtlı. Lütfen "Giriş Yap" sekmesini kullanın.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'E-posta veya parola hatalı. Bilgilerinizi kontrol edin.';
    }
    if (code === 'auth/weak-password') {
      return 'Parola en az 6 karakter uzunluğunda olmalıdır.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Giriş penceresi kapatıldı. Tekrar deneyebilirsiniz.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Çok fazla doğrulama e-postası veya giriş denemesi yapıldı. Lütfen 1–2 dakika bekleyip tekrar deneyin.';
    }
    if (code === 'auth/unauthorized-domain' || code === 'auth/unauthorized-continue-uri') {
      return 'Bu alan adı sistemin yetkili giriş alan adları listesinde henüz tanımlı değil. Alan adını sistem güvenlik ayarlarına ekleyerek bu sorunu çözebilirsiniz.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Bu doğrulama yöntemi (SMS / giriş sağlayıcısı) sistem ayarlarında henüz etkinleştirilmemiş.';
    }
    if (code === 'auth/billing-not-enabled') {
      return 'SMS gönderimi için sistem tarafında SMS faturalandırma / kota planının etkinleştirilmesi gerekiyor.';
    }
    if (code === 'auth/invalid-phone-number' || code === 'auth/missing-phone-number') {
      return 'Geçersiz cep telefonu numarası. Lütfen 5XX XXX XX XX veya +90 5XX XXX XX XX biçiminde girin.';
    }
    if (code === 'auth/invalid-verification-code') {
      return 'Girilen 6 haneli SMS doğrulama kodu geçersiz. Lütfen kontrol edip tekrar deneyin.';
    }
    if (code === 'auth/code-expired' || code === 'auth/session-expired') {
      return 'Doğrulama kodunun süresi doldu. Lütfen yeni bir SMS kodu isteyin.';
    }
    if (
      code === 'auth/credential-already-in-use' ||
      code === 'auth/account-exists-with-different-credential'
    ) {
      return 'Bu cep telefonu numarası başka bir kullanıcı hesabına zaten bağlı.';
    }
    if (code === 'auth/provider-already-linked') {
      return 'Bu hesaba zaten doğrulanmış bir telefon numarası bağlı.';
    }
    if (code === 'auth/quota-exceeded') {
      return 'Günlük SMS gönderim kotası doldu. Lütfen daha sonra tekrar deneyin.';
    }
    if (code === 'auth/captcha-check-failed' || code === 'auth/missing-client-identifier') {
      return 'Güvenlik doğrulaması (reCAPTCHA) tamamlanamadı. Sayfayı yenileyip tekrar deneyin.';
    }
    if (code === 'auth/requires-recent-login') {
      return 'Güvenlik gereği telefon numaranızı doğrulamak için çıkış yapıp yeniden giriş yapmanız gerekiyor.';
    }
    return 'Kimlik doğrulama işlemi tamamlanamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.';
  };

  const completeTier2Upgrade = async (
    uid: string,
    name: string,
    email: string,
    emailVerified: boolean,
    provider: 'email' | 'google' | 'apple'
  ) => {
    const quota = await checkAndRegisterDeviceQuota(
      citizen.ip,
      citizen.deviceFingerprint,
      2,
      uid,
      effectiveTier2Max
    );
    if (!quota.allowed) {
      setError(quota.message);
      return;
    }

    const remoteProfile = await loadUserProfileFromFirestore(uid);
    const isAdminFromDb = remoteProfile?.admin === true;

    const remoteTier = (remoteProfile?.tier as VerificationTier) || 1;
    const phoneVerified = Boolean(remoteProfile?.phoneVerified || citizen.phoneVerified);
    const tcknVerified = Boolean(remoteProfile?.tcknVerified || citizen.tcknVerified);
    const baseTier: VerificationTier = tcknVerified
      ? 4
      : phoneVerified
      ? 3
      : emailVerified
      ? 2
      : 1;
    const nextTier = Math.max(baseTier, remoteTier) as VerificationTier;

    const updated: CitizenProfile = {
      ...citizen,
      uid,
      fullName: remoteProfile?.fullName || name || email.split('@')[0] || 'Kayıtlı Üye',
      email,
      emailVerified,
      phoneMasked: remoteProfile?.phoneMasked || citizen.phoneMasked,
      phoneVerified,
      tcknHash: remoteProfile?.tcknHash || citizen.tcknHash,
      tcknVerified,
      authProvider: provider,
      isAdmin: isAdminFromDb,
      tier: nextTier,
      isVerified: nextTier === 4,
    };

    // Mevcut kullanıcı yalnızca giriş yaptıysa ve profilinde yeni bir doğrulama değişikliği yoksa gereksiz yazma yapma
    const needsFirestoreSync =
      !remoteProfile ||
      remoteProfile.emailVerified !== updated.emailVerified ||
      remoteProfile.tier !== updated.tier ||
      remoteProfile.fullName !== updated.fullName;

    if (needsFirestoreSync) {
      await syncUserProfileToFirestore(updated);
    }
    onSaveProfile(
      updated,
      emailVerified
        ? tier2Details.upgradeNote
        : 'Hesap oluşturuldu. E-posta doğrulama bağlantısı gönderildi.'
    );

    if (emailVerified) {
      setInfoMsg(
        `${tier2Details.upgradeNote} (${quota.usedCount}/${effectiveTier2Max} cihaz kotası). Dilerseniz Seviye 3 Telefon doğrulamasına geçebilirsiniz.`
      );
      setActiveStep(3);
    } else {
      setEmailVerificationSent(true);
      setInfoMsg(
        'Doğrulama bağlantısı e-posta adresinize gönderildi. Bağlantıya tıkladıktan sonra "Doğrulamayı Kontrol Et" butonuna basın.'
      );
    }
  };

  // Provider Sign-In (Google / Apple)
  const handleProviderSignIn = async (providerType: 'google' | 'apple') => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const provider = providerType === 'google' ? googleProvider : appleProvider;
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;
      await completeTier2Upgrade(
        user.uid,
        user.displayName || fullNameInput || user.email?.split('@')[0] || 'Kayıtlı Üye',
        user.email || '',
        user.emailVerified || providerType === 'google' || providerType === 'apple',
        providerType
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Email & Password Auth
  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!emailInput.trim() || !passwordInput.trim()) {
      setError('Lütfen e-posta adresinizi ve parolanızı girin.');
      return;
    }

    setLoading(true);
    try {
      if (authMode === 'register') {
        if (fullNameInput.trim().length < 3) {
          setError('Lütfen geçerli bir Ad Soyad girin.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
        await updateProfile(cred.user, { displayName: fullNameInput.trim() });
        auth.languageCode = 'tr';
        await sendEmailVerification(cred.user);
        setResendCooldown(60);
        await completeTier2Upgrade(
          cred.user.uid,
          fullNameInput.trim(),
          cred.user.email || emailInput.trim(),
          cred.user.emailVerified,
          'email'
        );
      } else {
        const cred = await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
        if (!cred.user.emailVerified) {
          setEmailVerificationSent(true);
        }
        await completeTier2Upgrade(
          cred.user.uid,
          cred.user.displayName || fullNameInput.trim() || emailInput.split('@')[0],
          cred.user.email || emailInput.trim(),
          cred.user.emailVerified,
          'email'
        );
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Resend Firebase email verification link explicitly
  const handleResendVerificationEmail = async () => {
    setError(null);
    setInfoMsg(null);
    if (!auth.currentUser) {
      setError('Doğrulama bağlantısını tekrar göndermek için önce e-posta hesabınızla giriş yapın.');
      return;
    }
    if (resendCooldown > 0) return;

    setLoading(true);
    try {
      auth.languageCode = 'tr';
      await sendEmailVerification(auth.currentUser);
      setEmailVerificationSent(true);
      setResendCooldown(60);
      setInfoMsg(
        `Doğrulama bağlantısı ${auth.currentUser.email} adresine tekrar gönderildi. Gelen kutusu ile birlikte Spam / Gereksiz klasörünü de kontrol edin.`
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Re-check Firebase email verification status
  const handleCheckEmailVerified = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (auth.currentUser) {
        await reload(auth.currentUser);
        if (auth.currentUser.emailVerified) {
          setEmailVerificationSent(false);
          await completeTier2Upgrade(
            auth.currentUser.uid,
            auth.currentUser.displayName || citizen.fullName,
            auth.currentUser.email || citizen.email || '',
            true,
            'email'
          );
          return;
        }
      }
      setError(
        'E-posta adresiniz henüz doğrulanmamış görünüyor. Gelen kutunuzdaki veya Spam / Gereksiz klasöründeki doğrulama bağlantısına tıklayıp tekrar deneyin.'
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const normalizePhoneToE164 = (raw: string): string | null => {
    const trimmed = raw.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (trimmed.startsWith('+') && digits.length >= 10 && digits.length <= 15) {
      return `+${digits}`;
    }
    if (digits.startsWith('90') && digits.length === 12 && digits[2] === '5') {
      return `+${digits}`;
    }
    if (digits.startsWith('0') && digits.length === 11 && digits[1] === '5') {
      return `+90${digits.slice(1)}`;
    }
    if (digits.startsWith('5') && digits.length === 10) {
      return `+90${digits}`;
    }
    return null;
  };

  // Step 3: Send Real SMS OTP via Phone Authentication + Invisible reCAPTCHA
  const sendSmsVerificationCode = async (rawPhone: string) => {
    setError(null);
    setInfoMsg(null);

    if (citizen.tier < 2 || !auth.currentUser) {
      setError('Telefon doğrulamasından önce Seviye 2 (E-posta) oturumunuzu tamamlamalısınız.');
      setActiveStep(2);
      return;
    }

    const e164Phone = normalizePhoneToE164(rawPhone);
    if (!e164Phone) {
      setError('Lütfen geçerli bir cep telefonu numarası girin (ör. 5XX XXX XX XX).');
      return;
    }

    if (!recaptchaContainerRef.current) {
      setError('Güvenlik doğrulama bileşeni başlatılamadı. Pencereyi kapatıp tekrar açın.');
      return;
    }

    setLoading(true);
    try {
      auth.languageCode = 'tr';
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: 'invisible',
      });
      recaptchaRef.current = verifier;

      if (auth.currentUser.phoneNumber) {
        const provider = new PhoneAuthProvider(auth);
        const verificationId = await provider.verifyPhoneNumber(e164Phone, verifier);
        phoneVerificationIdRef.current = verificationId;
        confirmationResultRef.current = null;
      } else {
        const confirmation = await linkWithPhoneNumber(auth.currentUser, e164Phone, verifier);
        confirmationResultRef.current = confirmation;
        phoneVerificationIdRef.current = null;
      }

      setSentPhoneE164(e164Phone);
      setOtpSent(true);
      setOtpInput('');
      setSmsResendCooldown(60);
      setInfoMsg(
        `6 haneli doğrulama kodu ${maskPhoneNumber(e164Phone)} numarasına SMS olarak gönderildi.`
      );
    } catch (err) {
      clearRecaptcha();
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendSmsVerificationCode(phoneInput);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const code = otpInput.trim();
    if (!/^\d{6}$/.test(code)) {
      setError('Lütfen SMS ile gelen 6 haneli doğrulama kodunu eksiksiz girin.');
      return;
    }

    if (!auth.currentUser) {
      setError('Oturumunuz zaman aşımına uğradı. Lütfen tekrar giriş yapın.');
      setActiveStep(2);
      return;
    }

    if (!confirmationResultRef.current && !phoneVerificationIdRef.current) {
      setError('Doğrulama oturumu bulunamadı. Lütfen yeni bir SMS kodu isteyin.');
      resetPhoneFlow();
      return;
    }

    setLoading(true);
    try {
      if (confirmationResultRef.current) {
        await confirmationResultRef.current.confirm(code);
      } else if (phoneVerificationIdRef.current) {
        const credential = PhoneAuthProvider.credential(phoneVerificationIdRef.current, code);
        await updatePhoneNumber(auth.currentUser, credential);
      }

      const verifiedPhone = sentPhoneE164 || auth.currentUser.phoneNumber || phoneInput;
      const nextTier: VerificationTier = Math.max(citizen.tier, 3) as VerificationTier;
      const updated: CitizenProfile = {
        ...citizen,
        phoneMasked: maskPhoneNumber(verifiedPhone),
        phoneVerified: true,
        tier: nextTier,
        isVerified: nextTier === 4,
      };
      await syncUserProfileToFirestore(updated);
      onSaveProfile(updated, tier3Details.upgradeNote);
      resetPhoneFlow();
      setInfoMsg(tier3Details.upgradeNote);
      setActiveStep(4);
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 4: TCKN Algorithmic Validation + One-Way SHA-256 Hashing (ZERO Plaintext Storage)
  const handleVerifyTckn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (citizen.tier < 3) {
      setError('T.C. Kimlik doğrulaması için önce Seviye 2 (E-posta) ve Seviye 3 (Telefon) adımlarını tamamlamalısınız.');
      setActiveStep(citizen.tier < 2 ? 2 : 3);
      return;
    }

    if (!legalAccepted) {
      setError('Devam etmek için SHA-256 özetleme ve gizlilik aydınlatmasını onaylayın.');
      return;
    }

    const validation = validateTCKN(tcknInput);
    if (!validation.isValid) {
      setError(validation.message);
      return;
    }

    setLoading(true);
    try {
      // 1. Compute one-way SHA-256 hash in browser memory
      const sha256Hash = await hashTCKN(tcknInput);

      // 2. Immediately erase plaintext TCKN from component memory
      setTcknInput('');

      // 3. Enforce global uniqueness via SHA-256 hash ONLY
      const uidKey = citizen.uid || `local-${citizen.deviceFingerprint}`;
      const claim = await claimTcknSha256Hash(sha256Hash, uidKey);
      if (!claim.ok) {
        setError(claim.message);
        setLoading(false);
        return;
      }

      const preview = formatHashPreview(sha256Hash);
      setComputedHashPreview(preview);

      const updated: CitizenProfile = {
        ...citizen,
        tcknHash: sha256Hash,
        tcknVerified: true,
        tier: 4,
        isVerified: true,
        verifiedAt: new Date().toISOString(),
      };

      await syncUserProfileToFirestore(updated);
      onSaveProfile(updated, tier4Details.upgradeNote);
      setInfoMsg(
        `Doğrulama tamamlandı! Ham T.C. Kimlik Numaranız bellekten silindi; yalnızca geri döndürülemez SHA-256 özeti (${preview}) kaydedildi.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    clearTransientFormState();
    setAuthMode('login');
    setActiveStep(2);

    if (onSignOut) {
      await onSignOut();
      return;
    }

    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    const guestProfile: CitizenProfile = {
      isVerified: false,
      tier: 1,
      fullName: 'Misafir Katılımcı',
      emailVerified: false,
      phoneVerified: false,
      tcknVerified: false,
      authProvider: 'guest',
      isAdmin: false,
      ip: citizen.ip,
      deviceFingerprint: citizen.deviceFingerprint,
    };
    onSaveProfile(guestProfile, 'Oturum kapatıldı; Misafir (Seviye 1) moduna geçildi.');
  };

  const steps: { tier: VerificationTier; title: string; subtitle: string; icon: React.ReactNode }[] = [
    { tier: 1, title: 'Seviye 1', subtitle: 'Misafir', icon: <Lock className="w-3.5 h-3.5" /> },
    { tier: 2, title: 'Seviye 2', subtitle: 'E-posta', icon: <Mail className="w-3.5 h-3.5" /> },
    { tier: 3, title: 'Seviye 3', subtitle: 'Telefon', icon: <Smartphone className="w-3.5 h-3.5" /> },
    { tier: 4, title: 'Seviye 4', subtitle: 'TCKN SHA-256', icon: <Fingerprint className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/55 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-modal-title"
    >
      <div className="relative w-full max-w-2xl bg-[var(--color-surface)] border border-[var(--color-border)] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[94dvh] sm:max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--color-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-secondary)',
                color: 'var(--color-accent-secondary-text)',
              }}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="verification-modal-title"
                className="font-heading font-semibold text-base sm:text-lg text-[var(--color-text-primary)] leading-snug truncate"
              >
                Kimlik ve Güven Doğrulaması
              </h2>
              <p className="text-[11.5px] sm:text-xs text-[var(--color-text-muted)] leading-snug">
                Mevcut Düzey:{' '}
                <strong className="text-[var(--color-text-primary)]">
                  {TIER_META[citizen.tier].shortLabel}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)] cursor-pointer shrink-0"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Step Progress Bar (Full-height square tabs with gradient active state) */}
        <div className="bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)] grid grid-cols-4 divide-x divide-[var(--color-border)] shrink-0">
          {steps.map((s) => {
            const isCompleted = citizen.tier >= s.tier;
            const isCurrentTier = citizen.tier === s.tier;
            const isSelected = activeStep === s.tier;
            return (
              <button
                key={s.tier}
                type="button"
                onClick={() => {
                  setActiveStep(s.tier);
                  setShowStepDetails(false);
                  setError(null);
                  setInfoMsg(null);
                }}
                style={
                  isSelected
                    ? {
                        background:
                          'linear-gradient(135deg, var(--color-accent-secondary) 0%, var(--color-accent) 100%)',
                      }
                    : undefined
                }
                className={`relative h-full w-full rounded-none px-2 sm:px-4 py-2.5 sm:py-3.5 text-left transition-all cursor-pointer flex flex-col justify-center min-w-0 ${
                  isSelected
                    ? ''
                    : 'bg-transparent hover:bg-[var(--color-surface)]/70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] sm:text-[11.5px] font-bold"
                    style={{
                      color: isSelected
                        ? 'var(--color-accent-secondary-text)'
                        : isCompleted
                        ? 'var(--color-accent-secondary-text)'
                        : 'var(--color-text-muted)',
                    }}
                  >
                    {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : s.icon}
                    <span className="sm:hidden">S{s.tier}</span>
                    <span className="hidden sm:inline">{s.title}</span>
                  </span>
                  {isCurrentTier && (
                    <span
                      className="hidden sm:inline-block text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        color: 'var(--color-accent-secondary-text)',
                      }}
                    >
                      Aktif
                    </span>
                  )}
                </div>
                <div
                  className={`text-[10px] sm:text-[11px] truncate mt-0.5 ${
                    isSelected
                      ? 'font-semibold text-[var(--color-text-primary)]'
                      : 'font-medium text-[var(--color-text-secondary)]'
                  }`}
                >
                  {s.subtitle}
                </div>
                {isSelected && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2.5px]"
                    style={{
                      background:
                        'linear-gradient(90deg, var(--color-accent-secondary-solid), var(--color-accent-solid))',
                    }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 flex-1">
          {error && (
            <div
              className="p-3.5 rounded-xl text-xs font-medium flex items-start gap-2.5 border"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-vote-reject) 12%, transparent)',
                borderColor: 'color-mix(in srgb, var(--color-vote-reject) 32%, transparent)',
                color: 'var(--color-vote-reject-text)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div
              className="p-3.5 rounded-xl text-xs font-medium flex items-start gap-2.5 border"
              style={{
                backgroundColor: 'var(--color-accent-secondary)',
                borderColor: 'var(--color-accent-secondary-border)',
                color: 'var(--color-accent-secondary-text)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* STEP 1: GUEST — Minimal status + clear Step 2 guidance + collapsible technical details */}
          {activeStep === 1 && (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 space-y-3">
                <div className="space-y-1.5">
                  <h3 className="font-heading font-semibold text-base text-[var(--color-text-primary)]">
                    {citizen.tier === 1
                      ? 'Şu an Misafir (Seviye 1) olarak devam ediyorsunuz'
                      : 'Seviye 1 · Misafir Oturumu Tamamlandı'}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[var(--color-text-secondary)] leading-relaxed">
                    {citizen.tier === 1
                      ? 'Misafir olarak maddelere oy verebilirsiniz. Seviye 2’ye geçmek için e-posta, Google veya Apple hesabınızla giriş yapmanız yeterlidir.'
                      : 'Kayıtlı hesabınız aktif olduğu için Seviye 1’in üzerindeki doğrulama yetkilerini kullanıyorsunuz.'}
                  </p>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep(2);
                      setShowStepDetails(false);
                    }}
                    className="memleket-btn-decision w-full sm:w-auto justify-center px-4 min-h-[42px] sm:min-h-0 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>
                      {citizen.tier === 1
                        ? 'Seviye 2 · Giriş Yap / Üye Ol'
                        : 'Seviye 2’yi Görüntüle'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Collapsible Technical Details & Permission Grid */}
              <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStepDetails((prev) => !prev)}
                  aria-expanded={showStepDetails}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-text-primary) 9%, var(--color-surface))',
                  }}
                >
                  <span>Teknik Detaylar ve Seviye Yetki Tablosu</span>
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--color-text-primary) 10%, transparent)',
                    }}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showStepDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {showStepDetails && (
                  <div className="p-4 pt-3 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                      <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                        <div className="font-sans text-[11px] text-[var(--color-text-muted)] mb-1">
                          Maskelenmiş IP Adresi
                        </div>
                        <div className="font-semibold text-[var(--color-text-primary)]">
                          {maskIP(citizen.ip)}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                        <div className="font-sans text-[11px] text-[var(--color-text-muted)] mb-1">
                          Cihaz / MAC Parmak İzi
                        </div>
                        <div className="font-semibold text-[var(--color-text-primary)] truncate">
                          {citizen.deviceFingerprint}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-x-auto">
                      <table className="w-full text-[11px] sm:text-xs">
                        <thead className="bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]">
                          <tr>
                            <th className="text-left px-2.5 sm:px-3 py-2 font-semibold w-12 whitespace-nowrap">
                              Seviye
                            </th>
                            <th className="text-left px-2.5 sm:px-3 py-2 font-semibold">
                              IP + MAC Kuralı
                            </th>
                            <th className="text-left px-2.5 sm:px-3 py-2 font-semibold">
                              Katılım Yetkisi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-secondary)]">
                          {[tier1Details, tier2Details, tier3Details, tier4Details].map((row) => (
                            <tr key={row.tier}>
                              <td className="px-2.5 sm:px-3 py-2 font-bold text-[var(--color-text-primary)] whitespace-nowrap">
                                S{row.tier}
                              </td>
                              <td className="px-2.5 sm:px-3 py-2">{row.ipRuleShort}</td>
                              <td className="px-2.5 sm:px-3 py-2">{row.tablePermission}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Aktif Katılım ve Anti-Spam Kuralları (Yönetim Ayarlarından Dinamik) */}
                    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 space-y-2">
                      <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                        Aktif Katılım ve Anti-Spam Limitleri
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--color-text-secondary)]">
                        <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)]/70">
                          <span className="text-[var(--color-text-muted)] block text-[10.5px]">
                            Oy Değiştirme Limiti
                          </span>
                          <strong className="text-[var(--color-text-primary)]">
                            Günde {appSettings.maxVoteChangesPerDay} kez
                          </strong>{' '}
                          (madde / anket başına)
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)]/70">
                          <span className="text-[var(--color-text-muted)] block text-[10.5px]">
                            Görüş &amp; Düzenleme (S{appSettings.minTierToComment}+)
                          </span>
                          <strong className="text-[var(--color-text-primary)]">
                            Günde {appSettings.maxDailyCommentsPerUser} katkı
                          </strong>{' '}
                          · {appSettings.maxCommentEditsPerDay} düzenleme
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)]/70">
                          <span className="text-[var(--color-text-muted)] block text-[10.5px]">
                            Yeni Öneri / Anket (S{appSettings.minTierToPropose}+)
                          </span>
                          <strong className="text-[var(--color-text-primary)]">
                            Günde {appSettings.maxDailyProposalsPerUser} kayıt
                          </strong>{' '}
                          · {appSettings.requireAdminModeration ? 'Yönetici onaylı' : 'Düzenlemeler anında'}
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--color-surface-subtle)]/70">
                          <span className="text-[var(--color-text-muted)] block text-[10.5px]">
                            Anti-Spam Koruması
                          </span>
                          <strong className="text-[var(--color-text-primary)]">
                            {appSettings.actionCooldownSeconds > 0
                              ? `${appSettings.actionCooldownSeconds} sn bekleme`
                              : 'Bekleme süresi yok'}
                          </strong>{' '}
                          · {appSettings.blockUrlsInComments ? 'Harici URL engelli' : 'URL serbest'}
                        </div>
                      </div>
                    </div>

                    {userVoteCount > 0 && citizen.tier < 4 && (
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        Seviyenizi yükselttiğinizde daha önce kullandığınız <strong>{userVoteCount}</strong> oy
                        otomatik olarak yeni güven sınıfınıza taşınır.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: EMAIL AUTH — Only Login / Register + Verification message if pending + collapsible details */}
          {activeStep === 2 && (
            <div className="space-y-4">
              {citizen.emailVerified && citizen.tier >= 2 ? (
                <div className="p-4 rounded-2xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div
                      className="text-xs space-y-0.5 min-w-0"
                      style={{ color: 'var(--color-accent-secondary-text)' }}
                    >
                      <div className="font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>E-posta doğrulaması tamamlandı</span>
                      </div>
                      <div className="break-all">
                        {citizen.fullName} · <strong>{citizen.email}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStep(3);
                        setShowStepDetails(false);
                      }}
                      className="memleket-btn-primary w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <span>Seviye 3’e Geç</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Pending Email Verification Banner with Resend & Re-check */}
                  {(emailVerificationSent || (citizen.uid && !citizen.emailVerified)) && (
                    <div
                      className="p-4 rounded-xl border space-y-3"
                      style={{
                        backgroundColor: 'var(--color-accent)',
                        borderColor: 'var(--color-accent-border)',
                        color: 'var(--color-accent-text)',
                      }}
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span>E-posta Doğrulaması Bekleniyor</span>
                        </div>
                        <p className="text-xs leading-relaxed opacity-90">
                          <strong>{auth.currentUser?.email || citizen.email || emailInput}</strong> adresine
                          gönderilen bağlantıya tıklayın (Spam / Gereksiz klasörünü de kontrol edin).
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCheckEmailVerified}
                          disabled={loading}
                          className="memleket-btn-decision px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Doğrulamayı Kontrol Et</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleResendVerificationEmail}
                          disabled={loading || resendCooldown > 0}
                          className="memleket-btn-outline px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>
                            {resendCooldown > 0
                              ? `Tekrar Gönder (${resendCooldown}s)`
                              : 'Tekrar Gönder'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Social Providers: Google & Apple */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleProviderSignIn('google')}
                      className="memleket-btn-outline h-11 sm:h-10 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.87 8.87 4.76 12 4.76z"
                        />
                      </svg>
                      <span>Google ile Devam Et</span>
                    </button>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleProviderSignIn('apple')}
                      className="memleket-btn-outline h-11 sm:h-10 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                      </svg>
                      <span>Apple ile Devam Et</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-muted)]">
                    <span className="h-px flex-1 bg-[var(--color-border)]" />
                    <span>veya e-posta ile</span>
                    <span className="h-px flex-1 bg-[var(--color-border)]" />
                  </div>

                  {/* Mode Switch — Giriş Yap active by default, Yeni Üyelik chosen by user */}
                  <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-1 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      Giriş Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        authMode === 'register'
                          ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-2xs'
                          : 'text-[var(--color-text-muted)]'
                      }`}
                    >
                      Yeni Üyelik
                    </button>
                  </div>

                  <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                    {authMode === 'register' && (
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          Ad Soyad
                        </label>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder="Örn: Yavuz İlhan"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-solid)]"
                          required
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          E-posta Adresi
                        </label>
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="ornek@eposta.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-solid)]"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          Parola
                        </label>
                        <input
                          type="password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="En az 6 karakter"
                          minLength={6}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-solid)]"
                          required
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={loading}
                        className="memleket-btn-primary w-full sm:w-auto sm:ml-auto justify-center px-5 min-h-[42px] sm:min-h-0 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {loading
                            ? 'İşleniyor…'
                            : authMode === 'register'
                            ? 'Kayıt Ol ve Doğrulama Gönder'
                            : 'Giriş Yap'}
                        </span>
                      </button>
                    </div>
                  </form>
                </>
              )}

              {/* Collapsible Step 2 Technical Details Grid */}
              <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStepDetails((prev) => !prev)}
                  aria-expanded={showStepDetails}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-text-primary) 9%, var(--color-surface))',
                  }}
                >
                  <span>Seviye 2 Kuralları ve Teknik Detaylar</span>
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--color-text-primary) 10%, transparent)',
                    }}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showStepDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                {showStepDetails && (
                  <div className="p-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                      <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                        IP + Cihaz Kotası
                      </div>
                      <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                        Aynı IP ve cihaz parmak izi üzerinden en fazla{' '}
                        <strong>{effectiveTier2Max}</strong> e-posta doğrulamalı hesap açılabilir.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                      <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                        {tier2Details.stepCapabilitiesTitle}
                      </div>
                      <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                        {tier2Details.stepCapabilitiesText}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: PHONE VERIFICATION — Only Phone/OTP input or Verified Status + collapsible details */}
          {activeStep === 3 && (
            <div className="space-y-4">
              {citizen.phoneVerified && citizen.tier >= 3 ? (
                <div className="p-4 rounded-2xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div
                    className="text-xs space-y-1"
                    style={{ color: 'var(--color-accent-secondary-text)' }}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Telefon numaranız doğrulandı</span>
                    </div>
                    <div>Kayıtlı hat: {citizen.phoneMasked || '+90 5** *** ** **'}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep(4);
                      setShowStepDetails(false);
                    }}
                    className="memleket-btn-primary w-full sm:w-auto justify-center px-3.5 py-2 sm:py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>Seviye 4’e Geç</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : citizen.tier < 2 ? (
                <div className="p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 text-center space-y-2.5">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Telefon doğrulaması için önce <strong>Seviye 2 (E-posta)</strong> adımını tamamlamanız gerekir.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep(2);
                      setShowStepDetails(false);
                    }}
                    className="memleket-btn-institutional px-4 py-2 text-xs cursor-pointer"
                  >
                    Seviye 2’ye Git
                  </button>
                </div>
              ) : !otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--color-text-secondary)]">
                      Cep Telefonu Numarası (TR)
                    </label>
                    <div className="flex items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] focus-within:bg-[var(--color-surface)] focus-within:border-[var(--color-accent-solid)] overflow-hidden">
                      <span className="px-3 py-2.5 text-sm font-mono font-semibold text-[var(--color-text-muted)] border-r border-[var(--color-border)] select-none">
                        +90
                      </span>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="5XX XXX XX XX"
                        disabled={loading}
                        className="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm font-mono text-[var(--color-text-primary)] focus:outline-none"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="memleket-btn-primary w-full sm:w-auto justify-center px-5 min-h-[42px] sm:min-h-0 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{loading ? 'SMS Gönderiliyor…' : 'Doğrulama Kodu Gönder'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[var(--color-text-secondary)]">
                      6 Haneli SMS Doğrulama Kodu
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="6 haneli kod"
                      disabled={loading}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-base font-mono tracking-widest text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                      required
                    />
                  </div>
                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          resetPhoneFlow();
                          setError(null);
                          setInfoMsg(null);
                        }}
                        className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] py-1.5 cursor-pointer"
                      >
                        Numarayı değiştir
                      </button>
                      <button
                        type="button"
                        disabled={loading || smsResendCooldown > 0}
                        onClick={() => sendSmsVerificationCode(sentPhoneE164 || phoneInput)}
                        className="text-xs font-semibold text-[var(--color-accent-secondary-text)] hover:underline underline-offset-2 py-1.5 cursor-pointer disabled:opacity-50 disabled:no-underline"
                      >
                        {smsResendCooldown > 0
                          ? `Tekrar gönder (${smsResendCooldown}s)`
                          : 'Kodu Tekrar Gönder'}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="memleket-btn-decision w-full sm:w-auto justify-center px-5 min-h-[42px] sm:min-h-0 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{loading ? 'Doğrulanıyor…' : 'Kodu Doğrula ve Seviye 3’e Geç'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Collapsible Step 3 Technical Details Grid */}
              <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStepDetails((prev) => !prev)}
                  aria-expanded={showStepDetails}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-text-primary) 9%, var(--color-surface))',
                  }}
                >
                  <span>Seviye 3 Kuralları ve Teknik Detaylar</span>
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--color-text-primary) 10%, transparent)',
                    }}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showStepDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                {showStepDetails && (
                  <div className="p-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                      <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                        Ağ &amp; Cihaz Paylaşım Limiti
                      </div>
                      <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                        E-posta ve telefon doğrulaması sonrası aynı ev/ofis ağından (IP+MAC) katılım kısıtı kalkar.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                      <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                        {tier3Details.stepCapabilitiesTitle}
                      </div>
                      <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                        {tier3Details.stepCapabilitiesText}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: TCKN VERIFICATION — Only TCKN input or Verified Status + collapsible KVKK/SHA-256 grid */}
          {activeStep === 4 && (
            <div className="space-y-4">
              {citizen.tcknVerified && citizen.tier === 4 ? (
                <div className="p-4 rounded-2xl border border-[var(--color-accent-secondary-border)] bg-[var(--color-accent-secondary)] space-y-1.5">
                  <div
                    className="flex items-center gap-2 text-sm font-semibold"
                    style={{ color: 'var(--color-accent-secondary-text)' }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Seviye 4 · T.C. Kimlik Doğrulaması Tamamlandı</span>
                  </div>
                  <p
                    className="text-xs opacity-90"
                    style={{ color: 'var(--color-accent-secondary-text)' }}
                  >
                    Tüm yetkileriniz aktif: Seviye 4 oy, görüş yazma, alternatif madde taslağı ve yeni öneri ekleme.
                  </p>
                </div>
              ) : citizen.tier < 3 ? (
                <div className="p-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]/75 text-center space-y-2.5">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    Seviye 4 doğrulaması için önce{' '}
                    <strong>Seviye 2 (E-posta)</strong> ve <strong>Seviye 3 (Telefon)</strong> adımlarını tamamlamalısınız.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStep(citizen.tier < 2 ? 2 : 3);
                      setShowStepDetails(false);
                    }}
                    className="memleket-btn-institutional px-4 py-2 text-xs cursor-pointer"
                  >
                    {citizen.tier < 2 ? 'Seviye 2’ye Git' : 'Seviye 3’e Git'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleVerifyTckn} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <label className="text-xs font-semibold text-[var(--color-text-secondary)]">
                        11 Haneli T.C. Kimlik Numarası
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const randomSample =
                            SAMPLE_VALID_TCKNS[Math.floor(Math.random() * SAMPLE_VALID_TCKNS.length)];
                          setTcknInput(randomSample);
                        }}
                        className="text-[11px] font-semibold underline underline-offset-2 cursor-pointer shrink-0"
                        style={{ color: 'var(--color-accent-text)' }}
                      >
                        Test TCKN Doldur
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={11}
                      value={tcknInput}
                      onChange={(e) => setTcknInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="11 haneli T.C. kimlik numaranız"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-sm font-mono tracking-widest text-[var(--color-text-primary)] focus:outline-none focus:bg-[var(--color-surface)] focus:border-[var(--color-accent-secondary-solid)]"
                      required
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={legalAccepted}
                      onChange={(e) => setLegalAccepted(e.target.checked)}
                      className="mt-0.5 rounded accent-[var(--color-accent-secondary-solid)]"
                    />
                    <span>
                      T.C. Kimlik Numaramın kaydedilmeyeceğini, yalnızca tek yönlü SHA-256 özetiyle tekillik kontrolünde kullanılacağını onaylıyorum.
                    </span>
                  </label>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={loading}
                      className="memleket-btn-decision w-full sm:w-auto justify-center px-5 min-h-[42px] sm:min-h-0 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Fingerprint className="w-4 h-4 shrink-0" />
                      <span>
                        {loading ? 'Doğrulanıyor…' : 'Doğrula ve Seviye 4’ü Aç'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Collapsible KVKK, SHA-256 & Technical Details Grid */}
              <div className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStepDetails((prev) => !prev)}
                  aria-expanded={showStepDetails}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      'color-mix(in srgb, var(--color-text-primary) 9%, var(--color-surface))',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>KVKK Gizlilik Güvencesi ve SHA-256 Teknik Detayları</span>
                  </span>
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor:
                        'color-mix(in srgb, var(--color-text-primary) 10%, transparent)',
                    }}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showStepDetails ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>
                {showStepDetails && (
                  <div className="p-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 space-y-2.5 text-xs">
                    <div
                      className="p-3 rounded-xl border space-y-1"
                      style={{
                        backgroundColor: 'var(--color-accent-secondary)',
                        borderColor: 'var(--color-accent-secondary-border)',
                        color: 'var(--color-accent-secondary-text)',
                      }}
                    >
                      <div className="font-semibold">T.C. Kimlik Numaranız Asla Kaydedilmez</div>
                      <p className="text-[11.5px] leading-relaxed opacity-95">
                        11 haneli numara yalnızca cihazınızın belleğinde tek yönlü <strong>SHA-256</strong> özetine dönüştürülür ve ham numara anında bellekten silinir. Sistemde yalnızca geri döndürülemez özet saklanır.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                        <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                          {tier4Details.stepCapabilitiesTitle}
                        </div>
                        <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                          {tier4Details.stepCapabilitiesText}
                        </p>
                      </div>

                      <div className="p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-1">
                        <div className="text-[11px] font-semibold text-[var(--color-text-primary)]">
                          {citizen.tcknVerified ? 'Saklanan Tekil SHA-256 Özeti' : 'Tekillik Koruması'}
                        </div>
                        {citizen.tcknVerified ? (
                          <code className="block px-2 py-1 rounded bg-[var(--color-surface-subtle)] border border-[var(--color-border)] font-mono text-[10.5px] text-[var(--color-text-primary)] truncate">
                            {formatHashPreview(citizen.tcknHash || computedHashPreview || '')}
                          </code>
                        ) : (
                          <p className="text-[11.5px] text-[var(--color-text-muted)] leading-relaxed">
                            Her kişi yalnızca tek bir Seviye 4 hesapla doğrulanabilir; ham numara bellekten silinir.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 pb-safe sm:py-3.5 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)]/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {citizen.tier >= 2 ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-vote-reject-text)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Çıkış Yap (Misafire Dön)</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="memleket-btn-outline px-4 h-9 sm:h-auto sm:py-1.5 text-xs cursor-pointer ml-auto sm:ml-0"
          >
            Kapat
          </button>
        </div>

        {/* Invisible reCAPTCHA mount container for Phone SMS verification */}
        <div ref={recaptchaContainerRef} className="sr-only" aria-hidden="true" />
      </div>
    </div>
  );
};
