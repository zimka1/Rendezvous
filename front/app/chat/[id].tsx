import React, { useEffect, useRef, useState } from "react";
import {
    Keyboard,
    TouchableWithoutFeedback,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import styles from "../chatStyles";
import { useUser } from "../context/UserContext";
import { useWebSocket } from "../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

export default function ChatScreen() {
    const { userId } = useUser();
    const { socket, sendJson } = useWebSocket();

    const router = useRouter();
    const { id, name, avatar, unread_count } = useLocalSearchParams<{
        id: string;
        name: string;
        avatar?: string;
        unread_count: string;
    }>();

    const flatListRef = useRef<FlatList>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");

    const targetUserId = parseInt(id);
    const unreadMessagesCount = parseInt(unread_count);

    // 🔁 Автоскролл при изменении сообщений
    useEffect(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
    }, [messages]);

    // ✅ Прокрутка вниз при появлении клавиатуры
    useEffect(() => {
        const keyboardListener = Keyboard.addListener("keyboardDidShow", () => {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 50);
        });

        return () => keyboardListener.remove();
    }, []);

    // 📡 WebSocket слушатель
    useEffect(() => {
        if (!socket || !userId) return;

        const handleMessage = (event: MessageEvent) => {
            const raw = event.data?.trim();
            if (!raw.startsWith("{") && !raw.startsWith("[")) return;

            try {
                const data = JSON.parse(raw);

                if (data.command === "onlyReadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: `srv-${msg.id}-${Math.random()}`,
                        text: msg.message,
                        fromMe: msg.from === userId,
                        hasBeenRead: true,
                    }));
                    setMessages(adapted);
                }

                if (data.command === "onlyUnreadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: msg.id.toString(),
                        text: msg.message,
                        fromMe: msg.from === userId,
                        hasBeenRead: false,
                    }));
                    setMessages((prev) => [...prev, ...adapted]);
                }

                if (data.command === "private_msg") {
                    console.log("prrrrrrrr");
                    if (data.user_from === targetUserId) {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            message: data.message,
                            hasBeenRead: 1,
                        });

                        sendJson({
                            command: "get_messages",
                            user_id: targetUserId,
                            markMessagesAsRead: 0,
                        });
                    } else {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            message: data.message,
                            hasBeenRead: 0,
                        });
                    }
                }

                if (data.command === "sentAcknowledgement") {
                    if (data.user_to === targetUserId) {
                        sendJson({
                            command: "get_messages",
                            user_id: targetUserId,
                            markMessagesAsRead: 0,
                        });
                    }
                }
            } catch (err) {
                console.warn("⚠️ Invalid message:", raw);
            }
        };

        socket.addEventListener("message", handleMessage);

        if (socket.readyState === WebSocket.OPEN) {
            sendJson({
                command: "get_messages",
                user_id: targetUserId,
                markMessagesAsRead: unreadMessagesCount !== 0 ? 1 : 0,
            });
        }

        return () => {
            socket.removeEventListener("message", handleMessage);
        };
    }, [socket, userId]);

    const handleSend = () => {
        if (!input.trim() || !socket || !userId) return;

        const message = {
            command: "private_msg",
            user_from: userId,
            user_to: targetUserId,
            message: input,
        };

        sendJson(message);

        setMessages((prev) => [
            ...prev,
            {
                id: `local-${Date.now()}`,
                text: input,
                fromMe: true,
                hasBeenRead: false,
            },
        ]);
        setInput("");

        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
    };

    const firstUnreadIndex = messages.findIndex((msg) => msg.hasBeenRead === false);

    const renderItem = ({ item, index }: { item: any; index: number }) => {
        const isFirstUnread = index === firstUnreadIndex;
    
        return (
            <>
                {isFirstUnread && (
                    <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 16 }}>
                        <View style={{ flex: 1, height: 1, backgroundColor: "#555" }} />
    
                        <View
                            style={{
                                paddingHorizontal: 12,
                                paddingVertical: 2,
                                backgroundColor: "#3a3a3a",
                                borderRadius: 6,
                                marginHorizontal: 8,
                            }}
                        >
                            <Text
                                style={{
                                    color: "#eee",
                                    fontSize: 12,
                                    fontFamily: "monospace",
                                    letterSpacing: 0.5,
                                }}
                            >
                                Unread messages
                            </Text>
                        </View>
    
                        <View style={{ flex: 1, height: 1, backgroundColor: "#555" }} />
                    </View>
                )}
    
                <View
                    style={[
                        styles.messageBubble,
                        item.fromMe ? styles.myMessage : styles.theirMessage,
                    ]}
                >
                    <Text style={styles.messageText}>{item.text}</Text>
                </View>
            </>
        );
    };
    

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar style="light" backgroundColor="#121212" />

            <SafeAreaView style={{ flex: 1, backgroundColor: "#121212" }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >
                    <View style={{ flex: 1 }}>
                        {/* Header */}
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => router.replace("../ChatList")}>
                                <Ionicons name="arrow-back" size={24} color="#FF5F7E" />
                            </TouchableOpacity>
                            <Text style={styles.headerTitle}>{name}</Text>
                            {avatar ? (
                                <Image source={{ uri: avatar }} style={styles.headerAvatar} />
                            ) : (
                                <View style={styles.avatarPlaceholder}>
                                    <Text style={styles.avatarInitial}>
                                        {name?.charAt(0).toUpperCase()}
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* Messages */}
                        <FlatList
                            ref={flatListRef}
                            data={messages}
                            renderItem={renderItem}
                            keyExtractor={(item) => item.id}
                            style={styles.messageContainer}
                            contentContainerStyle={{ paddingVertical: 10 }}
                            scrollEnabled={true}
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"
                            onContentSizeChange={() =>
                                flatListRef.current?.scrollToEnd({ animated: true })
                            }
                            ListFooterComponent={<View style={{ height: 10 }} />}
                        />

                        {/* Input */}
                        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                            <View style={styles.inputContainer}>
                                <TextInput
                                    value={input}
                                    onChangeText={setInput}
                                    placeholder="Enter your message..."
                                    placeholderTextColor="#aaa"
                                    style={styles.input}
                                    onSubmitEditing={handleSend}
                                    returnKeyType="send"
                                />
                                <TouchableOpacity style={styles.sendButton} onPress={handleSend}>
                                    <Ionicons name="send" size={17} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </>
    );
}
