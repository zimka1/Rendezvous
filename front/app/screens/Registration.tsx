import React, { useState, useEffect, useRef } from "react";
import {
  Keyboard,
  TouchableWithoutFeedback,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Animated,
  StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MaleIcon, FemaleIcon } from "../components/ReloadIcon";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomAlertWithOneButton } from "../components/customAlert";
import { SERVER_IP } from "../config";
import { useUser } from "../context/UserContext";
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { themes } from "../components/colors";
import * as Haptics from "expo-haptics";
import FloatingDatePicker from "../components/FloatingDatePickerForReg";
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * RegistrationScreen component
 *
 * Allows new users to register by providing their name, email, nickname, password,
 * gender, birthday, and preferences. Includes validation, error handling, theming,
 * and push notification token registration. Makes use of animated components, custom
 * date pickers, and haptic feedback for better UX. Then it proceeds to the bio display.
 * All user info will be sent from the bio screen.
 *
 * @returns {JSX.Element} A React component rendering the user registration screen
 */
export default function RegistrationScreen() {
  const router = useRouter();
  const genderHeight = useRef(new Animated.Value(70)).current;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [birthday, setBirthday] = useState("");
  const [birthdayDate, setBirthdayDate] = useState(new Date());
  const [sex, setSex] = useState("other");
  const [preference, setPreference] = useState("all");
  const [errorTitle, setErrorTitle] = useState("Error");
  const [errorMessage, setErrorMessage] = useState("");
  const [showError, setShowError] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const { setUserId, setToken, theme } = useUser();
  const currentTheme = themes[theme];

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: currentTheme.containerColor,
      justifyContent: "center",
      alignItems: "center",
    },
    title: {
      fontSize: 50,
      color: currentTheme.textColor,
      fontWeight: "medium",
      marginBottom: 20,
    },
    input: {
      backgroundColor: currentTheme.inputColor,
      color: currentTheme.textColor,
      width: "85%",
      fontSize: 24,
      padding: 15,
      borderRadius: 20,
      marginBottom: 10,
    },
    row: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    row_for_sex_and_date: {
      width: "85%",
      justifyContent: "space-between",
    },
    toggle_male: {
      backgroundColor: currentTheme.inputColor,
      borderTopLeftRadius: 20,
      borderBottomLeftRadius: 20,
      padding: 10,
      width: 45,
      zIndex: 2,
    },
    toggle_all: {
      backgroundColor: currentTheme.inputColor,
      width: 40,
      height: 40,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: "black",
      zIndex: 2,
    },
    toggle_female: {
      backgroundColor: currentTheme.inputColor,
      borderTopRightRadius: 20,
      borderBottomRightRadius: 20,
      padding: 10,
      width: 45,
      zIndex: 2,
    },
    selected_male: {
      backgroundColor: "#00C5F1",
    },
    selected_all: {
      backgroundColor: "#63C7B2",
    },
    selected_female: {
      backgroundColor: "#FF4081",
    },
    input_gender: {
      width: "100%",
    },
    lineWithText: {
      flexDirection: "row",
      width: "85%",
      alignItems: "center",
      marginVertical: 10,
    },
    line: {
      flex: 1,
      height: 1,
      backgroundColor: "#555",
      marginHorizontal: 10,
    },
    subtitle: {
      color: currentTheme.textColor,
      fontSize: 24,
    },
    row_for_pref: {
      width: "70%",
      justifyContent: "space-between",
    },
    prefButton: {
      width: 80,
      height: 60,
      backgroundColor: currentTheme.inputColor,
      borderRadius: 15,
    },
    prefText: {
      fontSize: 16,
      lineHeight: 60,
      textAlign: "center",
      color: currentTheme.textColor,
    },
    gradient: {
      marginTop: 10,
      borderRadius: 12,
    },
    button: {
      width: 130,
      height: 60,
      borderRadius: 12,
      alignItems: "center",
    },
    text: {
      lineHeight: 60,
      color: "#fff",
      fontWeight: "bold",
      fontSize: 16,
    },
    footer: {
      marginTop: 20,
      fontSize: 20,
      color: currentTheme.textLinkColor,
    },
  });

  const registerPushToken = async (token: string, userId: number) => {
    try {
        console.log("[registerPushToken] Start");

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        console.log("Existing permission:", existingStatus);

        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }

        if (finalStatus !== 'granted') {
            console.log("Permission not granted");
            return;
        }

        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: '5aba8bc5-63ce-4f1c-930d-47e73f9bf21e'
        });
        const expoPushToken = tokenData.data;
        console.log("Expo token:", expoPushToken);

        if (!expoPushToken || expoPushToken.length < 10) {
            console.warn("Invalid push token:", expoPushToken);
            return;
        }

        const res = await fetch(`${SERVER_IP}/save_push_token`, {
            method: "POST",
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                user_id: userId,
                push_token: expoPushToken
            })
        });

        console.log("Server response:", res.status);
        if (!res.ok) {
            const text = await res.text();
            console.error("Failed to save push token:", text);
            return;
        }

        if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync("default", {
                name: "default",
                importance: Notifications.AndroidImportance.HIGH,
                sound: "default",
            });
            console.log("Android channel created");
        }

        console.log("Push token saved successfully");
    } catch (e) {
        console.error("registerPushToken error:", e);
    }
};

  useEffect(() => {
    Animated.timing(genderHeight, {
      toValue: sex === "other" ? 70 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [sex]);

  const isValidEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const isValidPassword = (password: string): boolean => {
    const hasNumber = /\d/; // at least one number
    return hasNumber.test(password) && password.length >= 8;
  };

  const handleRegister = async () => {
    const required = [];
    if (!name.trim()) required.push("name");
    if (!email.trim()) required.push("email");
    if (!nickname.trim()) required.push("nickname");
    if (!password.trim()) required.push("password");
    if (!birthday.trim()) required.push("birthday");
    if (sex === "other" && !gender?.trim()) required.push("gender");

    setMissingFields(required);
    
    if (required.length > 0) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorTitle("Missing Fields");
      setErrorMessage("Please fill in all required fields.");
      setShowError(true);
      return;
    }
    if (!isValidPassword(password)){
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorTitle("Invalid Password");
      setErrorMessage("Password has to be at least 8 characters and has to contain at least one number.");
      setShowError(true);
      return;
    }
    if (!isValidEmail(email)) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setErrorTitle("Invalid Email");
      setErrorMessage("Please enter a valid email address.");
      setShowError(true);
      return;
    }

    try {
      const response = await fetch(SERVER_IP + "/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          nickname,
          password,
          sex,
          birthday,
          gender: gender || "",
          preference,
          bio: "",
        }),
      });


      if (!response.ok) {
        const status = response.status;
        const text = await response.text();
        if (status === 409) {
          setErrorTitle("Registration Error");
          setErrorMessage("This email address is already registered. Please use a different email address.");
          setShowError(true);
          return;
        } else {
          setErrorTitle("Registration Error");
          setErrorMessage("Registration failed: " + text);
          setShowError(true);
          return;
        }
      }

      const json = await response.json();
      setUserId(json.user_id);
      setToken(json.token);
      await registerPushToken(json.token, json.user_id);
      router.push("./bio");
    } catch (error: any) {
      setErrorTitle("Network Error");
      setErrorMessage(error.message);
      setShowError(true);
    }
  };

  const inputStyle = (field: string) => [styles.input, missingFields.includes(field) && { borderColor: "red", borderWidth: 2 }];

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
          <KeyboardAwareScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>Registration</Text>

            <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={currentTheme.inputLableColor} style={inputStyle("name")} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={currentTheme.inputLableColor} style={inputStyle("email")} />

            <View style={[styles.row, styles.row_for_sex_and_date]}>
              <View style={styles.row}>
                <TouchableOpacity style={[styles.toggle_male, sex === "male" && styles.selected_male]} onPress={() => setSex("male")}>
                  <MaleIcon size={20} color="#000000" />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.toggle_all, sex === "other" && styles.selected_all]} onPress={() => setSex("other")} />
                <TouchableOpacity style={[styles.toggle_female, sex === "female" && styles.selected_female]} onPress={() => setSex("female")}>
                  <FemaleIcon size={20} color="#000000" />
                </TouchableOpacity>
              </View>
              <FloatingDatePicker
                label="Date of birth"
                value={birthday}
                onChange={(formattedDate, rawDate) => {
                  setBirthday(formattedDate);
                  setBirthdayDate(rawDate);
                }}
              />
            </View>

            <Animated.View pointerEvents={sex === "other" ? "auto" : "none"} style={{ width: "85%", overflow: "hidden", height: genderHeight }}>
              {sex === "other" && (
                <TextInput
                  value={gender ?? ""}
                  onChangeText={(text) => setGender(text === "" ? null : text)}
                  placeholder="Gender"
                  placeholderTextColor={currentTheme.inputLableColor}
                  style={[...inputStyle("gender"), styles.input_gender]}
                />
              )}
            </Animated.View>

            <TextInput value={nickname} onChangeText={setNickname} placeholder="Nickname" placeholderTextColor={currentTheme.inputLableColor} style={inputStyle("nickname")} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor={currentTheme.inputLableColor} secureTextEntry style={inputStyle("password")} />

            <View style={styles.lineWithText}>
              <View style={styles.line} />
              <Text style={styles.subtitle}>My preferences</Text>
              <View style={styles.line} />
            </View>

            <View style={[styles.row, styles.row_for_pref]}>
              {['men', 'all', 'women'].map(pref => (
                <TouchableOpacity key={pref} style={[styles.prefButton, preference === pref && styles[`selected_${pref === 'men' ? 'male' : pref === 'women' ? 'female' : 'all'}`]]} onPress={() => setPreference(pref)}>
                  <Text style={styles.prefText}>{pref.charAt(0).toUpperCase() + pref.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <LinearGradient colors={["#FF4081", "#F77F00"]} start={{ x: 1.2, y: 0.5 }} end={{ x: 0, y: 1 }} locations={[0.48, 0.84]} style={styles.gradient}>
              <TouchableOpacity style={styles.button} onPress={handleRegister}>
                <Text style={styles.text}>Next</Text>
              </TouchableOpacity>
            </LinearGradient>

            <CustomAlertWithOneButton
              visible={showError}
              onClose={() => setShowError(false)}
              onConfirm={() => setShowError(false)}
              title={errorTitle}
              message={errorMessage}
              confirmText="OK"
            />

            <TouchableOpacity onPress={() => router.replace('/')}>
              <Text style={styles.footer}>Already have account</Text>
            </TouchableOpacity>
          </KeyboardAwareScrollView>
        </SafeAreaView>
      </TouchableWithoutFeedback>
    </>
  );
}
