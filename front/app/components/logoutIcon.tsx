import React from "react";
import Svg, { G, Line, Path, Polyline } from "react-native-svg";

type Props = {
    size?: number;
    color?: string;
};

export const LogoutIcon = ({ size = 24, color = "#000" }: Props) => (
    <Svg viewBox="0 0 24 24" width={size} height={size} fill="none">
        <G>
            <Line x1="7.6" y1="12" x2="22" y2="12"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <Path d="M11.9,0.8H4.5C3.1,0.8,2,1.9,2,3.2v17.5c0,1.4,1.1,2.5,2.5,2.5h7.4"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <Polyline points="18.2,8.2 22,12 18.2,15.8"
                stroke={color}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </G>
    </Svg>
);
