import React, { useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View, Text, Image, Dimensions } from 'react-native';
import { TableIcon } from '../components/chatListIcons'

interface UserCardProps {
  name: string;
  age: number;
  bio: string;
  photoBase64?: string; 
  onSwipeLeft?: () => void; 
  onSwipeRight?: () => void; 
  tableNumber?: number;
  backgroundColor?: string; 
}

/**
 * UserCard component represents an interactive swipeable user profile card.
 * 
 * Features:
 * - Swipe **left** or **right** to trigger optional callback handlers (`onSwipeLeft`, `onSwipeRight`).
 * - Swipe **up** to reveal the user bio; swipe **down** to hide it.
 * - Displays user photo, name, age, optional table number, and bio overlay.
 * - Adaptively resizes to screen width, with a maximum card width of 600px.
 * 
 * @component
 * 
 * @param {string} name - User's name displayed on the card.
 * @param {number} age - User's age displayed next to their name.
 * @param {string} bio - A short biography of the user shown on swipe up.
 * @param {string} [photoBase64] - Optional base64-encoded photo string. Falls back to a solid color background if not provided.
 * @param {() => void} [onSwipeLeft] - Optional callback triggered when the card is swiped left.
 * @param {() => void} [onSwipeRight] - Optional callback triggered when the card is swiped right.
 * @param {number} [tableNumber] - Optional number displayed alongside a table icon, if applicable.
 * @param {string} [backgroundColor='#aaa'] - Background color used when no photo is provided.
 * 
 * 
 * @returns {JSX.Element} The user card that could be swiped to the left and right.
 * @example
 * ```tsx
 * <UserCard
 *   name="Alice"
 *   age={28}
 *   bio="Software engineer who loves hiking and coffee."
 *   photoBase64={base64Photo}
 *   onSwipeLeft={() => console.log("Swiped left")}
 *   onSwipeRight={() => console.log("Swiped right")}
 *   tableNumber={5}
 * />
 * ```
 */

const UserCard: React.FC<UserCardProps> = ({ 
  name, 
  age, 
  bio, 
  photoBase64, 
  onSwipeLeft, 
  onSwipeRight,
  tableNumber,
  backgroundColor = '#aaa' // Default background when no photo
}) => {
  const pan = useRef(new Animated.ValueXY()).current;
  const [showBio, setShowBio] = useState(false);
  const [bioSwiped, setBioSwiped] = useState(false);
  const bioHeight = useRef(new Animated.Value(0)).current;
  const [bioHeightValue, setBioHeightValue] = useState(0); // Track bio height value
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
  const maxCardWidth = 600; 
  const baseRatio = 10 / 7;

  const cardWidth = Math.min(screenWidth * 0.9, maxCardWidth);
  const cardHeight = cardWidth * baseRatio;


const styles = StyleSheet.create({
  card: {
    width: cardWidth,
    height: cardHeight,
    borderRadius: 20,
    shadowColor: '#fff',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    overflow: 'hidden',
    position: 'relative',
  },
  userImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    backgroundColor: '#fff'
  },
  topInfo: {
    position: 'absolute',
    top: 20,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 10,
    zIndex: 2,
  },
  nameAge: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  bioContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(111, 111, 111, 0.95)',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    zIndex: 2,
  },
  bioText: {
    fontSize: 16,
    color: '#fff',
  },
  swipeHint: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 20,
    zIndex: 2,
  },
  swipeHintText: {
    color: 'white',
    fontSize: 16,
  },
  topInfoContainer: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  nameContainer: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 10,
  },
  tableContainer: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tableNumberText: {
    color: 'white',
    fontSize: 16,
    marginLeft: 5,
  },
});

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        if (bioSwiped) {    
            return;
        }
        // Handle horizontal swiping
        pan.setValue({ x: gestureState.dx, y: 0 });
        
        // Handle vertical swipe for bio
        if (showBio) {
          // When bio is shown, only allow closing (downward swipe)
          if (gestureState.dy > 0) {
            bioHeight.setValue(Math.max(200 - gestureState.dy, 0));
          }
        } else {
          // When bio is hidden, only allow opening (upward swipe)
          if (gestureState.dy < 0) {
            bioHeight.setValue(Math.min(Math.abs(gestureState.dy), 200));
          }
        }
      },
      onPanResponderRelease: (_, gestureState) => {

        // SWIPE UP TO OPEN BIO
        if (gestureState.dy < -70) { // More deliberate swipe required
            console.log("Debounce1")
          Animated.spring(bioHeight, {
            toValue: 200,
            speed: 20,
            useNativeDriver: false,
          }).start(() => {
            setShowBio(true);
            setBioSwiped(true); // Mark bio as swiped
            setBioHeightValue(200); // Update bio height value
          });
          return;
        } 
        // SWIPE DOWN TO CLOSE BIO
        else if (gestureState.dy > 50 && showBio) {
            console.log("Debounce2")
          // If swiped more than halfway, close completely
            Animated.timing(bioHeight, {
              toValue: 0,
              duration: 150, // Faster close when deliberately swiped
              useNativeDriver: false,
            }).start(() => {
                setShowBio(false);
                setBioSwiped(false); // Mark bio as swiped
                setBioHeightValue(0); // Reset bio height value
              });
         
          return;
        }
        
        // Handle partial swipes - snap to nearest state
        if (showBio) {
          if (bioHeightValue > 100) { // More than halfway open
            Animated.spring(bioHeight, {
              toValue: 200,
              speed: 10,
              useNativeDriver: false,
            }).start(() => setBioHeightValue(200));
          } else { // More than halfway closed
            Animated.timing(bioHeight, {
              toValue: 0,
              duration: 300,
              useNativeDriver: false,
            }).start(() => setBioHeightValue(0));
          }
        } else {
          if (bioHeightValue > 100) { // More than halfway open
            Animated.spring(bioHeight, {
              toValue: 200,
              speed: 10,
              useNativeDriver: false,
            }).start(() => setBioHeightValue(200));
          } else { // More than halfway closed
            Animated.timing(bioHeight, {
              toValue: 0,
              duration: 300,
              useNativeDriver: false,
            }).start(() => setBioHeightValue(0));
          }
        }
  
        // Handle card swipe only if handlers are provided
        const declineOrMatch = gestureState.dx
        console.log("gesture X: ", declineOrMatch)
        if (Math.abs(declineOrMatch) > 150) {
          Animated.timing(pan, {
            toValue: { 
              x: gestureState.dx > 0 ? 500 : -500, 
              y: 0 
            },
            duration: 200,
            useNativeDriver: false,
          }).start(() => {
            if (declineOrMatch > 0) {
              console.log("swipe right")
              onSwipeRight?.(); 
            } else if(declineOrMatch < 0) {
              console.log("swipe left")
              onSwipeLeft?.(); 
            }
            pan.setValue({ x: 0, y: 0 });
          });
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 5,
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ).current;

  const rotate = pan.x.interpolate({
    inputRange: [-200, 0, 200],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });

  return (
    <Animated.View
      style={[
        styles.card,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { rotate: rotate },
          ],
          backgroundColor: !photoBase64 ? backgroundColor : undefined,
        },
      ]}
      {...((onSwipeLeft || onSwipeRight) ? panResponder.panHandlers : {})}
    >
      
      {photoBase64 && (
      <Image 
          source={{ uri: `${photoBase64}` }} 
          style={styles.userImage}
          resizeMode="cover"
        />
      )}
      <View style={styles.topInfoContainer}>
      <View style={styles.nameContainer}>
        <Text style={styles.nameAge}>
          {name}{age ? `, ${age}` : ''}
        </Text>
      </View>
      
      {tableNumber !== undefined && (
        <View style={styles.tableContainer}>
          <TableIcon color="#fff" size={20} />
          <Text style={styles.tableNumberText}>{tableNumber}</Text>
        </View>
      )}
    </View>
            
      <Animated.View style={[styles.bioContainer, { height: bioHeight }]}>
        <Text style={styles.bioText}>{bio}</Text>
      </Animated.View>
      
      {!showBio && (
        <View style={styles.swipeHint}>
          <Text style={styles.swipeHintText}>↑ Swipe up for bio</Text>
        </View>
      )}
    </Animated.View>
  );
};


export default UserCard;
