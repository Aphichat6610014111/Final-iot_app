import React, { useState } from 'react';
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
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiService from '../services/apiService';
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

const RegisterScreen = ({ navigation, onAuthSuccess }) => {
  const [formData, setFormData] = useState({
    username: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [acceptTerms, setAcceptTerms] = useState(false);
  
  const { width, height } = getDimensions();
  const deviceType = getDeviceType();
  const isLargeScreen = deviceType === 'desktop' || deviceType === 'tablet';

  const updateFormData = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Username validation
    if (!formData.username.trim()) {
      newErrors.username = 'กรุณากรอกชื่อผู้ใช้';
    } else if (formData.username.trim().length < 3 || formData.username.trim().length > 20) {
      newErrors.username = 'ชื่อผู้ใช้ต้องมีความยาว 3-20 ตัวอักษร';
    } else if (!/^[a-zA-Z0-9_]+$/.test(formData.username.trim())) {
      newErrors.username = 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, A-Z, 0-9 และ _ เท่านั้น';
    }
    
    // First name validation
    if (!formData.firstName.trim()) {
      newErrors.firstName = 'กรุณากรอกชื่อ';
    } else if (formData.firstName.trim().length < 2) {
      newErrors.firstName = 'ชื่อต้องมีอย่างน้อย 2 ตัวอักษร';
    }
    
    // Last name validation (optional)
    if (formData.lastName.trim() && formData.lastName.trim().length < 2) {
      newErrors.lastName = 'นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร';
    }
    
    // Email validation
    if (!formData.email.trim()) {
      newErrors.email = 'กรุณากรอกอีเมล';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'รูปแบบอีเมลไม่ถูกต้อง';
    }
    
    // Phone validation
    if (!formData.phone.trim()) {
      newErrors.phone = 'กรุณากรอกเบอร์โทรศัพท์';
    } else if (!/^[0-9]{10}$/.test(formData.phone.replace(/[-\s]/g, ''))) {
      newErrors.phone = 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก';
    }
    
    // Password validation
    if (!formData.password) {
      newErrors.password = 'กรุณากรอกรหัสผ่าน';
    } else if (formData.password.length < 6) {
      newErrors.password = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    } else if (!/(?=.*[a-zA-Z])(?=.*[0-9])/.test(formData.password)) {
      newErrors.password = 'รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข';
    }
    
    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'กรุณายืนยันรหัสผ่าน';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'รหัสผ่านไม่ตรงกัน';
    }
    
    // Terms acceptance validation
    if (!acceptTerms) {
      newErrors.terms = 'กรุณายอมรับเงื่อนไขการใช้งาน';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const checkAvailability = async (field, value) => {
    try {
      const result = await apiService.checkAvailability(field, value);
      return result.success ? result.data.available : true;
    } catch (error) {
      console.error('Error checking availability:', error);
      return true; // Assume available if check fails
    }
  };

  const generateUserId = () => {
    return 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  };

  const handleRegister = async () => {
    if (!validateForm()) return;
    
    setLoading(true);
    
    try {
      // Check if username or email already exists
      const usernameAvailable = await checkAvailability('username', formData.username.trim());
      if (!usernameAvailable) {
        Alert.alert(
          'ชื่อผู้ใช้ซ้ำ',
          'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่อผู้ใช้อื่น',
          [{ text: 'ตกลง' }]
        );
        setLoading(false);
        return;
      }
      
      const emailAvailable = await checkAvailability('email', formData.email.trim());
      if (!emailAvailable) {
        Alert.alert(
          'อีเมลซ้ำ',
          'อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น',
          [{ text: 'ตกลง' }]
        );
        setLoading(false);
        return;
      }

      // Call Backend API for registration
      const result = await apiService.registerUser({
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formData.phone.replace(/[-\s]/g, ''),
      });
      
      if (result.success) {
        const user = result.data.user;
        
        // Automatically log in the new user
        await AsyncStorage.setItem('currentUser', JSON.stringify({
          id: user._id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          loginTime: new Date().toISOString()
        }));
        
        const displayName = user.firstName 
          ? `${user.firstName} ${user.lastName || ''}`.trim()
          : user.username;
        
        Alert.alert(
          'สมัครสมาชิกสำเร็จ',
          `ยินดีต้อนรับ ${displayName} เข้าสู่ระบบบ้านอัจฉริยะ`,
          [{ 
            text: 'เริ่มใช้งาน', 
            onPress: () => onAuthSuccess()
          }]
        );
      } else {
        // Handle API errors
        const errorMessage = result.error || 'ไม่สามารถสมัครสมาชิกได้';
        let displayError = errorMessage;
        
        // Handle validation errors from API response
        if (result.data && result.data.details && Array.isArray(result.data.details)) {
          displayError = result.data.details.join('\n');
        }
        
        Alert.alert(
          'ไม่สามารถสมัครสมาชิกได้',
          displayError,
          [{ text: 'ตกลง' }]
        );
      }
      
    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert(
        'เกิดข้อผิดพลาด',
        'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต',
        [{ text: 'ตกลง' }]
      );
    } finally {
      setLoading(false);
    }
  };

  const showTermsAndConditions = () => {
    Alert.alert(
      'เงื่อนไขการใช้งาน',
      '1. ผู้ใช้ต้องใช้งานระบบด้วยความระมัดระวัง\n' +
      '2. ไม่นำข้อมูลส่วนตัวของผู้อื่นมาใช้งาน\n' +
      '3. รักษาความปลอดภัยของรหัสผ่าน\n' +
      '4. แจ้งทีมงานหากพบปัญหาการใช้งาน\n' +
      '5. ใช้งานเพื่อการควบคุมบ้านอัจฉริยะเท่านั้น',
      [
        { text: 'ยอมรับ', onPress: () => setAcceptTerms(true) },
        { text: 'ปิด', style: 'cancel' }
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
        <View style={[styles.registerContainer, isLargeScreen && styles.registerContainerLarge]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <MaterialIcons name="arrow-back" size={24} color={colors.text} />
            </TouchableOpacity>
            
            <View style={styles.logoContainer}>
              <MaterialIcons name="person-add" size={60} color={colors.primary} />
            </View>
            <Text style={styles.title}>สมัครสมาชิก</Text>
            <Text style={styles.subtitle}>
              สร้างบัญชีใหม่เพื่อเริ่มใช้งานบ้านอัจฉริยะ
            </Text>
          </View>

          {/* Registration Form */}
          <View style={styles.form}>
            {/* Username Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>ชื่อผู้ใช้</Text>
              <View style={[styles.inputWrapper, errors.username && styles.inputError]}>
                <MaterialIcons 
                  name="account-circle" 
                  size={20} 
                  color={errors.username ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="สร้างชื่อผู้ใช้ของคุณ (3-20 ตัวอักษร)"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.username}
                  onChangeText={(text) => updateFormData('username', text)}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {errors.username && (
                <Text style={styles.errorText}>{errors.username}</Text>
              )}
            </View>

            {/* First Name Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>ชื่อ</Text>
              <View style={[styles.inputWrapper, errors.firstName && styles.inputError]}>
                <MaterialIcons 
                  name="person" 
                  size={20} 
                  color={errors.firstName ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกชื่อของคุณ"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.firstName}
                  onChangeText={(text) => updateFormData('firstName', text)}
                  autoCapitalize="words"
                />
              </View>
              {errors.firstName && (
                <Text style={styles.errorText}>{errors.firstName}</Text>
              )}
            </View>

            {/* Last Name Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>นามสกุล (ออปชั่น)</Text>
              <View style={[styles.inputWrapper, errors.lastName && styles.inputError]}>
                <MaterialIcons 
                  name="person-outline" 
                  size={20} 
                  color={errors.lastName ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกนามสกุลของคุณ"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.lastName}
                  onChangeText={(text) => updateFormData('lastName', text)}
                  autoCapitalize="words"
                />
              </View>
              {errors.lastName && (
                <Text style={styles.errorText}>{errors.lastName}</Text>
              )}
            </View>

            {/* Email Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>อีเมล</Text>
              <View style={[styles.inputWrapper, errors.email && styles.inputError]}>
                <MaterialIcons 
                  name="email" 
                  size={20} 
                  color={errors.email ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกอีเมลของคุณ"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.email}
                  onChangeText={(text) => updateFormData('email', text)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {errors.email && (
                <Text style={styles.errorText}>{errors.email}</Text>
              )}
            </View>

            {/* Phone Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>เบอร์โทรศัพท์</Text>
              <View style={[styles.inputWrapper, errors.phone && styles.inputError]}>
                <MaterialIcons 
                  name="phone" 
                  size={20} 
                  color={errors.phone ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="กรอกเบอร์โทรศัพท์ 10 หลัก"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.phone}
                  onChangeText={(text) => updateFormData('phone', text)}
                  keyboardType="phone-pad"
                  maxLength={10}
                />
              </View>
              {errors.phone && (
                <Text style={styles.errorText}>{errors.phone}</Text>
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
                  placeholder="สร้างรหัสผ่าน (อย่างน้อย 6 ตัว)"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.password}
                  onChangeText={(text) => updateFormData('password', text)}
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

            {/* Confirm Password Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>ยืนยันรหัสผ่าน</Text>
              <View style={[styles.inputWrapper, errors.confirmPassword && styles.inputError]}>
                <MaterialIcons 
                  name="lock-outline" 
                  size={20} 
                  color={errors.confirmPassword ? colors.error : colors.textSecondary} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="ยืนยันรหัสผ่านอีกครั้ง"
                  placeholderTextColor={colors.textSecondary}
                  value={formData.confirmPassword}
                  onChangeText={(text) => updateFormData('confirmPassword', text)}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeIcon}
                >
                  <MaterialIcons
                    name={showConfirmPassword ? "visibility" : "visibility-off"}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
              {errors.confirmPassword && (
                <Text style={styles.errorText}>{errors.confirmPassword}</Text>
              )}
            </View>

            {/* Terms and Conditions */}
            <View style={styles.termsContainer}>
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => setAcceptTerms(!acceptTerms)}
              >
                <MaterialIcons
                  name={acceptTerms ? "check-box" : "check-box-outline-blank"}
                  size={24}
                  color={acceptTerms ? colors.primary : (errors.terms ? colors.error : colors.textSecondary)}
                />
                <Text style={styles.termsText}>
                  ฉันยอมรับ
                  <Text 
                    style={styles.termsLink}
                    onPress={showTermsAndConditions}
                  >
                    {' เงื่อนไขการใช้งาน'}
                  </Text>
                </Text>
              </TouchableOpacity>
              {errors.terms && (
                <Text style={styles.errorText}>{errors.terms}</Text>
              )}
            </View>

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.registerButton, loading && styles.registerButtonDisabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.background} size="small" />
              ) : (
                <>
                  <MaterialIcons name="person-add" size={20} color={colors.background} />
                  <Text style={styles.registerButtonText}>สมัครสมาชิก</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Login Link */}
            <View style={styles.loginContainer}>
              <Text style={styles.loginText}>มีบัญชีแล้ว? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.loginLink}>เข้าสู่ระบบ</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  scrollContainerLarge: {
    paddingHorizontal: spacing.xxl,
    ...commonStyles.center,
  },
  registerContainer: {
    width: '100%',
  },
  registerContainerLarge: {
    maxWidth: 450,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surface,
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${colors.primary}15`,
    ...commonStyles.center,
    marginTop: spacing.xl,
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
  termsContainer: {
    marginBottom: spacing.xl,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  termsText: {
    ...typography.body2,
    color: colors.text,
    marginLeft: spacing.xs,
    flex: 1,
    lineHeight: 20,
  },
  termsLink: {
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  registerButton: {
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
  registerButtonDisabled: {
    opacity: 0.7,
  },
  registerButtonText: {
    ...typography.buttonPrimary,
    color: colors.background,
    marginLeft: spacing.sm,
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginText: {
    ...typography.body2,
    color: colors.textSecondary,
  },
  loginLink: {
    ...typography.body2,
    color: colors.primary,
    fontWeight: '600',
  },
});

export default RegisterScreen;