import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { ENV } from '@/config/env';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 2: Sign In
 * Ambient frosted-glass aesthetic with email/username, password, show/hide password,
 * forgot password, and support links.
 */
export default function LoginScreen() {
  const {
    login,
    isAuthenticated,
    sessionAlert,
    clearSessionAlert,
  } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/(app)/events');
    }
  }, [isAuthenticated, router]);

  const handleSignIn = async () => {
    clearSessionAlert();
    setErrorMessage(null);
    setErrorType(undefined);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your registered email address or username.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const outcome = await login(trimmedEmail, password);
      if (outcome.success) {
        router.replace('/(app)/events');
      } else {
        setErrorType(outcome.errorType);
        setErrorMessage(
          outcome.message ||
            'Invalid credentials. Please check your email and password.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    Linking.openURL(`${ENV.supportUrl}`).catch(() => {});
  };

  const handleContactSupport = () => {
    Linking.openURL(
      `mailto:${ENV.supportEmail}?subject=BlacVolta%20Gate%20Access%20Support`
    ).catch(() => {});
  };

  const activeAlert = errorMessage || sessionAlert;

  return (
    <AmbientScreenBackground>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Top Brand Row */}
            <View style={styles.topRow}>
              <View style={styles.logoCircle}>
                <Image
                  source={require('../assets/images/logo.png')}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
            </View>

            {/* Editorial Heading */}
            <Text style={styles.heroHeading}>Sign In</Text>
            <Text style={styles.heroSubheading}>
              Authorised Ticket Merchant & Event Gate Operations
            </Text>

            {/* Frosted Glass Sign-In Card */}
            <View style={styles.formCard}>
              <Text style={styles.cardSectionLabel}>OPERATOR CREDENTIALS</Text>

              {activeAlert ? (
                <View
                  style={[
                    styles.errorBox,
                    (errorType === 'account_disabled' ||
                      errorType === 'unauthorized_role') &&
                      styles.warningBox,
                  ]}
                  accessible
                  accessibilityRole="alert"
                >
                  <Ionicons
                    name={
                      errorType === 'account_disabled' ||
                      errorType === 'unauthorized_role'
                        ? 'lock-closed'
                        : 'alert-circle'
                    }
                    size={20}
                    color={COLORS.dangerText}
                  />
                  <View style={styles.errorTextContainer}>
                    <Text style={styles.errorText}>{activeAlert}</Text>
                    {(errorType === 'account_disabled' ||
                      errorType === 'unauthorized_role') && (
                      <Pressable
                        onPress={handleContactSupport}
                        style={styles.supportButton}
                        accessibilityRole="link"
                      >
                        <Text style={styles.supportButtonText}>
                          Contact Organiser / Support ({ENV.supportEmail})
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : null}

              {/* Email Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>EMAIL OR USERNAME</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="mail-outline"
                    size={19}
                    color="rgba(255,255,255,0.78)"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="merchant@blacvolta.com"
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="username"
                    editable={!isSubmitting}
                    style={styles.input}
                    accessibilityLabel="Email or Username"
                  />
                  {email.length > 0 && !isSubmitting && (
                    <Pressable
                      onPress={() => setEmail('')}
                      hitSlop={10}
                      accessibilityLabel="Clear email"
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color="rgba(255,255,255,0.65)"
                      />
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Password Input */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>PASSWORD</Text>
                  <Pressable
                    onPress={handleForgotPassword}
                    hitSlop={8}
                    accessibilityRole="link"
                    accessibilityLabel="Forgot password"
                  >
                    <Text style={styles.forgotLink}>Forgot password?</Text>
                  </Pressable>
                </View>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={19}
                    color="rgba(255,255,255,0.78)"
                    style={styles.inputIcon}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="password"
                    editable={!isSubmitting}
                    onSubmitEditing={handleSignIn}
                    returnKeyType="go"
                    style={styles.input}
                    accessibilityLabel="Password"
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={12}
                    style={styles.eyeButton}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={21}
                      color="rgba(255,255,255,0.78)"
                    />
                  </Pressable>
                </View>
              </View>

              {/* Submit Pill Dock Button */}
              <Pressable
                onPress={handleSignIn}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.submitButton,
                  isSubmitting && styles.submitDisabled,
                  pressed && !isSubmitting && { opacity: 0.9 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
              >
                {isSubmitting ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color="#140E0A" />
                    <Text style={styles.submitButtonText}>Authenticating…</Text>
                  </View>
                ) : (
                  <View style={styles.loadingRow}>
                    <Text style={styles.submitButtonText}>Continue</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={19}
                      color="#140E0A"
                    />
                  </View>
                )}
              </Pressable>
            </View>

            {/* Footer Security Note */}
            <View style={styles.footerInfo}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color="rgba(255,255,255,0.7)"
              />
              {/* <Text style={styles.footerText}>
                Protected by encrypted session storage. Ticket validation is
                enforced server-side.
              </Text> */}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AmbientScreenBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 54,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  logoCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(208, 180, 154, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 34,
    height: 34,
  },
  heroHeading: {
    fontFamily: FONTS.light,
    fontSize: 42,
    lineHeight: 50,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroSubheading: {
    fontFamily: FONTS.light,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.82)',
    marginTop: 4,
    marginBottom: 24,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 24,
  },
  cardSectionLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.78)',
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 20,
    padding: 14,
    marginBottom: 18,
  },
  warningBox: {
    backgroundColor: COLORS.warningBg,
  },
  errorTextContainer: {
    flex: 1,
  },
  errorText: {
    fontFamily: FONTS.regular,
    color: COLORS.dangerText,
    fontSize: 13.5,
    lineHeight: 20,
  },
  supportButton: {
    marginTop: 8,
    paddingVertical: 4,
  },
  supportButtonText: {
    fontFamily: FONTS.medium,
    color: '#FFFFFF',
    fontSize: 12.5,
    textDecorationLine: 'underline',
  },
  fieldGroup: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.1,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 8,
  },
  forgotLink: {
    fontFamily: FONTS.light,
    fontSize: 12.5,
    color: '#FFFFFF',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderRadius: 22,
    paddingHorizontal: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.regular,
    color: '#FFFFFF',
    fontSize: 15,
    height: '100%',
  },
  eyeButton: {
    paddingLeft: 10,
    justifyContent: 'center',
  },
  submitButton: {
    backgroundColor: '#FFFFFF',
    height: 58,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitDisabled: {
    opacity: 0.6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitButtonText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 15.5,
  },
  footerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 12,
  },
  footerText: {
    fontFamily: FONTS.light,
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12,
    textAlign: 'center',
    flex: 1,
  },
});
