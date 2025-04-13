import { StyleSheet } from "react-native";


const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    scroll: {
      alignItems: 'center',
      padding: 24,
    },
    profileSection: {
      alignItems: 'center',
      width: '100%',
    },
    avatar: {
      width: 120,
      height: 120,
      borderRadius: 60,
      marginBottom: 16,
    },
    infoBlock: {
      alignItems: 'center',
      marginBottom: 24,
    },
    label: {
      color: '#aaa',
      fontSize: 16,
    },
    value: {
      color: '#fff',
      fontSize: 20,
      fontWeight: 'bold',
      marginBottom: 8,
    },
    card: {
      width: '100%',
      borderColor: '#444',
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
    },
    cardLabel: {
      color: '#aaa',
      fontSize: 15,
    },
    cardValue: {
      color: '#aaa',
      fontSize: 17,
      fontWeight: 'bold',
      marginBottom: 12,
    },
    cardBio: {
      color: '#aaa',
      fontSize: 14,
      lineHeight: 18,
    },
    divider: {
      height: 1,
      backgroundColor: '#333',
      marginVertical: 8,
    },
    buttonWrapper: {
      width: 160,
      borderRadius: 12,
    },
    button: {
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
    },
    buttonText: {
      color: '#fff',
      fontWeight: 'bold',
      fontSize: 16,
    },
  });
  

  export default styles;