import { Dimensions, Platform } from 'react-native';

// Get screen dimensions
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

// Responsive breakpoints for cross-platform design - รองรับทุกขนาดหน้าจอ
export const BREAKPOINTS = {
  xs: 320,      // หน้าจอเล็กที่สุด (Small phones)
  sm: 480,      // Small phones landscape
  md: 768,      // Tablets และ phones ขนาดใหญ่
  lg: 1024,     // Desktop และ tablets ขนาดใหญ่
  xl: 1440,     // หน้าจอ Desktop ขนาดใหญ่
  xxl: 1920,    // หน้าจอขนาดใหญ่มาก
  
  // Legacy support
  mobile: 320,
  tablet: 768,
  desktop: 1024,
  wide: 1440,
  ultrawide: 1920,
};

// รองรับทุกขนาดหน้าจอ - ไม่มีข้อจำกัดขั้นต่ำ
export const isScreenSupported = () => {
  return true; // รองรับทุกขนาดหน้าจอ
};

// Device type detection - improved with more categories
export const getDeviceType = (width = screenWidth) => {
  if (width >= BREAKPOINTS.xxl) return 'ultrawide';
  if (width >= BREAKPOINTS.xl) return 'wide';
  if (width >= BREAKPOINTS.lg) return 'desktop';
  if (width >= BREAKPOINTS.md) return 'tablet';
  if (width >= BREAKPOINTS.sm) return 'mobile';
  return 'small';
};

// Legacy device type for backwards compatibility
export const getSimpleDeviceType = (width = screenWidth) => {
  if (width >= BREAKPOINTS.desktop) return 'desktop';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  return 'mobile';
};

// Responsive dimension helpers - improved with clamp-like behavior
export const getResponsivePadding = (width = screenWidth) => {
  const deviceType = getDeviceType(width);
  // Use clamp-like behavior for better responsiveness
  const basePadding = Math.max(8, Math.min(width * 0.04, 32));
  
  switch (deviceType) {
    case 'ultrawide':
    case 'wide': return Math.min(basePadding * 1.5, 40);
    case 'desktop': return Math.min(basePadding * 1.2, 32);
    case 'tablet': return Math.min(basePadding, 24);
    case 'mobile': return Math.max(basePadding * 0.8, 12);
    case 'small': return Math.max(basePadding * 0.6, 8);
    default: return 16;
  }
};

export const getResponsiveColumns = (width = screenWidth) => {
  if (width >= BREAKPOINTS.xxl) return 5;
  if (width >= BREAKPOINTS.xl) return 4;
  if (width >= BREAKPOINTS.lg) return 3;
  if (width >= BREAKPOINTS.md) return 2;
  if (width >= BREAKPOINTS.sm) return 2; // หน้าจอขนาดกลาง
  if (width >= BREAKPOINTS.xs) return 1; // หน้าจอเล็ก
  return 1; // หน้าจอเล็กมาก - แสดง 1 column
};

// Responsive columns for different content types
export const getControlColumns = (width = screenWidth) => {
  if (width >= BREAKPOINTS.xl) return 4;
  if (width >= BREAKPOINTS.lg) return 3;
  if (width >= BREAKPOINTS.md) return 3;
  if (width >= BREAKPOINTS.sm) return 2;
  return 2; // Always show at least 2 columns for controls
};

export const getRoomColumns = (width = screenWidth) => {
  if (width >= BREAKPOINTS.xxl) return 4;
  if (width >= BREAKPOINTS.xl) return 3;
  if (width >= BREAKPOINTS.lg) return 3;
  if (width >= BREAKPOINTS.md) return 2;
  return 1; // Single column on mobile for better room card display
};

export const getResponsiveCardWidth = (width = screenWidth, columns = null) => {
  const cols = columns || getResponsiveColumns(width);
  const padding = getResponsivePadding(width);
  const gap = spacing.md;
  return (width - padding * 2 - gap * (cols - 1)) / cols;
};

// Responsive functions
export const wp = (percentage) => {
  const value = (percentage * screenWidth) / 100;
  return Math.round(value);
};

export const hp = (percentage) => {
  const value = (percentage * screenHeight) / 100;
  return Math.round(value);
};

// Font scale based on screen size - ปรับปรุงให้รองรับหน้าจอเล็กมากขึ้น
export const fontScale = (size) => {
  const baseWidth = 375; // Base width (iPhone 11 Pro)
  const deviceType = getDeviceType();
  
  // Use device type for more consistent scaling
  let scale = screenWidth / baseWidth;
  
  switch (deviceType) {
    case 'small':
      // หน้าจอเล็กมาก: ลด scaling เพื่อให้อ่านได้
      scale = Math.max(0.8, scale * 0.85);
      break;
    case 'mobile':
      scale = Math.max(0.9, scale * 0.95);
      break;
    case 'tablet':
      scale = Math.min(1.15, scale * 1.05);
      break;
    case 'desktop':
      scale = Math.min(1.25, scale * 1.1);
      break;
    case 'wide':
    case 'ultrawide':
      scale = Math.min(1.3, scale * 1.12);
      break;
    default:
      scale = Math.min(1.2, scale);
  }
  
  const newSize = size * scale;
  
  // กำหนดขีดจำกัดขนาดฟอนต์ตามอุปกรณ์
  const getMinMaxSize = () => {
    switch (deviceType) {
      case 'small': return { min: 9, max: 28 };
      case 'mobile': return { min: 10, max: 30 };
      case 'tablet': return { min: 12, max: 34 };
      case 'desktop': return { min: 12, max: 36 };
      default: return { min: 11, max: 32 };
    }
  };
  
  const { min: minSize, max: maxSize } = getMinMaxSize();
  
  return Math.max(minSize, Math.min(newSize, maxSize));
};

// Spacing system - responsive and platform-aware
export const spacing = {
  xxs: Math.max(2, Math.round(wp(0.5))),   // อย่างน้อย 2px สำหรับหน้าจอเล็กมาก
  xs: Math.max(4, Math.round(wp(1))),      // อย่างน้อย 4px
  sm: Math.max(6, Math.round(wp(2))),      // อย่างน้อย 6px
  md: Math.max(8, Math.round(wp(3))),      // อย่างน้อย 8px สำหรับหน้าจอเล็ก
  lg: Math.max(12, Math.round(wp(4))),     // อย่างน้อย 12px
  xl: Math.max(16, Math.round(wp(5))),     // อย่างน้อย 16px
  xxl: Math.max(24, Math.round(wp(7))),    // อย่างน้อย 24px
  xxxl: Math.max(32, Math.round(wp(9))),   // อย่างน้อย 32px for large screens
};

// Responsive spacing function
export const getResponsiveSpacing = (size, width = screenWidth) => {
  const deviceType = getDeviceType(width);
  const baseSpacing = spacing[size] || spacing.md;
  
  switch (deviceType) {
    case 'small': return Math.max(baseSpacing * 0.7, 2);
    case 'mobile': return baseSpacing * 0.9;
    case 'tablet': return baseSpacing * 1.1;
    case 'desktop': return baseSpacing * 1.2;
    case 'wide':
    case 'ultrawide': return baseSpacing * 1.3;
    default: return baseSpacing;
  }
};

// Platform-specific spacing adjustments
export const platformSpacing = {
  ...spacing,
  safeArea: Platform.select({
    ios: spacing.xl,
    android: spacing.lg,
    web: spacing.md,
    default: spacing.lg,
  }),
  navbar: Platform.select({
    ios: spacing.lg,
    android: spacing.md,
    web: spacing.sm,
    default: spacing.md,
  }),
};

// Component dimensions - responsive and platform-aware
export const getDimensions = (width = screenWidth) => {
  const deviceType = getDeviceType(width);
  
  const baseDimensions = {
    // Header - responsive to screen size
    headerHeight: Platform.select({
      ios: Math.max(hp(12), 80),
      android: Math.max(hp(10), 70), 
      web: Math.max(hp(8), 60),
      default: Math.max(hp(10), 70),
    }),
    tabBarHeight: Platform.select({
      ios: Math.max(hp(10), 70),
      android: Math.max(hp(8), 60),
      web: Math.max(hp(6), 50),
      default: Math.max(hp(8), 60),
    }),
  };
  
  // Device-specific adjustments
  const adjustments = {
    small: {
      cardMinHeight: 70,
      cardMaxHeight: 180,
      smallCardHeight: 50,
      buttonHeight: 36,
      smallButtonHeight: 28,
      iconButtonSize: 36,
      inputHeight: 40,
    },
    mobile: {
      cardMinHeight: 80,
      cardMaxHeight: 200,
      smallCardHeight: 60,
      buttonHeight: 40,
      smallButtonHeight: 32,
      iconButtonSize: 40,
      inputHeight: 44,
    },
    tablet: {
      cardMinHeight: 100,
      cardMaxHeight: 240,
      smallCardHeight: 70,
      buttonHeight: 44,
      smallButtonHeight: 36,
      iconButtonSize: 48,
      inputHeight: 48,
    },
    desktop: {
      cardMinHeight: 120,
      cardMaxHeight: 280,
      smallCardHeight: 80,
      buttonHeight: 48,
      smallButtonHeight: 40,
      iconButtonSize: 52,
      inputHeight: 52,
    },
    wide: {
      cardMinHeight: 140,
      cardMaxHeight: 320,
      smallCardHeight: 90,
      buttonHeight: 52,
      smallButtonHeight: 44,
      iconButtonSize: 56,
      inputHeight: 56,
    },
    ultrawide: {
      cardMinHeight: 160,
      cardMaxHeight: 360,
      smallCardHeight: 100,
      buttonHeight: 56,
      smallButtonHeight: 48,
      iconButtonSize: 60,
      inputHeight: 60,
    },
  };
  
  const deviceAdjustments = adjustments[deviceType] || adjustments.mobile;
  
  return {
    ...baseDimensions,
    ...deviceAdjustments,
    
    // Images - responsive scaling
    roomImageSize: deviceType === 'small' ? wp(22) : 
                   deviceType === 'mobile' ? wp(18) : 
                   deviceType === 'tablet' ? wp(15) : wp(12),
    deviceIconSize: deviceType === 'small' ? wp(10) : 
                   deviceType === 'mobile' ? wp(8) : wp(6),
    profileImageSize: deviceType === 'small' ? wp(25) : 
                     deviceType === 'mobile' ? wp(20) : wp(15),
    
    // Borders - consistent across platforms
    borderRadius: Platform.select({
      ios: Math.max(wp(2), 8),
      android: Math.max(wp(1.5), 6),
      web: Math.max(wp(1), 4),
      default: Math.max(wp(2), 8),
    }),
    cardBorderRadius: Platform.select({
      ios: Math.max(wp(3), 12),
      android: Math.max(wp(2), 10),
      web: Math.max(wp(1.5), 8),
      default: Math.max(wp(3), 12),
    }),
    buttonBorderRadius: Platform.select({
      ios: Math.max(wp(2), 8),
      android: Math.max(wp(1.5), 6), 
      web: Math.max(wp(1), 4),
      default: Math.max(wp(2), 8),
    }),
  };
};

// Legacy dimensions for backwards compatibility
export const dimensions = getDimensions();

// Smart Home IoT Color Palette - Modern Tech Design
export const colors = {
  // Modern dark theme with tech feel
  background: '#0B0E1A',        // Deep navy-black for sophistication
  surface: '#151B2E',           // Subtle blue-gray cards
  surfaceLight: '#1E2740',      // Lighter surface for emphasis
  surfaceAccent: '#263354',     // Accent surface for highlights
  surfaceGlass: 'rgba(21, 27, 46, 0.8)', // Glass morphism effect
  
  // Advanced text hierarchy
  textPrimary: '#FFFFFF',       // Pure white for main text
  textSecondary: '#A8B2D1',     // Cool gray-blue for secondary text  
  textTertiary: '#6B7898',      // Muted blue-gray for tertiary
  textDisabled: '#4A5266',      // Very muted for disabled states
  textAccent: '#00E5FF',        // Cyan accent for emphasis
  
  // IoT-inspired accent colors
  primary: '#00E5FF',           // Bright cyan - main brand color
  primaryDark: '#00B8CC',       // Darker cyan for pressed states
  primaryLight: '#4DF0FF',      // Light cyan for highlights
  secondary: '#6366F1',         // Modern purple-blue
  secondaryDark: '#4F46E5',     // Darker purple
  
  // Smart status colors
  success: '#10B981',           // Modern green for success/online
  successLight: '#34D399',      // Light green for highlights
  warning: '#F59E0B',           // Warm amber for warnings
  warningLight: '#FBBF24',      // Light amber
  error: '#EF4444',             // Modern red for errors/offline
  errorLight: '#F87171',        // Light red
  
  // IoT device status colors
  online: '#10B981',            // Green for connected devices
  offline: '#EF4444',           // Red for disconnected
  standby: '#F59E0B',           // Amber for standby mode
  active: '#00E5FF',            // Cyan for active devices
  inactive: '#6B7280',          // Gray for inactive
  charging: '#8B5CF6',          // Purple for charging status
  
  // Modern border system
  border: '#2D3748',            // Subtle borders
  borderLight: '#374151',       // Lighter borders for emphasis
  borderDark: '#1F2937',        // Darker borders for depth
  borderAccent: '#00E5FF33',    // Cyan border with transparency
  borderGlow: '#00E5FF66',      // Glowing border effect
  
  // Gradient colors for modern effects
  gradientStart: '#00E5FF',     // Cyan gradient start
  gradientEnd: '#6366F1',       // Purple gradient end
  gradientDark: '#0B0E1A',      // Dark gradient overlay
  
  // Glass morphism and blur effects
  blur: 'rgba(255, 255, 255, 0.1)', // White blur overlay
  blurDark: 'rgba(0, 0, 0, 0.3)',   // Dark blur overlay
};

// Responsive typography helpers
export const getResponsiveFontSize = (baseSizePhone, scaleFactor = 1.2) => {
  const deviceType = getDeviceType();
  switch (deviceType) {
    case 'desktop': return baseSizePhone * scaleFactor * 1.3;
    case 'tablet': return baseSizePhone * scaleFactor;
    default: return baseSizePhone;
  }
};

// Advanced Typography System for Smart Home IoT
export const typography = {
  // Hero text for dashboard titles
  hero: {
    fontSize: fontScale(36),
    fontWeight: '700',
    lineHeight: fontScale(42),
    color: colors.textPrimary,
    letterSpacing: -0.5,
    fontFamily: Platform.select({
      ios: 'SF Pro Display',
      android: 'Roboto',
      web: 'system-ui, -apple-system, sans-serif',
    }),
  },
  
  // Large headings with tech feel
  h1: {
    fontSize: fontScale(32),
    fontWeight: '700',
    lineHeight: fontScale(38),
    color: colors.textPrimary,
    letterSpacing: -0.3,
    fontFamily: Platform.select({
      ios: 'SF Pro Display',
      android: 'Roboto',
      web: 'system-ui, -apple-system, sans-serif',
    }),
  },
  
  // Section headings
  h2: {
    fontSize: fontScale(28),
    fontWeight: '600',
    lineHeight: fontScale(34),
    color: colors.textPrimary,
    letterSpacing: -0.2,
    fontFamily: Platform.select({
      ios: 'SF Pro Text',
      android: 'Roboto',
      web: 'system-ui, -apple-system, sans-serif',
    }),
  },
  
  // Card titles
  h3: {
    fontSize: fontScale(24),
    fontWeight: '600',
    lineHeight: fontScale(30),
    color: colors.textPrimary,
    letterSpacing: -0.1,
  },
  
  // Component headings
  h4: {
    fontSize: fontScale(20),
    fontWeight: '600',
    lineHeight: fontScale(26),
    color: colors.textPrimary,
    letterSpacing: 0,
  },
  
  // Small headings
  h5: {
    fontSize: fontScale(18),
    fontWeight: '600',
    lineHeight: fontScale(24),
    color: colors.textPrimary,
    letterSpacing: 0,
  },
  
  // Micro headings
  h6: {
    fontSize: fontScale(16),
    fontWeight: '600',
    lineHeight: fontScale(22),
    color: colors.textPrimary,
    letterSpacing: 0.1,
  },
  
  // Primary body text
  body1: {
    fontSize: fontScale(16),
    fontWeight: '400',
    lineHeight: fontScale(24),
    color: colors.textPrimary,
    letterSpacing: 0,
  },
  
  // Secondary body text
  body2: {
    fontSize: fontScale(14),
    fontWeight: '400',
    lineHeight: fontScale(20),
    color: colors.textSecondary,
    letterSpacing: 0,
  },
  
  // Small body text
  body3: {
    fontSize: fontScale(12),
    fontWeight: '400',
    lineHeight: fontScale(18),
    color: colors.textSecondary,
    letterSpacing: 0.1,
  },
  
  // Captions and labels
  caption: {
    fontSize: fontScale(11),
    fontWeight: '500',
    lineHeight: fontScale(16),
    color: colors.textTertiary,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  
  // Status text with tech feel
  status: {
    fontSize: fontScale(12),
    fontWeight: '600',
    lineHeight: fontScale(16),
    color: colors.textAccent,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    fontFamily: Platform.select({
      ios: 'SF Mono',
      android: 'Roboto Mono',
      web: 'JetBrains Mono, SF Mono, Monaco, monospace',
    }),
  },
  
  // Numeric displays (sensors, values)
  numeric: {
    fontSize: fontScale(20),
    fontWeight: '700',
    lineHeight: fontScale(24),
    color: colors.textPrimary,
    letterSpacing: -0.1,
    fontFamily: Platform.select({
      ios: 'SF Mono',
      android: 'Roboto Mono',
      web: 'JetBrains Mono, SF Mono, Monaco, monospace',
    }),
  },
  
  // Large numeric displays
  numericLarge: {
    fontSize: fontScale(28),
    fontWeight: '700',
    lineHeight: fontScale(32),
    color: colors.textPrimary,
    letterSpacing: -0.2,
    fontFamily: Platform.select({
      ios: 'SF Mono',
      android: 'Roboto Mono',
      web: 'JetBrains Mono, SF Mono, Monaco, monospace',
    }),
  },
  
  // Button text
  button: {
    fontSize: fontScale(16),
    fontWeight: '600',
    color: colors.textPrimary,
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  
  // Small button text
  buttonSmall: {
    fontSize: fontScale(14),
    fontWeight: '600',
    color: colors.textPrimary,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  
  // Link text with accent
  link: {
    fontSize: fontScale(14),
    fontWeight: '500',
    color: colors.primary,
    letterSpacing: 0,
    textDecorationLine: 'none',
  },
  
  // Error text
  error: {
    fontSize: fontScale(12),
    fontWeight: '500',
    color: colors.error,
    letterSpacing: 0.1,
  },
  
  // Success text
  success: {
    fontSize: fontScale(12),
    fontWeight: '500',
    color: colors.success,
    letterSpacing: 0.1,
  },
  
  // Warning text
  warning: {
    fontSize: fontScale(12),
    fontWeight: '500',
    color: colors.warning,
    letterSpacing: 0.1,
  },
};

// Advanced Shadow & Glow System for Smart Home IoT
export const shadows = {
  // Subtle shadows for minimal depth
  subtle: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08,
      shadowRadius: 2,
    },
    android: {
      elevation: 1,
    },
    web: {
      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.08)',
    },
  }),
  
  // Standard card shadows
  small: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 4,
    },
    android: {
      elevation: 3,
    },
    web: {
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
    },
  }),
  
  // Medium depth for important cards
  medium: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.16,
      shadowRadius: 12,
    },
    android: {
      elevation: 6,
    },
    web: {
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.16)',
    },
  }),
  
  // Large depth for modals/overlays
  large: Platform.select({
    ios: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.24,
      shadowRadius: 24,
    },
    android: {
      elevation: 12,
    },
    web: {
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.24)',
    },
  }),
  
  // Cyan glow for active IoT devices
  glow: Platform.select({
    ios: {
      shadowColor: '#00E5FF',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
    },
    android: {
      elevation: 4,
    },
    web: {
      boxShadow: '0 0 16px rgba(0, 229, 255, 0.4)',
    },
  }),
  
  // Soft cyan glow for subtle highlights
  glowSoft: Platform.select({
    ios: {
      shadowColor: '#00E5FF',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
    },
    android: {
      elevation: 2,
    },
    web: {
      boxShadow: '0 0 8px rgba(0, 229, 255, 0.2)',
    },
  }),
  
  // Green glow for online/success states
  glowSuccess: Platform.select({
    ios: {
      shadowColor: '#10B981',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
    },
    android: {
      elevation: 3,
    },
    web: {
      boxShadow: '0 0 12px rgba(16, 185, 129, 0.3)',
    },
  }),
  
  // Red glow for error/offline states
  glowError: Platform.select({
    ios: {
      shadowColor: '#EF4444',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
    },
    android: {
      elevation: 3,
    },
    web: {
      boxShadow: '0 0 12px rgba(239, 68, 68, 0.3)',
    },
  }),
};

// Modern Animation & Transition System for Smart Home IoT
export const animations = {
  // Durations for consistent timing
  duration: {
    fast: 150,        // Quick feedback (buttons, toggles)
    normal: 250,      // Standard transitions
    slow: 400,        // Complex animations
    delicate: 600,    // Smooth, elegant animations
  },
  
  // Easing curves for natural movement
  easing: {
    ease: 'ease',
    easeOut: 'ease-out',
    easeIn: 'ease-in',
    easeInOut: 'ease-in-out',
    spring: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)', // Bouncy spring
    smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',            // Material Design
  },
  
  // Scale animations for interactive elements
  scale: {
    press: 0.95,      // Button press effect
    hover: 1.02,      // Subtle hover growth
    active: 1.05,     // Active device emphasis
    pulse: 1.1,       // Attention-grabbing pulse
  },
  
  // Rotation for loading and active states
  rotation: {
    quarter: '90deg',
    half: '180deg',
    full: '360deg',
  },
  
  // Transform utilities
  transform: {
    slideUp: 'translateY(-10px)',
    slideDown: 'translateY(10px)',
    slideLeft: 'translateX(-10px)',
    slideRight: 'translateX(10px)',
  },
};

// Modern Glass Morphism Effects for IoT UI
export const glassEffects = {
  // Subtle glass for cards
  card: {
    backgroundColor: colors.surfaceGlass,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backdropFilter: 'blur(10px)',
  },
  
  // Strong glass for overlays
  overlay: {
    backgroundColor: 'rgba(11, 14, 26, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    backdropFilter: 'blur(20px)',
  },
  
  // Accent glass with cyan tint
  accent: {
    backgroundColor: 'rgba(0, 229, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.2)',
    backdropFilter: 'blur(8px)',
  },
};

// Gradient Definitions for Modern IoT Look
export const gradients = {
  // Primary brand gradient
  primary: ['#00E5FF', '#6366F1'],
  primaryVertical: ['#00E5FF', '#4F46E5'],
  
  // Success gradient
  success: ['#10B981', '#059669'],
  
  // Warning gradient  
  warning: ['#F59E0B', '#D97706'],
  
  // Error gradient
  error: ['#EF4444', '#DC2626'],
  
  // Background overlay gradients
  darkOverlay: ['rgba(11, 14, 26, 0)', 'rgba(11, 14, 26, 0.9)'],
  lightOverlay: ['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.1)'],
  
  // Subtle surface gradients
  surface: ['#151B2E', '#1E2740'],
  surfaceReverse: ['#1E2740', '#151B2E'],
};

// Advanced Border Radius System
export const borderRadius = {
  none: 0,
  xs: 4,      // Small elements
  sm: 6,      // Buttons, inputs
  md: 8,      // Cards
  lg: 12,     // Large cards
  xl: 16,     // Modals
  xxl: 24,    // Hero elements
  full: 9999, // Circular elements
};

// Smart Home IoT Component Styles
export const componentStyles = {
  // Modern IoT Card Base Style
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.medium,
  },
  
  // Glass Morphism Card for Premium Feel
  cardGlass: {
    ...glassEffects.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    ...shadows.subtle,
  },
  
  // Active Device Card with Glow
  cardActive: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: spacing.md,
    ...shadows.glow,
  },
  
  // Modern Button Styles
  button: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.small,
  },
  
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  buttonGhost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // IoT Status Indicators
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: spacing.xs,
  },
  
  statusOnline: {
    backgroundColor: colors.online,
    ...shadows.glowSuccess,
  },
  
  statusOffline: {
    backgroundColor: colors.offline,
    ...shadows.glowError,
  },
  
  statusStandby: {
    backgroundColor: colors.standby,
  },
  
  // Device Control Toggles
  toggle: {
    width: 50,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.inactive,
    padding: 2,
    justifyContent: 'center',
  },
  
  toggleActive: {
    backgroundColor: colors.primary,
    ...shadows.glowSoft,
  },
  
  toggleThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    ...shadows.small,
  },
  
  // Modern Input Fields
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.body1.fontSize,
    color: colors.textPrimary,
  },
  
  inputFocused: {
    borderColor: colors.primary,
    ...shadows.glowSoft,
  },
  
  // Sensor Value Display
  sensorCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
    minHeight: 80,
    ...shadows.small,
  },
  
  sensorValue: {
    ...typography.numericLarge,
    color: colors.textAccent,
    marginBottom: spacing.xs,
  },
  
  sensorLabel: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  
  // Room Thumbnail with Modern Overlay
  roomThumbnail: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    position: 'relative',
  },
  
  roomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(11, 14, 26, 0.8)',
    padding: spacing.sm,
    backdropFilter: 'blur(10px)',
  },
  
  // Navigation Bar Enhancement
  navBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    ...shadows.large,
  },
  
  // Loading States
  shimmer: {
    backgroundColor: colors.surfaceLight,
    borderRadius: borderRadius.sm,
  },
  
  // Alert/Notification Cards
  alertCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderLeftWidth: 4,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.medium,
  },
  
  alertSuccess: {
    borderLeftColor: colors.success,
  },
  
  alertWarning: {
    borderLeftColor: colors.warning,
  },
  
  alertError: {
    borderLeftColor: colors.error,
  },
  
  alertInfo: {
    borderLeftColor: colors.primary,
  },
};

// Responsive common component styles - improved
export const getResponsiveStyles = (width = screenWidth) => {
  const deviceType = getDeviceType(width);
  const simpleDeviceType = getSimpleDeviceType(width);
  const responsivePadding = getResponsivePadding(width);
  const responsiveDimensions = getDimensions(width);
  const controlColumns = getControlColumns(width);
  const roomColumns = getRoomColumns(width);
  
  return {
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: responsivePadding,
      maxWidth: deviceType === 'desktop' || deviceType === 'wide' || deviceType === 'ultrawide' ? 1200 : '100%',
      alignSelf: 'center',
      width: '100%',
    },
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    responsiveGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: deviceType === 'small' || deviceType === 'mobile' ? 'space-between' : 'flex-start',
      gap: getResponsiveSpacing('md', width),
    },
    controlGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: getResponsiveSpacing('sm', width),
    },
    roomGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: roomColumns === 1 ? 'center' : 'space-between',
      gap: getResponsiveSpacing('md', width),
    },
    responsiveCard: {
      width: simpleDeviceType === 'desktop' ? `${100/4 - 2}%` : 
             simpleDeviceType === 'tablet' ? `${100/3 - 2}%` : 
             `${100/2 - 1}%`,
      marginBottom: getResponsiveSpacing('md', width),
      minHeight: responsiveDimensions.cardMinHeight,
    },
    controlCard: {
      width: `${100/controlColumns - 2}%`,
      marginBottom: getResponsiveSpacing('sm', width),
      minHeight: responsiveDimensions.smallCardHeight,
    },
    roomCard: {
      width: roomColumns === 1 ? '100%' : `${100/roomColumns - 2}%`,
      marginBottom: getResponsiveSpacing('md', width),
      minHeight: responsiveDimensions.cardMinHeight,
    },
    mainCard: {
      width: '100%',
      marginBottom: getResponsiveSpacing('lg', width),
      minHeight: responsiveDimensions.cardMinHeight * 1.2,
    },
  };
};

// Common component styles - backward compatibility
export const commonStyles = {
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: dimensions.cardBorderRadius,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.medium,
  },
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: dimensions.buttonBorderRadius,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: dimensions.buttonHeight,
    ...shadows.small,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: dimensions.borderRadius,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: dimensions.inputHeight,
    color: colors.textPrimary,
    fontSize: fontScale(16),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spaceBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
};

export default {
  // Core responsive utilities
  wp,
  hp,
  fontScale,
  spacing,
  dimensions,
  getDimensions,
  
  // Modern design system
  colors,
  typography,
  shadows,
  animations,
  glassEffects,
  gradients,
  borderRadius,
  componentStyles,
  
  // Legacy compatibility  
  commonStyles,
  
  // Screen utilities
  screenWidth,
  screenHeight,
  
  // Responsive helpers
  getResponsiveStyles,
  getResponsivePadding,
  getResponsiveSpacing,
  getDeviceType,
  getSimpleDeviceType,
  getResponsiveColumns,
  getControlColumns,
  getRoomColumns,
  BREAKPOINTS,
};