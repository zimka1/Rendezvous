import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, FlatList, StyleSheet } from 'react-native';
import { themes } from '../components/colors';

const ThemeSelector = ({ currentThemeKey, onSelectTheme }) => {
    const [modalVisible, setModalVisible] = useState(false);
    const themeKeys = Object.keys(themes);

    const styles = StyleSheet.create({
        section: {
            width: "100%",
            marginBottom: 20,
            backgroundColor: themes[currentThemeKey].settingSectionColor,
            borderRadius: 20,
            padding: 25,
            justifyContent: "center",
            alignItems: "center",
        },
        sectionContainer: {
            width: "90%",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
        },
        label: {
            color: themes[currentThemeKey].textColor,
            fontSize: 18,
            fontWeight: '600',
            letterSpacing: 0.5,
        },
        modalOverlay: {
            flex: 1,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            justifyContent: 'center',
            alignItems: 'center',
        },
        modalContent: {
            width: '85%',
            borderRadius: 20,
            backgroundColor: themes[currentThemeKey].settingSectionColor,
            paddingHorizontal: 20,
            paddingVertical: 15,
            maxHeight: '65%',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.3,
            shadowRadius: 8,
            elevation: 10,
        },
        themeOption: {
            paddingVertical: 14,
            paddingHorizontal: 20,
            marginVertical: 6,
            backgroundColor: themes[currentThemeKey].containerColor,
            borderRadius: 12,
            width: '100%',
            alignItems: 'center',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.2,
            shadowRadius: 4,
            elevation: 4,
        },
        themeOptionText: {
            fontSize: 16,
            fontWeight: '600',
            letterSpacing: 0.5,
            color: themes[currentThemeKey].textColor,
            textTransform: 'capitalize',
        },
    });

    return (
        <View style={styles.section}>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.sectionContainer}>
                <Text style={styles.label}>Theme: {currentThemeKey}</Text>
            </TouchableOpacity>

            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <FlatList
                            data={themeKeys}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    onPress={() => {
                                        onSelectTheme(item);
                                        setModalVisible(false);
                                    }}
                                    style={[styles.themeOption, item === currentThemeKey && { borderWidth: 2, borderColor: '#00C5F1' }]}
                                >
                                    <Text style={styles.themeOptionText}>{item}</Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

export default ThemeSelector;