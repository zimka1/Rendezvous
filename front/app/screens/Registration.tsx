import React, { useState, useEffect, useRef } from "react";
import {
  Keyboard,
  TouchableWithoutFeedback,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Animated,
  StyleSheet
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


// Main registration component
export default function RegistrationScreen() {
  const router = useRouter();

  // Animation values for gender input visibility
  const genderOpacity = useRef(new Animated.Value(0)).current;

  // State variables for form fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [nickname, setNickname] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [sex, setSex] = useState("other"); // male | female | other
  const [preference, setPreference] = useState("all"); // men | women | all

  // Controls animated height for gender input based on selected sex
  const genderHeight = useRef(new Animated.Value(sex === "other" ? 70 : 0)).current;
  const [errorTitle, setErrorTitle] = useState("Error");
  const [errorMessage, setErrorMessage] = useState("");
  const [showError, setShowError] = useState(false);

  const { setUserId, setToken, theme } = useUser();

  const currentTheme = themes["light"];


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
      textAlign: "center",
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
    symbol: {
      color: "white",
      fontSize: 18,
    },
    dateInput: {
      backgroundColor: currentTheme.inputColor,
      color: currentTheme.textColor,
      width: 40,
      paddingTop: 10,
      paddingBottom: 10,
      fontSize: 15,
      textAlign: "center",
    },
    input_dd: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 0,
      borderBottomRightRadius: 0,
      borderBottomLeftRadius: 20,
    },
    input_mm: {
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: "black",
    },
    input_yy: {
      width: 60,
      borderTopLeftRadius: 0,
      borderTopRightRadius: 20,
      borderBottomRightRadius: 20,
      borderBottomLeftRadius: 0,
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
      alignItems: "center",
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

  const handleRegister = async () => {
    // if (!isValidEmail(email)) {
    //   setErrorTitle("Invalid Email");
    //   setErrorMessage("Please enter a valid email address.");
    //   setShowError(true);
    //   return;
    // }
    
    

    try {
      const response = await fetch(SERVER_IP + "/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          nickname,
          password,
          sex,
          birthday: `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
          gender: gender || "",
          preference,
          bio: "", // bio is empty at registration
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        setErrorTitle("Registration Error");
        setErrorMessage("Registration failed: " + text);
        setShowError(true);
        return;
      }
      
      

      const json = await response.json();
      console.log("Registration success:", json);

      setUserId(json.user_id);
      setToken(json.token);  

      router.push("./bio");
    } catch (error: any) {
      setErrorTitle("Network Error");
      setErrorMessage(error.message);
      setShowError(true);
    }
    
    
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
        <KeyboardAwareScrollView
                        contentContainerStyle={styles.container}
                        enableOnAndroid={true}
                        extraScrollHeight={20}
                        keyboardOpeningTime={0}
                        keyboardShouldPersistTaps="handled"
                        enableAutomaticScroll={true}
                    >
            <Text style={styles.title}>Registration</Text>

            {/* Basic user info */}
            <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={currentTheme.inputLableColor} style={styles.input} />
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={currentTheme.inputLableColor} style={styles.input} />

            {/* Sex selection and date of birth */}
            <View style={[styles.row, styles.row_for_sex_and_date]}>
              <View style={styles.row}>
                <TouchableOpacity
                  style={[styles.toggle_male, sex === "male" && styles.selected_male]}
                  onPress={() => setSex("male")}
                >
                  <View style={{ alignItems: "center" }}>
                    <MaleIcon size={20} color="#000000" />
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggle_all, sex === "other" && styles.selected_all]}
                  onPress={() => setSex("other")}
                >
                  <View style={{ alignItems: "center" }}>
                    <Text style={styles.symbol}></Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggle_female, sex === "female" && styles.selected_female]}
                  onPress={() => setSex("female")}
                >
                  <View style={{ alignItems: "center" }}>
                    <FemaleIcon size={20} color="#000000" />
                  </View>
                </TouchableOpacity>
              </View>

              <View style={styles.row}>
                <TextInput value={day} onChangeText={setDay} placeholder="DD" placeholderTextColor={currentTheme.inputLableColor} style={[styles.dateInput, styles.input_dd]} />
                <TextInput value={month} onChangeText={setMonth} placeholder="MM" placeholderTextColor={currentTheme.inputLableColor} style={[styles.dateInput, styles.input_mm]} />
                <TextInput value={year} onChangeText={setYear} placeholder="YYYY" placeholderTextColor={currentTheme.inputLableColor} style={[styles.dateInput, styles.input_yy]} />
              </View>
            </View>

            {/* Optional gender input if "other" is selected */}
            <Animated.View
              pointerEvents={sex === "other" ? "auto" : "none"}
              style={{
                width: "85%",
                overflow: "hidden",
                height: genderHeight,
              }}
            >
              {sex === "other" || (genderHeight as any)._value > 0 ? (
                <TextInput
                  value={gender ?? ""}
                  onChangeText={(text) => setGender(text === "" ? null : text)}
                  placeholder="Gender"
                  placeholderTextColor={currentTheme.inputLableColor}
                  style={[styles.input, styles.input_gender]}
                />
              ) : null}
            </Animated.View>

            {/* Nickname and password */}
            <TextInput value={nickname} onChangeText={setNickname} placeholder="Nickname" placeholderTextColor={currentTheme.inputLableColor} style={styles.input} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor={currentTheme.inputLableColor} secureTextEntry style={styles.input} />

            {/* Preference section heading */}
            <View style={styles.lineWithText}>
              <View style={styles.line} />
              <Text style={styles.subtitle}>My preferences</Text>
              <View style={styles.line} />
            </View>

            {/* Preference toggle buttons */}
            <View style={[styles.row, styles.row_for_pref]}>
              <TouchableOpacity
                style={[styles.prefButton, preference === "men" && styles.selected_male]}
                onPress={() => setPreference("men")}
              >
                <Text style={styles.prefText}>Men</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.prefButton, preference === "all" && styles.selected_all]}
                onPress={() => setPreference("all")}
              >
                <Text style={styles.prefText}>All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.prefButton, preference === "women" && styles.selected_female]}
                onPress={() => setPreference("women")}
              >
                <Text style={styles.prefText}>Women</Text>
              </TouchableOpacity>
            </View>

            {/* Submit registration */}
            <LinearGradient
              colors={["#FF4081", "#F77F00"]}
              start={{ x: 1.2, y: 0.5 }}
              end={{ x: 0, y: 1 }}
              locations={[0.48, 0.84]}
              style={styles.gradient}
            >
              <TouchableOpacity style={styles.button} onPress={handleRegister}>
                <Text style={styles.text}>Next</Text>
              </TouchableOpacity>
            </LinearGradient>

            {/* Alert for invalid email */}
            <CustomAlertWithOneButton
              visible={showError}
              onClose={() => setShowError(false)}
              onConfirm={() => setShowError(false)}
              title={errorTitle}
              message={errorMessage}
              confirmText="OK"
            />



            {/* Navigation to login screen */}
            <TouchableOpacity onPress={() => router.replace('/')}> 
              <Text style={styles.footer}>Already have account</Text>
            </TouchableOpacity>

          </KeyboardAwareScrollView>
        </SafeAreaView>
      </TouchableWithoutFeedback>
    </>
  );
}
