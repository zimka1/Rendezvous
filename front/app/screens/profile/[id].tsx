import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    ScrollView,
} from 'react-native';
import styles from "../../styles/profileStyle";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from '../../config';
import { Stack, useRouter } from "expo-router";
import { useUser } from '../../context/UserContext';
import {
    SettingsIcon,
    ProfileIcon,
    HeartIcon,
    ChatIcon,
} from "../../components/chatListIcons";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function ProfileScreen() {
    const router = useRouter();
    const { userId, token } = useUser();
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [userPhoto, setUserPhoto] = useState<string | null>(null);
    const { id } = useLocalSearchParams();

    // Function to fetch user photo (same as in ChatListScreen)
    const fetchUserPhoto = async (userId: number): Promise<string | null> => {
        try {
            const response = await fetch(`${SERVER_IP}/get_photo?id=${userId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (!response.ok) {
                throw new Error('Failed to fetch photo');
            }
            
            const blob = await response.blob();
            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64data = reader.result as string;
                    resolve(base64data);
                };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            console.error('Error fetching photo:', error);
            return null;
        }
    };

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                // Fetch both user info and photo in parallel
                const [infoResponse, photo] = await Promise.all([
                    fetch(`${SERVER_IP}/get_user?id=${id}`, {
                        method: "GET",
                        headers: {
                            Authorization: "Bearer " + token,
                        },
                    }),
                    fetchUserPhoto(Number(id))
                ]);

                if (!infoResponse.ok) {
                    throw new Error('Failed to fetch user data');
                }

                const text = await infoResponse.text();
                const data = JSON.parse(text);
                setUser(data);
                setUserPhoto(photo);
            } catch (error: any) {
                Alert.alert('Error', error.message);
            } finally {
                setLoading(false);
            }
        };

        fetchUserData();
    }, [userId, id, token]);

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

    // Get first letter for placeholder
    const firstLetter = user?.name?.charAt(0)?.toUpperCase() || '?';
    const hasPhoto = userPhoto && userPhoto.startsWith('data:image');

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: "#111" }}>
                <View style={styles.container}>
                    <View style={styles.header}>
                        <View style={styles.header_container}>
                            {String(id) === String(userId) ? (
                                <Text style={styles.headerText}>Profile</Text>
                            ) : (
                                <TouchableOpacity onPress={() => router.replace(`../chat/${id}`)}>
                                    <Ionicons name="arrow-back" size={24} color="#FF5F7E" />
                                </TouchableOpacity>
                            )}
                            <Text style={styles.settingsIcon}>
                                <SettingsIcon size={30} color="#B3B3B3" />
                            </Text>
                        </View>
                    </View>
                    <ScrollView contentContainerStyle={styles.scroll}>
                        <View style={styles.profileSection}>
                            <View style={styles.mainInfo}>
                                {/* Photo or Initial */}
                                {hasPhoto ? (
                                    <Image 
                                        source={{ uri: userPhoto }} 
                                        style={styles.photo}
                                        onError={() => setUserPhoto(null)}
                                    />
                                ) : (
                                    <View style={styles.photo}>
                                        <Text style={styles.avatarInitial}>
                                            {firstLetter}
                                        </Text>
                                    </View>
                                )}

                                <View style={styles.infoBlock}>
                                    <Text style={styles.label}>Name:</Text>
                                    <Text style={[styles.value, { marginBottom: 30 }]}>{user.name}</Text>

                                    <Text style={styles.label}>Sex:</Text>
                                    <Text style={styles.value}>{user.sex}</Text>
                                </View>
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

                            {String(id) === String(userId) && (
                                <LinearGradient
                                    colors={["#F77F00", "#FF4081"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.buttonWrapper}
                                >
                                    <TouchableOpacity style={styles.button} onPress={() => router.replace(`../editProfile/${id}`)}>
                                        <Text style={styles.buttonText}>Change</Text>
                                    </TouchableOpacity>
                                </LinearGradient>
                            )}
                        </View>
                    </ScrollView>
                    <View style={styles.footer}>
                        <TouchableOpacity onPress={() => router.replace("../chatList")}>
                            <Text style={styles.footerIcon}>
                                <ChatIcon size={40} color="#B3B3B3" />
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity>
                            <Text style={styles.footerIcon}>
                                <HeartIcon size={40} color="#B3B3B3" />
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => router.replace(`../profile/${userId}`)}>
                            <Text style={styles.footerIcon}>
                                <ProfileIcon size={40} color="#F77F00" />
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        </>
    );
}