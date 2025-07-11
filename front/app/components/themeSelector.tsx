import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, LayoutAnimation, UIManager, Platform } from 'react-native';
import { themes } from '../components/colors';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const ThemeSelector = ({ currentThemeKey, onSelectTheme }) => {
    const [expanded, setExpanded] = useState(false);
    const themeKeys = Object.keys(themes);

    const toggleExpand = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpanded(!expanded);
    };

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
            marginTop: 15,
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
                <Text style={styles.label}>Theme: {currentThemeKey} {expanded ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {expanded && (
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
                                item === currentThemeKey && { borderWidth: 2, borderColor:  themes[currentThemeKey].myMessageColor}
                            ]}
                        >
                            <Text style={styles.themeOptionText}>{item}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
        </View>
    );
};

export default ThemeSelector;
