// components/Layout.tsx
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { SettingsIcon, ProfileIcon, HeartIcon, ChatIcon } from './chatListIcons'
import { useUser } from '../context/UserContext'
import { themes } from './colors'


interface HeaderProps {
  title?: string
  /** optional icon to render on the right */
  LeftIcon?: React.FC<{ size?: number; color?: string }>
}

/**
 * `Header` is a reusable component that sticks to the top of the screen and displays a page title,
 * an optional icon on the left, and a settings button on the right. 
 * On the main display it will display table icon and the table number.
 * 
 * The settings icon navigates to the `/screens/settings` route when pressed.
 * The appearance is themed using the current user theme.
 * 
 * 
 * @param {HeaderProps}
 * 
 * @example
 * ```tsx
 * <Header title="Chat" />
 * ```
 */

// Sticks to the top, full-width background #000
export function Header({
  title,
  LeftIcon,
}: HeaderProps) {
  const router = useRouter()
  const isSettings = title?.toLowerCase() === "settings"
  const { theme } = useUser()
  const currentTheme = themes[theme]

  const styles = StyleSheet.create({
    headerContainer: {
      width: "100%",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: currentTheme.headerFooterColor,
      padding: 15,
      borderBottomWidth: 1,
      borderBottomColor: "#333",
    },
    titleAndIconContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2, 
    },
    headerInner: {
      width: "90%",
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    settingsIcon: {
  
    },
    headerText: {
      color: currentTheme.titleColor,
      fontSize: 27,
      fontWeight: "bold",
    },
  })
  
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerInner}>
      <View style={styles.titleAndIconContainer}>
      {title && (
        <Text style={styles.headerText}>{title}</Text>
      )}
      {LeftIcon && (
        <TouchableOpacity>
          <LeftIcon size={45} color={currentTheme.footerIconsOffColor} />
        </TouchableOpacity>
      )}
    </View>
        <TouchableOpacity onPress={() => router.replace(`/screens/settings`)}>
          <SettingsIcon size={35} color={isSettings ? currentTheme.footerIconsOnColor : currentTheme.footerIconsOffColor} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

// Sticks to the bottom, full-width background #000
interface FooterProps {
  active?: "chat" | "match" | "profile",
  enableMainDisplay?: true | false
}

/**
 * `Footer` is a bottom navigation bar that provides quick access to key sections: Chat, Match (or QR Scanner), and Profile.
 * 
 * It adapts its layout based on screen size (tablet vs. phone) and highlights the currently active section.
 * 
 * The heart icon can either link to a main display or QR code scanner depending if user is currently in the bar.
 * 
 * @component
 * 
 * @param {"chat" | "match" | "profile"} [active] - Indicates the currently active tab to highlight.
 * @param {boolean} [enableMainDisplay] - If true, the match icon links to `/screens/mainDisplay`; otherwise to `/screens/qrCodeScanner`.
 * 
 * @example
 * ```tsx
 * <Footer active="chat" enableMainDisplay />
 * ```
 */
export function Footer({ active, enableMainDisplay }: FooterProps) {
  const router = useRouter()
  const { userId } = useUser()
  const { theme } = useUser()
  const currentTheme = themes[theme]
  const screenWidth = Dimensions.get("window").width;

  const isTablet = screenWidth >= 768;

  const styles = StyleSheet.create({
    footer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      height: 70,
      flexDirection: "row",
      backgroundColor: currentTheme.headerFooterColor,
      justifyContent: "space-around",
      alignItems: "center",
      borderTopColor: "#222",
      borderTopWidth: 1,
    },
    footerIcon: {
      fontSize: 22,
      color: "#fff",
    },
  })

  const handleWidth = () => {
    if (isTablet) {
      router.replace(`/screens/tabletChat/${userId}`);
    } else {
      router.replace(`/screens/chatList`);
    }
  };
  
  return (
    <View style={styles.footer}>
      <TouchableOpacity>
        <Text style={styles.footerIcon}  onPress={handleWidth}>
          <ChatIcon size={40} color={active === "chat" ? currentTheme.footerIconsOnColor : currentTheme.footerIconsOffColor} />
        </Text>
      </TouchableOpacity>
      {enableMainDisplay ? (
        <TouchableOpacity onPress={() => router.replace(`/screens/mainDisplay`)}>
        <Text style={styles.footerIcon}>
          <HeartIcon size={40} color={active === "match" ? currentTheme.footerIconsOnColor : currentTheme.footerIconsOffColor} />
        </Text>
      </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={() => router.replace(`/screens/qrCodeScanner`)}>
        <Text style={styles.footerIcon}>
          <HeartIcon size={40} color={active === "match" ? currentTheme.footerIconsOnColor : currentTheme.footerIconsOffColor} />
        </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => router.replace(`/screens/profile/${userId}`)}>
        <Text style={styles.footerIcon}>
          <ProfileIcon size={40} color={active === "profile" ? currentTheme.footerIconsOnColor : currentTheme.footerIconsOffColor} />
        </Text>
      </TouchableOpacity>
    </View>
  )
}


