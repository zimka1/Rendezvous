import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    ScrollView,
    Dimensions
} from 'react-native';
import { StyleSheet } from "react-native";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from '../../config';
import { Stack, useRouter } from "expo-router";
import { useUser } from '../../context/UserContext';
import {
    SettingsIcon,
} from "../../components/chatListIcons";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Header, Footer } from '../../components/menu';
import { themes } from "../../components/colors";

/**
 * Displays a detailed user profile, including avatar, name, email, status, and bio.
 * Uses the `userId` and `token` from the `UserContext` to fetch user information from the server.
 * Also loads and displays the user's profile picture, if available.
 *
 * Features:
 * - Fetches and renders user information and photo based on the user ID from URL params.
 * - Responsive design with styled cards and buttons using dynamic theming.
 * - Handles loading and error states gracefully.
 *
 * @param id - The ID of the user for showing its profile settings
 * @returns JSX component for displaying the profile info of user.
 */
export default function ProfileScreen() {
    const router = useRouter();
    const { userId, token, theme, inBar} = useUser();
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [userPhoto, setUserPhoto] = useState<string | null>(null);
    const { id } = useLocalSearchParams();

    const currentTheme = themes[theme];

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
        },
        header: {
            width: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
            backgroundColor: currentTheme.headerFooterColor,
            borderBottomWidth: 1,
            borderBottomColor: "#333",
        },
        header_container: {
            width: "90%",
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
        },
        settingsIcon: {
    
        },
        scroll: {
            alignItems: 'center',
            padding: 24,
        },
        profileSection: {
            alignItems: 'center',
            width: '100%',
        },
        mainInfo: {
            display: 'flex',
            width: '80%',
            justifyContent: 'center',
            alignItems: 'center',
        },
        avatar: {
            width: 150,
            height: 150,
            borderRadius: 60,
            marginBottom: 16,
        },
        photo: {
            display: 'flex',
            width: 150,
            height: 150,
            borderRadius: 120,
            backgroundColor: currentTheme.avatarBackground,
        },
        avatarInitial: {
            color: currentTheme.textColor,
            fontSize: 50,
            lineHeight: 150,
            fontWeight: "bold",
            marginLeft: 'auto',
            marginRight: 'auto',
        },
        infoBlock: {
        },
        label: {
            color: '#aaa',
            fontSize: 20,
        },
        value: {
            color: currentTheme.textColor,
            fontSize: 24,
            fontWeight: 'bold',
            marginBottom: 8,
        },
        card: {
            width: '90%',
            borderColor: currentTheme.profileCardColor,
            borderWidth: 1,
            borderRadius: 16,
            padding: 16,
            marginBottom: 24,
        },
        cardLabel: {
            color: '#aaa',
            fontSize: 20,
        },
        cardValue: {
            color: currentTheme.profileCardColor,
            fontSize: 24,
            fontWeight: 'bold',
            marginBottom: 0,
        },
        cardBio: {
            color: currentTheme.profileCardColor,
            fontSize: 14,
            lineHeight: 18,
        },
        divider: {
            height: 1,
            backgroundColor: currentTheme.profileCardColor,
            marginVertical: 8,
        },
        buttonWrapper: {
            width: 130,
            height: 60,
            marginLeft: 'auto',
            marginRight: 'auto',
            borderRadius: 10,
        },
        button: {
            borderRadius: 12,
            alignItems: "center",
        },
        buttonText: {
            lineHeight: 60,
            color: "white",
            fontSize: 16,
        },
        footer: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 70,
            flexDirection: "row",
            backgroundColor: "#111",
            justifyContent: "space-around",
            alignItems: "center",
            borderTopColor: "#222",
            borderTopWidth: 1,
        },
        footerIcon: {
            fontSize: 22,
            color: "#fff",
        },
    });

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
            if(token === null){ return; }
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
                    console.log(infoResponse.status);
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


    const screenWidth = Dimensions.get("window").width;

    const isTablet = screenWidth >= 768;

    const handleWidth = () => {
        if (isTablet) {
          router.replace(`/screens/tabletChat/${id}`);
        } else {
          router.replace(`/screens/chat/${id}`);
        }
      };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
                <View style={styles.container}>
                    {String(id) === String(userId) ? (
                        <Header title='Profile' />
                    ) : (
                        <View style={styles.header}>
                            <View style={styles.header_container}>
                                <TouchableOpacity onPress={handleWidth}>
                                    <Ionicons name="arrow-back" size={40} color={currentTheme.myMessageColor} />
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => router.replace(`/screens/settings`)}>
                                    <Text style={styles.settingsIcon}>
                                        <SettingsIcon size={40} color={currentTheme.footerIconsOffColor} />
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}>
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
                                    <Text style={[styles.value, { marginTop: 10 }]}>{user.name}</Text>
                                </View>
                            </View>


                            <View style={styles.card}>
                                <Text style={styles.cardLabel}>Nick:</Text>
                                <Text style={styles.cardValue}>{user.nickname}</Text>

                                <View style={styles.divider} />

                                <Text style={styles.cardLabel}>Sex:</Text>
                                <Text style={styles.cardValue}>{user.sex}</Text>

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
                    <Footer active="profile" enableMainDisplay={inBar} />
                </View>
            </SafeAreaView>
        </>
    );
}



