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
import { Header, Footer } from '../../components/menu'


// Interface defining the structure of a chat item
interface ChatItem {
    id: number;          // User ID
    name: string;        // User name
    last_message?: string;       // Last message in chat (optional)
    unread_count?: number;       // Count of unread messages (optional)
    last_message_sender?: string; // Sender of last message (optional)
    photoBase64?: string;        // Base64 encoded user photo (optional)
}

/**
 * tabletChat screen displays a list of users the current user has had match with on the left
 * and on the right it opens the chat with user. Basically this display is merge of two displays: chat and chatList.
 * Works on the devices that have width more then 768px.
 *
 * @param id - The ID of the user this chat is with
 * @returns {JSX.Element} React component JSX for displaying chat user list with chat on the right
 */
export default function ChatScreen() {
    // ChatList
    const router = useRouter();
    const [users, setUsers] = useState<ChatItem[]>([]); // State for storing chat users
    const { userId, token, theme, inBar } = useUser(); // Get current user info from context
    const [loading, setLoading] = useState(true); // Loading state
    const { socket, sendJson } = useWebSocket(); // WebSocket connection utilities
    const { setInChat, setOutOfChat } = useWebSocket();

    const [targetUserId, setTargetUserId] = useState(0);
    const [unread_count, setCurUnreadCount] = useState(-1);
    const [name, setCurName] = useState("");



    // Chat
    const [userInfo, setUserInfo] = useState<any>(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [userPhoto, setUserPhoto] = useState<string | null>(null);

    const flatListRef = useRef<FlatList>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [input, setInput] = useState("");



    const currentTheme = themes[theme];


    // Chatlist style
    const styles = StyleSheet.create({
        chatListcontainer: {
            width: "40%",
            backgroundColor: currentTheme.containerColor,
            borderRightWidth: 2, // ширина бордера
            borderRightColor: "#333", // цвет бордера
        },
        list: {
            paddingBottom: 80,
        },
        chatItem: {
            flexDirection: "row",
            alignItems: "center",
            padding: 14,
            borderBottomWidth: 3,
            borderBottomColor: currentTheme.chatItemBorderColor,
        },
        userPhoto: {
            width: 50,
            height: 50,
            borderRadius: 25,
            marginRight: 15,
        },
        avatar: {
            width: 48,
            height: 48,
            borderRadius: 24,
            marginRight: 12,
        },
        placeholderAvatar: {
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: currentTheme.placeholderAvatarColor,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 12,
        },
        avatarInitial: {
            color: currentTheme.textColor,
            fontSize: 18,
            fontWeight: "bold",
        },
        chatTextContainer: {
            flex: 1,
        },
        name: {
            color: currentTheme.textColor,
            fontSize: 16,
            fontWeight: "600",
        },
        message: {
            color: "#999",
            fontSize: 14,
            marginTop: 2,
        },
        unreadBadge: {
            backgroundColor: "#8f84ff",
            borderRadius: 12,
            minWidth: 24,
            paddingHorizontal: 6,
            paddingVertical: 2,
            alignItems: "center",
            justifyContent: "center",
        },
        unreadText: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "600",
        },
        footer: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 70,
            flexDirection: "row",
            backgroundColor: "#111",
            justifyContent: "space-around",
            alignItems: "center",
            borderTopColor: "#222",
            borderTopWidth: 1,
        },
        footerIcon: {
            fontSize: 22,
            color: "#fff",
        },
    });    


    // Chat style
    const styles2 = StyleSheet.create({
        chatContainer: {
            flex: 1,
            backgroundColor: currentTheme.headerFooterColor,
        },
        header: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 10,
            backgroundColor: currentTheme.headerFooterColor,
            borderBottomWidth: 1,
            borderBottomColor: "#333",
        },
        headerTitle: {
            fontSize: 20,
            fontWeight: "600",
            color: "#fff",
            textAlign: "center",
            flex: 1,
            marginHorizontal: 10,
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
            backgroundColor: "#444",
            alignItems: "center",
            justifyContent: "center",
        },
        avatarInitial: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "bold",
        },
        messageContainer: {
          flex: 1,
          backgroundColor: currentTheme.containerColor
        },
        messages: {
            padding: 12,
            paddingBottom: 100,
        },
        messageBubble: {
            maxWidth: "70%",
            padding: 10,
            marginVertical: 6,
            borderRadius: 14,
        },
        myMessage: {
            backgroundColor: currentTheme.myMessageColor,
            alignSelf: "flex-end",
            marginRight: 15,
        },
        theirMessage: {
            backgroundColor: "#F77F00",
            alignSelf: "flex-start",
            marginLeft: 15,
        },
        messageText: {
            color: "#fff",
        },
        inputContainer: {
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: currentTheme.headerFooterColor,
            borderTopWidth: 1,
            borderTopColor: "#333",
            width: "100%",
        },
        input: {
            width: "75%",
            backgroundColor: currentTheme.inputColor,
            borderRadius: 20,
            paddingHorizontal: 15,
            paddingVertical: 16,
            color: currentTheme.textColor,
            marginRight: 10,
            marginVertical: 10,
        },
        sendButton: {
            backgroundColor: "#FF5F7E",
            borderRadius: 50,
            padding: 8,
        },
    });

    // Both
    const styles3 = StyleSheet.create({
        container: {
            flex: 1,
            flexDirection: "row"
        }
    });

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


    // Renders individual chat item
    const renderItem = ({ item }: { item: ChatItem }) => {
        // Format last message text
        const lastMessageText =
            item.last_message && item.last_message_sender
                ? `${item.last_message_sender === userId ? "You" : item.name}: ${item.last_message}`
                : "No messages";
    
        // Check if valid photo exists
        const hasPhoto = item.photoBase64 && 
                        item.photoBase64.startsWith('data:image') && 
                        item.photoBase64.length > 100;
    
        // Get first letter of name for placeholder
        const firstLetter = item.name?.charAt(0)?.toUpperCase() || '?';
    
        return (
            <TouchableOpacity
                style={styles.chatItem}
                onPress={() => {
                    setTargetUserId(item.id);
                    setCurUnreadCount(item.unread_count || 0);
                    setCurName(encodeURIComponent(item.name));
                    item.unread_count = -1;
                }}
            >
               {/* Show photo if available, otherwise show initial */}
                {hasPhoto ? (
                    <Image 
                        source={{ uri: item.photoBase64 }}
                        style={styles.userPhoto}
                        onError={() => console.log(`Failed to load image for user ${item.id}`)}
                    />
                ) : (
                    <View style={styles.placeholderAvatar}>
                        <Text style={styles.avatarInitial}>
                            {firstLetter}
                        </Text>
                    </View>
                )}
    
                {/* Chat text content */}
                <View style={styles.chatTextContainer}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text
                        style={styles.message}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {lastMessageText}
                    </Text>
                </View>
    
                {/* Unread message badge */}
                {item.unread_count && item.unread_count > 0 ? (
                    <View
                        style={{
                            backgroundColor: "#6C63FF",
                            borderRadius: 12,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            marginLeft: "auto",
                            alignSelf: "center",
                            minWidth: 24,
                            alignItems: "center",
                        }}
                    >
                        <Text style={{ color: "white", fontWeight: "bold", fontSize: 12 }}>
                            {item.unread_count}
                        </Text>
                    </View>
                ) : null}
            </TouchableOpacity>
        );
    };

    const fetchUserPhoto = async (userId: number): Promise<string | null> => {
        try {
            if (userId <= 0) {
                return null;
            }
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
    


    // Fetch user data for header
    useEffect(() => {
        const fetchUserData = async () => {
            console.log(targetUserId);
            try {
                // Fetch user info
                const [infoResponse, photo] = await Promise.all([
                    fetch(`${SERVER_IP}/get_user?id=${targetUserId}`, {
                        method: "GET",
                        headers: {
                            Authorization: "Bearer " + token,
                        },
                    }),
                    fetchUserPhoto(targetUserId)
                ]);

                if (!infoResponse.ok) {
                    throw new Error('Failed to fetch user data');
                }

                const text = await infoResponse.text();
                const data = JSON.parse(text);
                await setUserInfo(data);
                await setUserPhoto(photo);
                console.log(data?.name);
            } catch (error) {
            } finally {
                setLoadingUser(false);
            }
        };

        fetchUserData();
    }, [targetUserId, token]);

    // Scroll to bottom when messages update
    useEffect(() => {
        setTimeout(() => {
            if (flatListRef.current) {
                flatListRef.current.scrollToEnd({ animated: true });
            }
        }, 100);
    }, [messages]); // Прокрутка при изменении сообщений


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

        const handleMessage = async (event: MessageEvent) => {
            if (typeof event.data !== "string") {
                console.warn("Received non-string WebSocket message:", event.data);
                return;
            }
            
            const raw = event.data.trim();
            if (!raw.startsWith("{") && !raw.startsWith("[")) return;
            

            try {
                const data = JSON.parse(raw);


                // Handle user list response
                if (data.command === "user_list") {
                    // Fetch photos for all users
                    const usersWithPhotos = await Promise.all(data.users.map(async (user: ChatItem) => {
                        const photoBase64 = await fetchUserPhoto(user.id);
                        return {
                            ...user,
                            photoBase64: photoBase64 || undefined
                        };
                    }));
                    
                    setUsers(usersWithPhotos);
                    setLoading(false);

                    // Request last message and unread count for each user
                    data.users.forEach((user: ChatItem) => {
                        sendJson({ command: "get_last_message", user_id: user.id, token: token });
                        sendJson({ command: "get_unread_messages_count", user_id: user.id, token: token });
                    });
                }


                // Update last message display
                if (data.command === "last_message") {
                    setUsers((prevUsers) =>
                        prevUsers.map((user) =>
                            user.id === data.user_to || user.id === data.user_from
                                ? { ...user, last_message: data.message, last_message_sender: data.user_from }
                                : user
                        )
                    );
                }

                // Update unread message count
                if (data.command === "unreadMessagesCount") {
                    setUsers((prevUsers) =>
                        prevUsers.map((user) =>
                            user.id === data.user_id
                                ? { ...user, unread_count: data.messagesCount }
                                : user
                        )
                    );
                }

                // Handle previously read messages
                if (data.command === "onlyReadMessages") {
                    const adapted = data.messages.map((msg: any) => ({
                        id: `srv-${msg.id}-${Math.random()}`,
                        text: msg.message,
                        fromMe: msg.from === userId,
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
                        hasBeenRead: false,
                    }));
                    setMessages((prev) => [...prev, ...adapted]);
                }

                // Handle new incoming private message
                if (data.command === "private_msg") {
                    if (data.user_from === targetUserId) {
                        // Mark message as read
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            message: data.message,
                            hasBeenRead: 1,
                            token: token
                        });
                        
                        setCurUnreadCount(0);

                        // Refresh message list
                        sendJson({
                            command: "get_messages",
                            user_id: targetUserId,
                            token: token
                        });
                        sendJson({ command: "get_last_message", user_id: data.user_from, token: token });
                    } else {
                        sendJson({
                            command: "save_read_private_msg",
                            user_to: data.user_to,
                            user_from: data.user_from,
                            message: data.message,
                            hasBeenRead: 0,
                            token: token
                        });
                        sendJson({ command: "get_last_message", user_id: data.user_from, token: token });
                        sendJson({ command: "get_unread_messages_count", user_id: data.user_from, token: token });
                    }
                }

                // Server confirms a message was sent
                if (data.command === "sentAcknowledgement") {
                    if (data.user_to === targetUserId) {
                        sendJson({
                            command: "get_messages",
                            user_id: targetUserId,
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
        const loadMessages = () => {
            sendJson({
                command: "get_messages",
                user_id: targetUserId,
                token: token
            });
        };       
       
        if (socket.readyState === WebSocket.OPEN) {
            loadMessages();
        } else {
            socket.addEventListener("open", loadMessages);
        }
        
        // Clean up after effect
        return () => {
            socket.removeEventListener("message", handleMessage);
            socket.removeEventListener("open", loadMessages);
        };
    }, [socket, targetUserId, userId]);

    useEffect(() => {
        if (!socket || !userId) return;

        const loadInitialData = async () => {
            sendJson({ command: "user_list_db", token: token });
        }; 

        if (socket.readyState === WebSocket.OPEN) {
            loadInitialData();
        }
        
    }, [socket, userId]);

    // Send message logic
    const handleSend = () => {
        if (!input.trim() || !socket || !userId) return;

        const message = {
            command: "private_msg",
            user_from: userId,
            user_to: targetUserId,
            message: input,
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
            },
        ]);

        setCurUnreadCount(0);

        sendJson(message);

        sendJson({ command: "get_last_message", user_id: targetUserId, token: token });
        sendJson({ command: "get_unread_messages_count", user_id: targetUserId, token: token });

        setInput("");

        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
    };

    // Split messages into read and unread
    const readMessages = messages.filter((msg) => msg.hasBeenRead);
    const unreadMessages = messages.filter((msg) => !msg.hasBeenRead);

    const displayMessages = [
        ...readMessages,
        ...(unread_count > 0
            ? [{ id: "divider", type: "divider" }, ...unreadMessages]
            : []),
    ];

    // Render each message bubble, and insert divider before unread messages
    const renderMessage = ({ item }: { item: any }) => {
        if (item.type === "divider") {
            return (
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
            );
        }

        return (
            <View
                style={[
                    styles2.messageBubble,
                    item.fromMe ? styles2.myMessage : styles2.theirMessage,
                ]}
            >
                <Text style={styles2.messageText}>{item.text}</Text>
            </View>
        );
    };

    if (loadingUser) {
        return (
            <SafeAreaView style={styles2.chatContainer}>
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

            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >

                    <View style={styles3.container}>

                    <View style={styles.chatListcontainer}>
                    {/* Loading indicator or chat list */}
                    <Header title="Chat List" />

                    {loading ? (
                        <ActivityIndicator size="large" color="#F77F00" />
                    ) : (
                        <FlatList
                            data={users}
                            keyExtractor={(item) => item.id.toString()}
                            renderItem={renderItem}
                            contentContainerStyle={styles.list}
                        />
                    )}
                    <Footer active="chat" enableMainDisplay={inBar}/>
                </View>
                    <View style={{ flex: 1 }}>
                        {/* Header with back button, name, and avatar */}
                        {targetUserId > 0 && (
                        <View style={styles2.header}>
                            <Text style={styles2.headerTitle}>{userInfo?.name || name}</Text>
                            <TouchableOpacity onPress={() => router.replace(`../profile/${targetUserId}`)}>
                                {hasPhoto ? (
                                    <Image
                                        source={{ uri: userPhoto }}
                                        style={styles2.headerAvatar}
                                        onError={() => setUserPhoto(null)}
                                    />
                                ) : (
                                    <View style={styles2.avatarPlaceholder}>
                                        <Text style={styles.avatarInitial}>
                                            {firstLetter}
                                        </Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>
                        )}

                        {/* Message list */}
                        <FlatList
                            ref={flatListRef}
                            data={displayMessages}
                            renderItem={renderMessage}
                            keyExtractor={(item) => item.id}
                            style={styles2.messageContainer}
                            contentContainerStyle={{ paddingVertical: 10 }}
                            scrollEnabled
                            keyboardShouldPersistTaps="handled"
                            keyboardDismissMode="on-drag"
                            onContentSizeChange={() =>
                                flatListRef.current?.scrollToEnd({ animated: true })
                            }
                            ListFooterComponent={<View style={{ height: 10 }} />}
                        />

                        {/* Input field and send button */}
                        {targetUserId > 0 && (
                        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                            <View style={styles2.inputContainer}>
                                <TextInput
                                    value={input}
                                    onChangeText={setInput}
                                    placeholder="Enter your message..."
                                    placeholderTextColor="#aaa"
                                    style={styles2.input}
                                    onSubmitEditing={handleSend}
                                    returnKeyType="send"
                                />
                                <TouchableOpacity style={styles2.sendButton} onPress={handleSend}>
                                    <Ionicons name="send" size={17} color="#fff" />
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                        )}
                    </View>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </>
    );
}





