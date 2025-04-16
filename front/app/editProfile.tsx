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
import { useUser } from "./context/UserContext";
import { Stack, useRouter } from "expo-router";
import { SERVER_IP } from "./config";
import styles from "./profileEditStyle";

import FloatingInput from "./FloatingEditableInput"


export default function EditProfileScreen() {
    const { userId, token } = useUser();
    const router = useRouter();

    const [name, setName] = useState("");
    const [nickname, setNickname] = useState("");
    const [birthday, setBirthday] = useState("");
    const [bio, setBio] = useState("");

    useEffect(() => {
        const fetchUser = async () => {
            try {
                const res = await fetch(`${SERVER_IP}/get_user?id=${userId}`, {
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
                    id: userId,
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

            router.replace("/profile");
        } catch (e: any) {
            Alert.alert("Error", e.message);
        }
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={styles.container}>
                <ScrollView contentContainerStyle={styles.scroll}>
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
                    <FloatingInput label="Date of birth" value={birthday} onChangeText={setBirthday} />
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
                </ScrollView>
            </SafeAreaView>
        </>
    );
}
