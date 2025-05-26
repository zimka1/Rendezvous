import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    Image,
    ActivityIndicator,
    StyleSheet
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import { SERVER_IP } from "../../config";
import { Keyboard, TouchableWithoutFeedback } from "react-native";
import { useUser } from "../../context/UserContext";
import { Platform } from "react-native";
import FloatingInput from "../../components/FloatingEditableInput";
import FloatingDatePicker from "../../components/FloatingDatePicker";
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useLocalSearchParams } from "expo-router";
import { themes } from "../../components/colors";

/**
 * Allows users to edit their profile details such as name, nickname, birthday, and bio.
 * Retrieves current profile data and photo using the user ID from the route parameters.
 * Uses `UserContext` to access authentication tokens and theme preferences.
 *
 * Features:
 * - Fetches and pre-fills the current user data and profile photo
 * - Submits updated user data to the server using a PUT request
 * - Displays loading indicators and handles errors gracefully
 * - Dynamically styles UI elements based on the current theme
 *
 * @param id - The ID of the user for changing its profile settings
 * @returns JSX component for changing the profile info of user.
 */
export default function EditProfileScreen() {
    const { userId, token, theme } = useUser();
    const router = useRouter();
    const { id } = useLocalSearchParams();

    const [name, setName] = useState("");
    const [nickname, setNickname] = useState("");
    const [birthday, setBirthday] = useState("");
    const [bio, setBio] = useState("");
    const [birthdayDate, setBirthdayDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [userPhoto, setUserPhoto] = useState<string | null>(null);
    const [loadingPhoto, setLoadingPhoto] = useState(true);


    const currentTheme = themes[theme];


    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
        },
        scroll: {
            alignItems: 'center',
            paddingRight: 24,
            paddingLeft: 24,
        },
        headerText: {
            color: "#fff",
            fontSize: 40,
            fontWeight: "bold",
        },
        editInput: {
            width: "90%",
            paddingVertical: 12,
            paddingHorizontal: 16,
            backgroundColor: "#2a2a2a",
            color: "#fff",
            borderRadius: 10,
            marginBottom: 16,
            fontSize: 16,
        },
        photoEdit: {
            width: 150,
            height: 150,
            display: 'flex',
            borderRadius: 120,
            marginTop: 10,
            backgroundColor: currentTheme.inputColor,
        },
        photoImage: {
            width: '100%',
            height: '100%',
            borderRadius: 120,
        },
        avatarInitialEdit: {
            color: currentTheme.textColor,
            fontSize: 50,
            lineHeight: 150,
            fontWeight: "bold",
            marginLeft: 'auto',
            marginRight: 'auto',
        },
        changePhotoLink: {
            paddingVertical: 10,
        },
        changePhotoText: {
            color: currentTheme.textLinkColor,
            fontSize: 20,
            marginBottom: 10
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
        dateInput: {
            width: "100%",
            borderWidth: 1,
            borderColor: "#444",
            borderRadius: 12,
            paddingHorizontal: 16,
            paddingVertical: 18,
            marginBottom: 16,
            backgroundColor: currentTheme.inputColor,
        },

    });

    // Fetch user photo (same as in ChatListScreen)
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
        const fetchUser = async () => {
            try {
                const [userRes, photo] = await Promise.all([
                    fetch(`${SERVER_IP}/get_user?id=${id}`, {
                        method: 'GET',
                        headers: {
                            Authorization: "Bearer " + token,
                        },
                    }),
                    fetchUserPhoto(Number(id))
                ]);

                const text = await userRes.text();
                const data = JSON.parse(text);

                setName(data.name);
                setNickname(data.nickname);
                setBirthday(data.birthday);
                setBio(data.bio);
                setUserPhoto(photo);
            } catch (e) {
                Alert.alert("Error loading profile");
            } finally {
                setLoadingPhoto(false);
            }
        };

        fetchUser();
    }, []);

    const handleSave = async () => {
        try {
            const res = await fetch(`${SERVER_IP}/update_user`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: "Bearer " + token,
                },
                body: JSON.stringify({
                    id: Array.isArray(id) ? parseInt(id[0]) : parseInt(id),
                    name,
                    nickname,
                    birthday,
                    bio,
                }),
            });

            if (!res.ok) {
                const err = await res.text();
                throw new Error(err);
            }

            router.replace(`../profile/${id}`);
        } catch (e: any) {
            Alert.alert("Error", e.message);
        }
    };

    const onChangeDate = (event, selectedDate) => {
        const currentDate = selectedDate || birthdayDate;
        setShowDatePicker(Platform.OS === "ios");
        setBirthdayDate(currentDate);
        const formatted = currentDate.toISOString().split("T")[0];
        setBirthday(formatted);
    };

    // Get first letter for placeholder
    const firstLetter = name?.charAt(0)?.toUpperCase() || '?';
    const hasPhoto = userPhoto && userPhoto.startsWith('data:image');

    if (loadingPhoto) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color="#FF4081" />
            </SafeAreaView>
        );
    }

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <TouchableWithoutFeedback
                onPress={() => {
                    Keyboard.dismiss();
                    setShowDatePicker(false);
                }}
            >
                <SafeAreaView style={styles.container}>
                    <KeyboardAwareScrollView
                        contentContainerStyle={styles.scroll}
                        enableOnAndroid={true}
                        extraScrollHeight={60}
                        keyboardOpeningTime={0}
                        keyboardShouldPersistTaps="handled"
                        enableAutomaticScroll={true}
                    >
                        <Text style={[styles.headerText, { alignSelf: "center", marginBottom: 16 }]}>
                            Change info
                        </Text>

                        {/* Photo display - shows photo if available, otherwise shows initial */}
                        <View style={styles.photoEdit}>
                            {hasPhoto ? (
                                <Image
                                    source={{ uri: userPhoto }}
                                    style={styles.photoImage}
                                    onError={() => setUserPhoto(null)}
                                />
                            ) : (
                                <Text style={styles.avatarInitialEdit}>
                                    {firstLetter}
                                </Text>
                            )}
                        </View>

                        <TouchableOpacity
                            onPress={() => router.push(`../updatePhoto`)}
                            style={styles.changePhotoLink}
                        >
                            <Text style={styles.changePhotoText}>Change photo</Text>
                        </TouchableOpacity>

                        <FloatingInput label="Name" value={name} onChangeText={setName} />
                        <FloatingInput label="Nick" value={nickname} onChangeText={setNickname} />
                        <FloatingDatePicker
                            label="Date of birth"
                            value={birthday}
                            onChange={(formattedDate, rawDate) => {
                                setBirthday(formattedDate);
                                setBirthdayDate(rawDate);
                            }}
                        />

                        <FloatingInput
                            label="About you"
                            value={bio}
                            onChangeText={setBio}
                            multiline
                            numberOfLines={3}
                        />

                        <LinearGradient
                            colors={["#F77F00", "#FF4081"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.buttonWrapper}
                        >
                            <TouchableOpacity style={styles.button} onPress={handleSave}>
                                <Text style={styles.buttonText}>Save</Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </KeyboardAwareScrollView>
                </SafeAreaView>
            </TouchableWithoutFeedback>
        </>
    );
}