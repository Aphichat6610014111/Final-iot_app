import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Dimensions,
  Modal,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../services/apiService';
import config from '../services/config';
import {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  commonStyles,
  getDimensions,
  getDeviceType,
} from '../styles/globalStyles';

const LoginScreen = ({ navigation, onAuthSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState({});
  
  const { width, height } = getDimensions();
  const deviceType = getDeviceType();
  const isLargeScreen = deviceType === 'desktop' || deviceType === 'tablet';

  // Load saved credentials on mount
  useEffect(() => {
    loadSavedCredentials();
  }, []);

  const loadSavedCredentials = async () => {
    try {
      const savedUsername = await AsyncStorage.getItem('savedUsername');
      const savedPassword = await AsyncStorage.getItem('savedPassword');
      const rememberFlag = await AsyncStorage.getItem('rememberMe');
      
      if (rememberFlag === 'true' && savedUsername) {
        setUsername(savedUsername);
        setRememberMe(true);
        if (savedPassword) {
          setPassword(savedPassword);
        }
      }
    } catch (error) {
      console.log('Error loading saved credentials:', error);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Username validation (can be username or email)
    if (!username.trim()) {
      newErrors.username = 'กรุณากรอกชื่อผู้ใช้หรืออีเมล';
    } else if (username.trim().length < 3) {
      newErrors.username = 'ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร';
    }
    
    // Password validation
    if (!password) {
      newErrors.password = 'กรุณากรอกรหัสผ่าน';
    } else if (password.length < 6) {
      newErrors.password = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) return;
    
    setLoading(true);
    setLoginModalVisible(true); // แสดง Modal
    
    try {
      // Test network connection first
      console.log('🔍 Platform Info:', config.getPlatformInfo());
      const networkTest = await config.testNetworkConnection();
      
      if (!networkTest.success) {
        throw new Error(`Network connection failed: ${networkTest.error}`);
      }
      
      console.log('✅ Network connection successful');
      
      // Call Backend API for login
      const result = await apiService.loginUser({
        username: username.trim(),
        password: password,
      });
      
      if (result.success) {
        const user = result.data.user;
        
        // Save login session และ token
        await AsyncStorage.multiSet([
          ['currentUser', JSON.stringify({
            id: user._id,
            username: user.username,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            phone: user.phone,
            loginTime: new Date().toISOString()
          })],
          ['userToken', result.data.token || 'authenticated'],
          ['userData', JSON.stringify(user)],
          ['isLoggedIn', 'true']
        ]);
        
        // Save credentials if remember me is checked
        if (rememberMe) {
          await AsyncStorage.setItem('savedUsername', username);
          await AsyncStorage.setItem('savedPassword', password);
          await AsyncStorage.setItem('rememberMe', 'true');
        } else {
          await AsyncStorage.removeItem('savedUsername');
          await AsyncStorage.removeItem('savedPassword');
          await AsyncStorage.removeItem('rememberMe');
        }
        
        const displayName = user.firstName 
          ? `${user.firstName} ${user.lastName || ''}`.trim()
          : user.username;
        
        // รอ 2 วินาที แล้วปิด Modal และไปหน้าหลัก
        setTimeout(() => {
          setLoginModalVisible(false);
          setLoading(false);
          onAuthSuccess(); // ไปหน้าหลักทันที
        }, 2000);
        
      } else {
        // Handle API errors
        setLoginModalVisible(false);
        const errorMessage = result.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
        Alert.alert(
          'เข้าสู่ระบบไม่สำเร็จ',
          errorMessage,
          [{ text: 'ตกลง' }]
        );
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginModalVisible(false);
      Alert.alert(
        'เกิดข้อผิดพลาด',
        'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต',
        [{ text: 'ตกลง' }]
      );
    } finally {
      if (!loginModalVisible) {
        setLoading(false);
      }
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'รีเซ็ตรหัสผ่าน',
      'ระบบจะส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลของคุณ',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        { text: 'ส่ง', onPress: () => {
          Alert.alert('สำเร็จ', 'ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว');
        }}
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContainer,
          isLargeScreen && styles.scrollContainerLarge
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.loginContainer, isLargeScreen && styles.loginContainerLarge]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <MaterialIcons name="home" size={60} color={colors.primary} />
            </View>
            <Text style={styles.title}>เข้าสู่ระบบ</Text>
            <Text style={styles.subtitle}>
              เข้าสู่ระบบเพื่อควบคุมบ้านอัจฉริยะของคุณ
            </Text>
          </View>

          {/* Login Form */}
          <View style={styles.form}>
            {/* Username Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>ชื่อผู้ใช้หรืออีเมล</Text>
              <View style={[styles.inputWrapper, errors.username && styles.inputError]}>
                <MaterialIcons 
                  name="person" 
                  size={20} 
                  color={errors.username ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกชื่อผู้ใช้หรืออีเมลของคุณ"
                  placeholderTextColor={colors.textSecondary}
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    if (errors.username) {
                      setErrors(prev => ({ ...prev, username: null }));
                    }
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {errors.username && (
                <Text style={styles.errorText}>{errors.username}</Text>
              )}
            </View>

            {/* Password Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>รหัสผ่าน</Text>
              <View style={[styles.inputWrapper, errors.password && styles.inputError]}>
                <MaterialIcons 
                  name="lock" 
                  size={20} 
                  color={errors.password ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  placeholderTextColor={colors.textSecondary}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (errors.password) {
                      setErrors(prev => ({ ...prev, password: null }));
                    }
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <MaterialIcons
                    name={showPassword ? "visibility" : "visibility-off"}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {errors.password && (
                <Text style={styles.errorText}>{errors.password}</Text>
              )}
            </View>

            {/* Remember Me & Forgot Password */}
            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => setRememberMe(!rememberMe)}
              >
                <MaterialIcons
                  name={rememberMe ? "check-box" : "check-box-outline-blank"}
                  size={24}
                  color={rememberMe ? colors.primary : colors.textSecondary}
                />
                <Text style={styles.checkboxLabel}>จดจำการเข้าสู่ระบบ</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleForgotPassword}>
                <Text style={styles.forgotPassword}>ลืมรหัสผ่าน?</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.background} size="small" />
              ) : (
                <>
                  <Text style={styles.loginButtonText}>เข้าสู่ระบบ</Text>
                  <MaterialIcons name="arrow-forward" size={20} color={colors.background} />
                </>
              )}
            </TouchableOpacity>

            {/* Register Link */}
            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>ยังไม่มีบัญชี? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.registerLink}>สมัครสมาชิก</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
      
      {/* Login Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={loginModalVisible}
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.modalTitle}>กำลังเข้าสู่ระบบ</Text>
            <Text style={styles.modalSubtitle}>กรุณารอสักครู่...</Text>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContainer: {
    flexGrow: 1,
    ...commonStyles.center,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  scrollContainerLarge: {
    paddingHorizontal: spacing.xxl,
  },
  loginContainer: {
    width: '100%',
    maxWidth: 400,
  },
  loginContainerLarge: {
    maxWidth: 450,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${colors.primary}15`,
    ...commonStyles.center,
    marginBottom: spacing.lg,
    ...shadows.medium,
  },
  title: {
    ...typography.h2,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body2,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: spacing.lg,
  },
  inputLabel: {
    ...typography.subtitle1,
    marginBottom: spacing.sm,
    color: colors.text,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  inputError: {
    borderColor: colors.error,
    backgroundColor: `${colors.error}08`,
  },
  inputIcon: {
    marginRight: spacing.sm,
  },
  textInput: {
    flex: 1,
    ...typography.body1,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  eyeIcon: {
    padding: spacing.xs,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
    marginTop: spacing.xs,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxLabel: {
    ...typography.body2,
    color: colors.text,
    marginLeft: spacing.xs,
  },
  forgotPassword: {
    ...typography.body2,
    color: colors.primary,
  },
  loginButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    ...shadows.medium,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    ...typography.buttonPrimary,
    color: colors.background,
    marginRight: spacing.sm,
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerText: {
    ...typography.body2,
    color: colors.textSecondary,
  },
  registerLink: {
    ...typography.body2,
    color: colors.primary,
    fontWeight: '600',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    minWidth: 280,
    maxWidth: 320,
    ...shadows.large,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  modalSubtitle: {
    ...typography.body2,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

export default LoginScreen;