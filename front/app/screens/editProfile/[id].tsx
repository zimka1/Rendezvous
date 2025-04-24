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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import { SERVER_IP } from "../../config";
import styles from "../../styles/profileEditStyle";
import { Keyboard, TouchableWithoutFeedback } from "react-native";
import { useUser } from "../../context/UserContext";
import { Platform } from "react-native";
import FloatingInput from "../../components/FloatingEditableInput";
import FloatingDatePicker from "../../components/FloatingDatePicker";
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useLocalSearchParams } from "expo-router";

export default function EditProfileScreen() {
    const { userId, token } = useUser();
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
                        enableOnAndroid
                        extraScrollHeight={40}
                        keyboardShouldPersistTaps="handled"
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