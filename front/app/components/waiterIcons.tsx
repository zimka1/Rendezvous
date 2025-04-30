import React from "react";
import Svg, { Path, Circle, Line } from "react-native-svg";

export const SunIcon = ({ size = 24, color = "#000" }) => (
  <Svg viewBox="0 0 256 256" width={size} height={size} fill="none">
    <Circle cx="128" cy="128" r="60" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="128" y1="36" x2="128" y2="16" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="62.9" y1="62.9" x2="48.8" y2="48.8" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="36" y1="128" x2="16" y2="128" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="62.9" y1="193.1" x2="48.8" y2="207.2" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="128" y1="220" x2="128" y2="240" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="193.1" y1="193.1" x2="207.2" y2="207.2" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="220" y1="128" x2="240" y2="128" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
    <Line x1="193.1" y1="62.9" x2="207.2" y2="48.8" stroke={color} strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const MoonIcon = ({ size = 24, color = "#000" }) => (
  <Svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </Svg>
);
