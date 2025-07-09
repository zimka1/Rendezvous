import React, { useEffect, useRef, useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    Pressable,
    Animated,
} from "react-native";
import { useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useWebSocket } from "../context/WebSocketContext";
import { themes } from "../components/colors";
import { CustomAlertWithOneButton } from "../components/customAlert";
import { TreePalmIcon } from "../components/treePalmIcon";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * `NotVerifiedScreen` React component.
 *
 * Displays a waiting screen indicating that the user's account is not yet verified by staff.
 * The screen informs the user to request verification from a waiter/staff member.
 * 
 * While waiting, the user can press a large refresh button ("clicker") which increments a click count
 * and attempts to re-check the verification status by sending a WebSocket message.
 * This provides a simple interactive element to keep the user engaged.
 * 
 * The component listens for WebSocket messages about verification status updates:
 * - On receiving "account_verified" or "account_rejected", it enables the user to trigger verification checks.
 * - On receiving "check_verification_result", it shows success or rejection alerts accordingly.
 * 
 * When verification is successful, the user is notified with a congratulatory alert and redirected to the QR code scanner.
 * If verification is rejected, the user is alerted and redirected back to the login screen.
 * 
 * The component uses animated icons and button scaling for visual feedback on interactions.
 * 
 * @returns {JSX.Element} A React Native component showing verification status and interactive refresh.
 */

export default function NotVerifiedScreen() {
    const { theme, token, role, setBarId, setTableNum, resetUserContext } = useUser();
    const { verified, setVerified } = useUser();
    const currentTheme = themes["dark"];
    const router = useRouter();
    const { socket, sendJson, addMessageListener, removeMessageListener, isSocketOpen } = useWebSocket();
    const [rejectedAlert, setRejectedAlert] = useState(false);


    const [clicks, setClicks] = useState(0);
    const [canSendCheck, setCanSendCheck] = useState(false);
    const [showSuccessAlert, setShowSuccessAlert] = useState(false);
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const iconAnim = useRef(new Animated.Value(0)).current;


    const styles = StyleSheet.create({
        container: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
        },
        title: {
            fontSize: 40,
            textAlign: "center",
            fontWeight: "bold",
            marginBottom: 16,
        },
        message: {
            fontSize: 24,
            textAlign: "center",
            marginBottom: 30,
        },
        clickMessage: {
            fontSize: 24,
            textAlign: "center",
            marginBottom: 20,
        },

        refreshButton: {
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: "#F77F00",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 5,
            elevation: 5,
        },
        refreshText: {
            fontSize: 48,
            color: "#fff",
            fontWeight: "bold",
        },
        backLink: {
            marginTop: 20,
        },
        backText: {
            color: currentTheme.textLinkColor,
            fontSize: 20,
        },
        clickIcon: {
            marginBottom: 20
        }
    });


    useEffect(() => {
        const handleWebSocketMessage = (msg: any) => {
            if (msg.command === "account_verified" || msg.command === "account_rejected") {
                console.log("Verification status received");
                setCanSendCheck(true);
            }
            
            if (msg.command === "check_verification_result" && msg.verified === true) {
                console.log(msg.answer);
                if (msg.answer === true) {
                    setShowSuccessAlert(true);
                }
                if (msg.answer === false) {
                    setRejectedAlert(true);
                }
            }
        };
        addMessageListener(handleWebSocketMessage);
        
        return () => {
            removeMessageListener(handleWebSocketMessage);
        };
    }, [token]);



    useEffect(() => {
        if (token && isSocketOpen) {
            console.log("WebSocket connected, sending check_verification...");
            sendJson({
                command: "check_verification",
                token,
            });
        }
    }, [isSocketOpen]);

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(iconAnim, {
                    toValue: -10,
                    duration: 500,
                    useNativeDriver: true,
                }),
                Animated.timing(iconAnim, {
                    toValue: 0,
                    duration: 500,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, []);


    const handleClick = () => {
        setClicks((prev) => prev + 1);

        if (canSendCheck) {
            console.log("Sending check_verification...");
            sendJson({
                command: "check_verification",
                token,
            });
        }

        Animated.sequence([
            Animated.timing(scaleAnim, {
                toValue: 0.9,
                duration: 100,
                useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
                toValue: 1,
                duration: 100,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const handleAlertConfirm = async () => {
        setVerified(true);
        await AsyncStorage.setItem("verified", "true");
        setShowSuccessAlert(false);
        setBarId(null);
        setTableNum(null);
        router.replace("./qrCodeScanner");
    };

    return (
        <View style={[styles.container, { backgroundColor: currentTheme.containerColor }]}>
            <Text style={[styles.title, { color: currentTheme.titleColor }]}>Account Not Verified</Text>
            <Text style={[styles.message, { color: currentTheme.textColor }]}>
                Please ask a staff member to verify your account.
            </Text>
            <Text style={[styles.clickMessage, { color: currentTheme.textColor }]}>
                Click
            </Text>

            <Animated.View style={[styles.clickIcon, { transform: [{ translateY: iconAnim }] }]}>
                <TreePalmIcon size={40} color="#F77F00" />
            </Animated.View>


            <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
                <Pressable style={styles.refreshButton} onPress={handleClick}>
                    <Text style={styles.refreshText}>{clicks === 0 ? "Refresh" : clicks}</Text>
                </Pressable>
            </Animated.View>

            <CustomAlertWithOneButton
                visible={showSuccessAlert}
                onClose={handleAlertConfirm}
                onConfirm={handleAlertConfirm}
                title="You're In!"
                message={`Wow! It only took you ${clicks} click${clicks === 1 ? "" : "s"} to get verified 🎉`}
                confirmText="Go"
            />
            <CustomAlertWithOneButton
                visible={rejectedAlert}
                onClose={async () => {
                    setRejectedAlert(false);
                    await resetUserContext();
                    router.replace("/");
                }}
                onConfirm={async () => {
                    setRejectedAlert(false);
                    await resetUserContext();
                    router.replace("/");
                }}
                title="Verification Failed"
                message="Your account has been rejected and deleted. You will be redirected to login."
                confirmText="OK"
            />
        </View>
    );
}


