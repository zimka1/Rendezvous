import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, Platform, UIManager } from 'react-native';
import { themes } from '../components/colors';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const ThemeSelector = ({ currentThemeKey, onSelectTheme }) => {
    const [expanded, setExpanded] = useState(false);
    const themeKeys = Object.keys(themes);
    const animation = useRef(new Animated.Value(0)).current; // 0 - collapsed, 1 - expanded

    const toggleExpand = () => {
        if (expanded) {
            Animated.timing(animation, {
                toValue: 0,
                duration: 250,
                easing: Easing.ease,
                useNativeDriver: false
            }).start(() => setExpanded(false));
        } else {
            setExpanded(true);
            Animated.timing(animation, {
                toValue: 1,
                duration: 250,
                easing: Easing.ease,
                useNativeDriver: false
            }).start();
        }
    };

    const containerHeight = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [0, themeKeys.length <= 8 ? 180 : 320]
    });

    const opacity = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 1]
    });

    const styles = StyleSheet.create({
        section: {
            width: "100%",
            marginBottom: 20,
            backgroundColor: themes[currentThemeKey].settingSectionColor,
            borderRadius: 20,
            padding: 25,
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
        themeGrid: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            width: '100%',
        },
        themeOption: {
            width: '47%',
            paddingVertical: 12,
            paddingHorizontal: 10,
            marginVertical: 6,
            backgroundColor: themes[currentThemeKey].containerColor,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
        },
        themeOptionText: {
            fontSize: 16,
            fontWeight: '500',
            letterSpacing: 0.5,
            color: themes[currentThemeKey].textColor,
            textTransform: 'capitalize',
        },
    });

    return (
        <View style={styles.section}>
            <TouchableOpacity onPress={toggleExpand} style={styles.sectionContainer}>
                <Text style={styles.label}>
                    Theme: {currentThemeKey} {expanded ? '▲' : '▼'}
                </Text>
            </TouchableOpacity>

            {expanded && (
                <Animated.View style={{ height: containerHeight, opacity, overflow: 'hidden', marginTop: 15, width: '100%' }}>
                    <View style={styles.themeGrid}>
                        {themeKeys.map((item) => (
                            <TouchableOpacity
                                key={item}
                                onPress={() => {
                                    onSelectTheme(item);
                                    toggleExpand();
                                }}
                                style={[
                                    styles.themeOption,
                                    item === currentThemeKey && { borderWidth: 2, borderColor: themes[currentThemeKey].myMessageColor }
                                ]}
                            >
                                <Text style={styles.themeOptionText}>{item}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </Animated.View>
            )}
        </View>
    );
};

export default ThemeSelector;
