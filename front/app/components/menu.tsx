// components/Layout.tsx
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { SettingsIcon, ProfileIcon, HeartIcon, ChatIcon } from './chatListIcons'
import { useUser } from '../context/UserContext'

interface HeaderProps {
    title?: string
    /** optional icon to render on the right */
    LeftIcon?: React.FC<{ size?: number; color?: string }>
}

// Sticks to the top, full-width background #000
export function Header({
    title,
    LeftIcon,
  }: HeaderProps) {
  const router = useRouter()
  return (
    <SafeAreaView style={styles.headerContainer}>
      <View style={styles.headerInner}>
      {title ? (
          <Text style={styles.headerText}>{title}</Text>
        ) : LeftIcon ? (
          <TouchableOpacity>
            <LeftIcon size={55} color="#fff" />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={() => {/* open settings */}}>
          <SettingsIcon size={40} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

// Sticks to the bottom, full-width background #000
export function Footer() {
  const router = useRouter()
  const { userId } = useUser()
  return (
    <SafeAreaView style={styles.footerContainer} edges={['bottom']}>
      <View style={styles.footerInner}>
        <TouchableOpacity onPress={() => router.replace('./chatList')}>
          <ChatIcon size={40} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.replace('./favorites')}>
          <HeartIcon size={40} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.replace(`./profile/${userId}`)}>
          <ProfileIcon size={40} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    backgroundColor: '#000',
    borderBottomColor: '#333',
    zIndex: 100,
    paddingVertical: -20,
  },
  headerInner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: 22,
    paddingLeft: 10,
    paddingRight: 20,
    marginBottom: -4,
  },
  headerText: {
    color: '#fff',
    fontSize: 25,
    fontWeight: 'bold',
  },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#000',
    borderTopWidth: 1,
    borderTopColor: '#333',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 0,
    zIndex: 100,
  },
  footerInner: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    height: '100%',
    alignItems: 'flex-start',   // align icons to top of footer bar
    paddingHorizontal: 4,
    paddingTop: 10,              // smaller top padding
    paddingBottom: 7,          // larger bottom padding
  },
})
