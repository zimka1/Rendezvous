import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import styles from "./profileStyle";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from './config';
import { useUser } from './context/UserContext'; // предполагается, что ты хранишь user_id

export default function ProfileScreen() {
  const { userId, token } = useUser();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        console.log(userId)
        const response = await fetch(`${SERVER_IP}/get_user`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            "Authorization": "Bearer " + token,
          },
          body: JSON.stringify({ user_id: userId }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch user data');
        }

        const text = await response.text();
        console.log("Server raw response:", text);
        const data = JSON.parse(text); // вручную
        setUser(data);
      } catch (error: any) {
        Alert.alert('Error', error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [userId]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#FF4081" />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={{ color: '#fff' }}>User not found</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profileSection}>
          <Image source={{ uri: `${SERVER_IP}/get_photo` }} style={styles.avatar} />

          <View style={styles.infoBlock}>
            <Text style={styles.label}>Name:</Text>
            <Text style={styles.value}>{user.name}</Text>

            <Text style={styles.label}>Sex:</Text>
            <Text style={styles.value}>{user.sex}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardLabel}>Nick:</Text>
            <Text style={styles.cardValue}>{user.nickname}</Text>

            <View style={styles.divider} />

            <Text style={styles.cardLabel}>Date of birth:</Text>
            <Text style={styles.cardValue}>{user.birthday}</Text>

            <View style={styles.divider} />

            <Text style={styles.cardLabel}>About yourself:</Text>
            <Text style={styles.cardBio}>{user.bio}</Text>
          </View>

          <LinearGradient
            colors={["#F77F00", "#FF4081"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.buttonWrapper}
          >
            <TouchableOpacity style={styles.button}>
              <Text style={styles.buttonText}>Change</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
