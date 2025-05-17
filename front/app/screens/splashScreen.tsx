import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../context/UserContext';
import { themes } from "../components/colors";

/**
 * SplashScreen component.
 * 
 * This screen is displayed immediately after a user scans a valid QR code.
 * It presents a smooth animation featuring the "SIP & SPARK" title, followed by
 * the user's table number. After the animation sequence completes, the app navigates
 * automatically to the main display.
 * 
 * Animation sequence:
 * - Fade and scale in the title text ("Sip & Spark")
 * - After a delay, fade out the title and fade in the table number
 * - Automatically redirect to the main screen after a few seconds
 * 
 * This screen is purely visual and intended to enhance the onboarding experience
 * for users arriving at a table.
 *
 * @returns {JSX.Element} A React component with timed animations and auto-navigation.
 */

const SplashScreen = () => {
  const [titleAnim] = useState(new Animated.Value(0));
  const [tableAnim] = useState(new Animated.Value(0));
  const router = useRouter();
  const { tableNum, theme} = useUser();
  const currentTheme = themes[theme];

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: currentTheme.containerColor,
    },
    titleContainer: {
      position: 'absolute',
      alignItems: 'center',
    },
    sip: {
      fontSize: 60,
      fontWeight: 'bold',
      color: currentTheme.textColor,
      marginBottom: 4,
    },
    and: {
      fontSize: 48,
      color: currentTheme.textColor,
      marginBottom: 4,
    },
    spark: {
      fontSize: 60,
      fontWeight: 'bold',
      color: currentTheme.textColor,
    },
    tableContainer: {
      alignItems: 'center',
    },
    tableText: {
      fontSize: 30,
      color: currentTheme.textColor,
      marginBottom: 10,
    },
    tableNum: {
      fontSize: 72,
      fontWeight: 'bold',
      color: currentTheme.textColor,
    },
  });
  

  useEffect(() => {
    // Animation of title appearing
    Animated.timing(titleAnim, {
      toValue: 1,
      duration: 1000,
      easing: Easing.out(Easing.exp),
      useNativeDriver: true,
    }).start();

    // After two seconds starting the trnasition
    setTimeout(() => {
      // Animation of disappearing of title
      Animated.timing(titleAnim, {
        toValue: 0,
        duration: 500,
        easing: Easing.in(Easing.exp),
        useNativeDriver: true,
      }).start(() => {
        // After title is gone displaying the table number
        Animated.timing(tableAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        }).start();
      });
    }, 2000);

    // Transition after 5 seconds
    const timeout = setTimeout(() => {
      router.replace('./mainDisplay');
    }, 5000);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <View style={styles.container}>
      {/* Title Sip & Spark */}
      <Animated.View style={[
        styles.titleContainer,
        {
          opacity: titleAnim,
          transform: [{
            scale: titleAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.8, 1]
            })
          }]
        }
      ]}>
        <Text style={styles.sip}>Sip</Text>
        <Text style={styles.and}>&</Text>
        <Text style={styles.spark}>Spark</Text>
      </Animated.View>

      {/* Table number */}
      <Animated.View style={[
        styles.tableContainer,
        {
          opacity: tableAnim,
          transform: [{
            translateY: tableAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [20, 0]
            })
          }]
        }
      ]}>
        <Text style={styles.tableText}>Table Number</Text>
        <Text style={styles.tableNum}>{tableNum}</Text>
      </Animated.View>
    </View>
  );
};


export default SplashScreen;