import React, { useEffect, useRef, useState, useLayoutEffect } from "react";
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
    ActivityIndicator,
    Alert,
    StyleSheet
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useUser } from "../../context/UserContext";
import { useWebSocket } from "../../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { SERVER_IP } from "../../config";
import { themes } from "../../components/colors";
import { format, isToday, isYesterday } from 'date-fns';
import { enUS } from 'date-fns/locale';


/**
 * `ChatScreen` is the main screen for a one-on-one chat interface.
 * 
 * It connects to a WebSocket context to send and receive real-time messages,
 * fetches user data (such as avatar and profile info) for display in the chat header,
 * and allows the authenticated user to send messages to another user.
 * 
 * The screen uses:
 * - `useLocalSearchParams` to get chat metadata like user ID and unread count
 * - `useWebSocket` for WebSocket control (enter/exit chat)
 * - `useUser` for current user session data
 * 
 * Features:
 * - Displays incoming and outgoing messages in a styled FlatList
 * - Automatically fetches the user's profile and avatar
 * - Supports message input and sending
 * - Dynamically adapts to light/dark theme via `themes`
 * 
 * Params passed via router:
 * @param id - The ID of the user this chat is with
 * @param name - The name of the user
 * @param unread_count - The number of unread messages
 * 
 * @returns A complete interactive chat interface
 */
export default function ChatScreen() {
    const { userId } = useUser();
    const { socket, sendJson } = useWebSocket();
    const router = useRouter();
    const { token, theme } = useUser();

    const currentTheme = themes[theme];


    // Extract parameters passed from chat list
    const { id, name, unread_count } = useLocalSearchParams<{
        id: string;
        name: string;
        unread_count: string;
    }>();

    const [curUnreadCount, setCurUnreadCount] = useState(Number(unread_count));


    const [userInfo, setUserInfo] = useState<any>(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [userPhoto, setUserPhoto] = useState<string | null>(null);

    const flatListRef = useRef<FlatList>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");

    const targetUserId = parseInt(id);
    const unreadMessagesCount = parseInt(unread_count);

    const { setInChat, setOutOfChat } = useWebSocket();

    const [beforeId, setBeforeId] = useState<number | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);

    const [scrolledOnce, setScrolledOnce] = useState(false);

    const previousOffset = useRef(0);

    const [skipAutoScroll, setSkipAutoScroll] = useState(false);



    useEffect(() => {
        // Проверяем, что функции существуют
        if (setInChat && setOutOfChat) {
            setInChat();
            return () => {
                setOutOfChat();
            };
        } else {
            console.warn("setInChat or setOutOfChat is not defined in WebSocketContext");
        }
    }, [setInChat, setOutOfChat]);

    function formatTime(isoString: string): string {
        // console.log(isoString);
        const date = new Date(isoString);
        // console.log(date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function normalizeTimestamp(ts: string): string {

        ts = ts.replace(' ', 'T');

        ts = ts.replace(/\.(\d{3})\d+/, '.$1');

        // Приводим offset +0 → +00:00
        if (ts.match(/[+-]\d$/)) {
            ts += '0:00';
        } else if (ts.match(/[+-]\d+$/)) {
            ts = ts.replace(/([+-]\d+)$/, (match) => {
                const padded = match.padEnd(3, '0');
                return `${padded}:00`;
            });
        }

        return ts;
    }


    function getDateLabel(date: Date): string {
        if (isToday(date)) return 'Today';
        if (isYesterday(date)) return 'Yesterday';
        return format(date, 'MMMM d, yyyy', { locale: enUS });
    }

    function insertDateSeparators(messages: any[]): any[] {
        const result: any[] = [];
        let lastDate = '';
    
        // Найти ID первого непрочитанного
        const firstUnread = messages.find((msg) => !msg.hasBeenRead);
        const firstUnreadId = firstUnread?.id;
    
        for (const msg of messages) {
            const rawTimestamp = msg.timestamp;
            const normalized = normalizeTimestamp(rawTimestamp);
            const msgDate = new Date(normalized);
    
            if (isNaN(msgDate.getTime())) {
                console.warn('Invalid date format for message:', msg);
                continue;
            }
    
            const label = getDateLabel(msgDate);
    
            if (label !== lastDate) {
                result.push({ id: `date-${label}-${Math.random()}`, type: 'date', label });
                lastDate = label;
            }
    
            if (msg.id === firstUnreadId && curUnreadCount != 0) {
                result.push({ id: `divider-${Math.random()}`, type: 'divider' });
            }
    
            result.push(msg);
        }
    
        return result;
    }
    
    






    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
        },
        header: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 10,
            backgroundColor: currentTheme.containerColor,
            borderBottomWidth: 1,
            borderBottomColor: "#333",
        },
        headerTitle: {
            fontSize: 20,
            fontWeight: "600",
            color: currentTheme.titleColor,
            textAlign: "center",
            flex: 1,
        },
        headerAvatar: {
            width: 45,
            height: 45,
            borderRadius: 50,
        },
        avatarPlaceholder: {
            width: 45,
            height: 45,
            borderRadius: 50,
            backgroundColor: currentTheme.avatarBackground,
            alignItems: "center",
            justifyContent: "center",
        },
        avatarInitial: {
            color: currentTheme.textColor,
            fontSize: 16,
            fontWeight: "bold",
        },
        messageContainer: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
            borderBottomWidth: 1,
            borderBottomColor: "#333",
        },
        messages: {
            padding: 12,
            paddingBottom: 100,
        },
        messageBubble: {
            maxWidth: "70%",
            paddingVertical: 5,
            paddingHorizontal: 10,
            marginVertical: 6,
            borderRadius: 16,
        },
        myMessage: {
            backgroundColor: currentTheme.myMessageColor,
            alignSelf: "flex-end",
            marginRight: 15,
            borderBottomRightRadius: 0,
        },
        theirMessage: {
            backgroundColor: currentTheme.theirMessageColor,
            alignSelf: "flex-start",
            marginLeft: 15,
            borderBottomLeftRadius: 0,
        },
        myMessageText: {
            color: currentTheme.myMessageText,
            fontSize: 16,
        },
        theirMessageText: {
            color: currentTheme.theirMessageText,
            fontSize: 16,
        },
        timestampText: {
            fontSize: 10,
            color: "#aaa",
            marginTop: 4,
            textAlign: "right",
        },
        inputContainer: {
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: currentTheme.inputColor,
            width: "90%",
            marginLeft: "auto",
            marginRight: "auto",
            marginVertical: 10,
            borderRadius: 100,
            height: 40,
        },
        input: {
            width: "85%",
            height: "100%",
            borderRadius: 20,
            paddingHorizontal: 15,
            paddingVertical: 8,
            color: currentTheme.textColor,
            marginRight: 10,
            marginVertical: 10,
        },
        sendButton: {
            backgroundColor: currentTheme.myMessageColor,
            color: currentTheme.myMessageText,
            borderRadius: 50,
            padding: 8,
        },
    });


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


    const loadMoreMessages = async () => {
        if (loadingMore || !hasMore) return;
        setLoadingMore(true);
        try {
            const url = new URL(`${SERVER_IP}/get_messages_before`);
            url.searchParams.set("user_id", targetUserId.toString());
            if (beforeId !== null) {
                url.searchParams.set("before_id", beforeId.toString());
            }
            console.log(beforeId)
            const res = await fetch(url.toString(), {
                headers: { Authorization: `Bearer ${token}` }
            });

            const raw = await res.text(); // читаем один раз
            console.log("Raw response from server:", raw);

            let data;
            try {
                data = JSON.parse(raw);
            } catch (e) {
                console.error("Failed to parse JSON from server:", e);
                return;
            }

            if (!Array.isArray(data.messages)) {
                console.error("Expected 'messages' to be an array, got:", data.messages);
                return;
            }

            console.log("Fetched message IDs:", data.messages.map((m: any) => m.id));



            const adapted = data.messages
                .reverse()
                .map((msg: any) => ({
                    id: msg.id,
                    text: msg.message,
                    fromMe: msg.from === userId,
                    timestamp: msg.timestamp,
                    hasBeenRead: msg.has_been_read,
                }));

            setMessages((prev) => [...adapted, ...prev]);

            if (adapted.length > 0) {
                setBeforeId(adapted[0].id);
            }

            if (!data.has_more || adapted.length < 20) {
                setHasMore(false);
            }

        } catch (err) {
            console.error("Error loading paginated messages", err);
        } finally {
            setLoadingMore(false);
        }
    };



    // Fetch user data for header
    useEffect(() => {
        const fetchUserData = async () => {
            try {
                // Fetch user info
                const [infoResponse, photo] = await Promise.all([
                    fetch(`${SERVER_IP}/get_user?id=${id}`, {
                        method: "GET",
                        headers: {
                            Authorization: "Bearer " + token,
                        },
                    }),
                    fetchUserPhoto(parseInt(id))
                ]);

                if (!infoResponse.ok) {
                    throw new Error('Failed to fetch user data');
                }

                const text = await infoResponse.text();
                const data = JSON.parse(text);
                setUserInfo(data);
                setUserPhoto(photo);
            } catch (error: any) {
                Alert.alert('Error', error.message);
            } finally {
                setLoadingUser(false);
            }
        };

        fetchUserData();
    }, [id, token]);

    useEffect(() => {
        if (skipAutoScroll) {
            console.log("Skip scroll")
            setSkipAutoScroll(false)
            return; // ← пропускаем скролл
        }
        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
    }, [messages]);
    


    // Scroll to bottom when keyboard appears
    useEffect(() => {
        const keyboardListener = Keyboard.addListener("keyboardDidShow", () => {
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 50);
        });

        return () => keyboardListener.remove();
    }, []);


    // WebSocket message listener
    useEffect(() => {
        if (!socket || !userId) return;

        const handleMessage = (event: MessageEvent) => {
            if (typeof event.data !== "string") {
                console.warn("Received non-string WebSocket message:", event.data);
                return;
            }

            const raw = event.data.trim();
            if (!raw.startsWith("{") && !raw.startsWith("[")) return;


            try {
                const data = JSON.parse(raw);

                // Handle previously read messages
                if (data.command === "onlyReadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: `srv-${msg.id}-${Math.random()}`,
                        text: msg.message,
                        fromMe: msg.from === userId,
                        timestamp: msg.timestamp || new Date().toISOString(),
                        hasBeenRead: true,
                    }));
                    setMessages(adapted);
                }

                // Handle unread messages
                if (data.command === "onlyUnreadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: msg.id.toString(),
                        text: msg.message,
                        fromMe: msg.from === userId,
                        timestamp: msg.timestamp || new Date().toISOString(),
                        hasBeenRead: false,
                    }));
                    setMessages((prev) => [...prev, ...adapted]);
                }

                // Handle new incoming private message
                if (data.command === "private_msg") {
                    if (data.user_from === targetUserId) {
                        // Mark message as read

                        setMessages(prev => [
                            ...prev,
                            {
                                id: data.id || `ws-${Date.now()}`,
                                text: data.message,
                                fromMe: false,
                                timestamp: data.timestamp || new Date().toISOString(),
                                hasBeenRead: true,
                            }
                        ]);

                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            timestamp: data.timestamp || new Date().toISOString(),
                            message: data.message,
                            has_been_read: true,
                            token: token
                        });

                        setCurUnreadCount(0);

                    } else {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            timestamp: data.timestamp,
                            message: data.message,
                            has_been_read: false,
                            token: token
                        });
                    }
                }

            } catch (err) {
                console.warn("Invalid WebSocket message:", raw);
            }
        };

        socket.addEventListener("message", handleMessage);

        // On initial connect, load messages
        // const loadMessages = () => {
        //     sendJson({
        //         command: "get_messages",
        //         user_id: targetUserId,
        //         token: token
        //     });
        // };

        if (socket?.readyState === WebSocket.OPEN) {
            loadMoreMessages();
        } else {
            socket?.addEventListener("open", loadMoreMessages);
        }

        // Clean up after effect
        return () => {
            socket.removeEventListener("message", handleMessage);
            socket.removeEventListener("open", loadMoreMessages);
        };
    }, [socket, userId]);

    // Send message logic
    const handleSend = () => {
        if (!input.trim() || !socket || !userId) return;

        const now = new Date().toISOString();

        const message = {
            command: "private_msg",
            user_from: userId,
            user_to: targetUserId,
            message: input,
            timestamp: now,
            token: token
        };
        // Add message locally
        setMessages((prev) => [
            ...prev,
            {
                id: `local-${Date.now()}`,
                text: input,
                fromMe: true,
                hasBeenRead: false,
                timestamp: now,
            },
        ]);

        sendJson(message);

        setInput("");

        setCurUnreadCount(0);


        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
    };

    const displayMessages = insertDateSeparators(messages);



    // Render each message bubble, and insert divider before unread messages
    const renderItem = ({ item }: { item: any }) => {
        if (item.type === "date") {
            return (
                <View style={{ alignItems: 'center', marginVertical: 10 }}>
                    <View
                        style={{
                            paddingHorizontal: 12,
                            paddingVertical: 4,
                            backgroundColor: currentTheme.inputColor,
                            borderRadius: 6,
                            marginHorizontal: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: "#eee",
                                fontSize: 13,
                                fontWeight: "bold",
                            }}
                        >
                            {item.label}
                        </Text>
                    </View>
                </View>
            );
        }

        if (item.type === "divider") {
            return (
                <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 16 }}>
                    <View style={{ flex: 1, height: 1, backgroundColor: "#555" }} />
                    <View
                        style={{
                            paddingHorizontal: 12,
                            paddingVertical: 2,
                            backgroundColor: currentTheme.myMessageColor,
                            borderRadius: 6,
                            marginHorizontal: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: currentTheme.myMessageText,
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
            );
        }

        return (
            <View
                style={[
                    styles.messageBubble,
                    item.fromMe ? styles.myMessage : styles.theirMessage,
                ]}
            >
                <Text style={item.fromMe ? styles.myMessageText : styles.theirMessageText}>{item.text}</Text>
                {item.timestamp && (
                    <Text style={styles.timestampText}>
                        {formatTime(normalizeTimestamp(item.timestamp))}
                    </Text>
                )}
            </View>
        );
    };


    if (loadingUser) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color="#FF4081" />
            </SafeAreaView>
        );
    }

    // Get first letter for placeholder
    const firstLetter = userInfo?.name?.charAt(0)?.toUpperCase() || '?';
    const hasPhoto = userPhoto && userPhoto.startsWith('data:image');




    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <StatusBar style="light" backgroundColor="#121212" />

            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >
                    <View style={{ flex: 1 }}>
                        {/* Header with back button, name, and avatar */}
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => router.replace("../chatList")}>
                                <Ionicons name="arrow-back" size={35} color={currentTheme.myMessageColor} />
                            </TouchableOpacity>
                            <Text style={styles.headerTitle}>{userInfo?.name || name}</Text>
                            <TouchableOpacity onPress={() => router.replace(`../profile/${id}`)}>
                                {hasPhoto ? (
                                    <Image
                                        source={{ uri: userPhoto }}
                                        style={styles.headerAvatar}
                                        onError={() => setUserPhoto(null)}
                                    />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <Text style={styles.avatarInitial}>
                                            {firstLetter}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>

                        {/* Message list */}
                        <FlatList
                            ref={flatListRef}
                            data={displayMessages}
                            renderItem={renderItem}
                            keyExtractor={(item) => item.id}
                            style={styles.messageContainer}
                            contentContainerStyle={{ paddingVertical: 10 }}
                            scrollEnabled
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"

                            onScrollBeginDrag={() => {
                                if (!scrolledOnce) setScrolledOnce(true);
                            }}

                            // Обработка скролла для определения направления
                            onScroll={({ nativeEvent }) => {
                                const currentOffset = nativeEvent.contentOffset.y;
                                const isScrollingUp = currentOffset < previousOffset.current;
                                previousOffset.current = currentOffset;

                                if (isScrollingUp && scrolledOnce && !loadingMore) {
                                    const distanceFromTop = currentOffset;
                                    if (distanceFromTop < 100) { // или другой порог
                                        setSkipAutoScroll(true)
                                        loadMoreMessages();
                                    }
                                }
                            }}

                            ListFooterComponent={
                                loadingMore ? (
                                    <ActivityIndicator size="small" color="#999" style={{ marginVertical: 10 }} />
                                ) : null
                            }
                        />



                        {/* Input field and send button */}
                        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                            <View style={styles.inputContainer}>
                                <TextInput
                                    value={input}
                                    onChangeText={setInput}
                                    placeholder="Enter your message..."
                                    placeholderTextColor={currentTheme.textColor}
                                    style={styles.input}
                                    onSubmitEditing={handleSend}
                                    returnKeyType="send"
                                />
                                <TouchableOpacity style={styles.sendButton} onPress={handleSend}>
                                    <Ionicons name="send" size={17} color={currentTheme.myMessageText} />
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </>
    );
}





