import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { useRouter } from 'expo-router';
import { useUser } from '../context/UserContext';
import { themes } from "../components/colors";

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
    // 1. Анимация появления заголовка
    Animated.timing(titleAnim, {
      toValue: 1,
      duration: 1000,
      easing: Easing.out(Easing.exp),
      useNativeDriver: true,
    }).start();

    // 2. Через 2 секунды начинаем переход
    setTimeout(() => {
      // 3. Анимация исчезновения заголовка
      Animated.timing(titleAnim, {
        toValue: 0,
        duration: 500,
        easing: Easing.in(Easing.exp),
        useNativeDriver: true,
      }).start(() => {
        // 4. После исчезновения заголовка показываем номер стола
        Animated.timing(tableAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        }).start();
      });
    }, 2000);

    // 5. Переход через 5 секунд
    const timeout = setTimeout(() => {
      router.replace('./mainDisplay');
    }, 5000);

    return () => clearTimeout(timeout);
  }, []);

  return (
    <View style={styles.container}>
      {/* Заголовок Sip & Spark */}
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

      {/* Блок с номером стола */}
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