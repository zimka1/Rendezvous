import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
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

    const [name, setName] = useState("");
    const [nickname, setNickname] = useState("");
    const [birthday, setBirthday] = useState("");
    const [bio, setBio] = useState("");
    const [birthdayDate, setBirthdayDate] = useState(new Date());

    const [showDatePicker, setShowDatePicker] = useState(false);

    const { id } = useLocalSearchParams();



    useEffect(() => {
        const fetchUser = async () => {
            try {
                const res = await fetch(`${SERVER_IP}/get_user?id=${id}`, {
                    method: 'GET', 
                    headers: {
                        Authorization: "Bearer " + token,
                    },
                });

                const text = await res.text();
                const data = JSON.parse(text);

                setName(data.name);
                setNickname(data.nickname);
                setBirthday(data.birthday);
                setBio(data.bio);
            } catch (e) {
                Alert.alert("Error loading profile");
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
                            <View style={[styles.photoEdit]}>
                                <Text style={[styles.avatarInitialEdit]}>
                                    {name.charAt(0).toUpperCase()}
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={() => router.replace()}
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
