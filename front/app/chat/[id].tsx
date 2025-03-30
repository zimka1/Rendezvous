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
    const { id, name, avatar } = useLocalSearchParams<{
        id: string;
        name: string;
        avatar?: string;
    }>();

    const flatListRef = useRef<FlatList>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");

    const targetUserId = parseInt(id);

    // === 1. Прокрутка вниз при появлении клавиатуры (мгновенно)
    useEffect(() => {
        const scrollToEnd = () => {
            flatListRef.current?.scrollToEnd({ animated: true });
        };

        const keyboardListener = Platform.select({
            ios: Keyboard.addListener("keyboardWillShow", scrollToEnd),
            android: Keyboard.addListener("keyboardDidShow", scrollToEnd),
        });

        return () => {
            keyboardListener?.remove();
        };
    }, []);

    // === 2. Прокрутка при новых сообщениях
    useEffect(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
    }, [messages]);

    // === 3. Обработка WebSocket
    useEffect(() => {
        if (!socket || !userId) return;

        const handleMessage = (event: MessageEvent) => {
            const raw = event.data?.trim();
            if (!raw.startsWith("{") && !raw.startsWith("[")) return;

            try {
                const data = JSON.parse(raw);

                if (data.command === "onlyReadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: msg.id.toString(),
                        text: msg.message,
                        fromMe: msg.from === userId,
                    }));
                    setMessages(adapted);
                } else if (data.command === "onlyUnreadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: msg.id.toString(),
                        text: msg.message,
                        fromMe: msg.from === userId,
                    }));
                    setMessages((prev) => [...prev, ...adapted]);
                }

                if (data.command === "private_msg") {
                    if (data.user_from === targetUserId) {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: userId,
                            user_from: targetUserId,
                            message: data.message,
                            hasBeenRead: 1,
                        });

                        sendJson({
                            command: "get_messages",
                            user_id: targetUserId,
                            markMessagesAsRead: true,
                        });
                    } else {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: userId,
                            user_from: data.user_from,
                            hasBeenRead: 0,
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
                markMessagesAsRead: true,
            });
        } else {
            const onOpen = () => {
                sendJson({
                    command: "get_messages",
                    user_id: targetUserId,
                    markMessagesAsRead: true,
                });
            };
            socket.addEventListener("open", onOpen);

            return () => {
                socket.removeEventListener("open", onOpen);
                socket.removeEventListener("message", handleMessage);
            };
        }

        return () => {
            socket.removeEventListener("message", handleMessage);
        };
    }, [socket, userId, id]);

    // === 4. Отправка сообщения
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
            },
        ]);
        setInput("");
    };

    // === 5. Отображение сообщений
    const renderItem = ({ item }: { item: any }) => (
        <View
            style={[
                styles.messageBubble,
                item.fromMe ? styles.myMessage : styles.theirMessage,
            ]}
        >
            <Text style={styles.messageText}>{item.text}</Text>
        </View>
    );

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar style="light" backgroundColor="#121212" />

            <SafeAreaView style={{ flex: 1, backgroundColor: "#121212" }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <View style={{ flex: 1 }}>
                            {/* Header */}
                            <View style={styles.header}>
                                <TouchableOpacity onPress={() => router.push("../ChatList")}>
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
                                contentContainerStyle={{ paddingVertical: 8 }}
                                keyboardShouldPersistTaps="handled"
                                keyboardDismissMode="on-drag"
                                onContentSizeChange={() =>
                                    flatListRef.current?.scrollToEnd({ animated: true })
                                }
                                initialNumToRender={20}
                                removeClippedSubviews={true}
                                ListFooterComponent={<View style={{ height: 10 }} />}
                            />

                            {/* Input */}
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
                                    <Ionicons name="send" size={20} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </>
    );
}
