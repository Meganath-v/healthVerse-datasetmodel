import { FontAwesome5 } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { doc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import ChatBubble from '../components/ChatBubble';
import { auth, firestore } from '../firebaseConfig';

interface Message {
  id: string;
  text: string;
  isUser: boolean;
}

interface UserData {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  allergies: string;
  medicalHistory: string;
}

const QUESTIONS = [
  {
    id: 'name',
    text: "Hi there! I'm your HealthVerse assistant. Let's get your profile set up. First, what is your full name?",
    field: 'fullName',
    type: 'text',
  },
  {
    id: 'dob',
    text: "Nice to meet you! When were you born?",
    field: 'dateOfBirth',
    type: 'date',
  },
  {
    id: 'gender',
    text: "What is your gender?",
    field: 'gender',
    type: 'selection',
    options: ['Male', 'Female', 'Other'],
  },
  {
    id: 'bloodGroup',
    text: "What is your Blood Group?",
    field: 'bloodGroup',
    type: 'selection',
    options: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'],
  },
  {
    id: 'allergies',
    text: "Do you have any allergies? (e.g., Peanuts, Penicillin, Dust). If none, type 'None'.",
    field: 'allergies',
    type: 'text',
  },
  {
    id: 'history',
    text: "Lastly, do you have any existing medical conditions or past diagnoses we should know about? (e.g., Diabetes, Asthma). If none, type 'None'.",
    field: 'medicalHistory',
    type: 'text',
  },
];

export default function OnboardingScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userData, setUserData] = useState<UserData>({
    fullName: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    allergies: '',
    medicalHistory: '',
  });
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    // Add initial question
    addBotMessage(QUESTIONS[0].text);
  }, []);

  const addBotMessage = (text: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      text,
      isUser: false,
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  const addUserMessage = (text: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      text,
      isUser: true,
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  const handleSend = async () => {
    if (!inputText.trim()) return;

    const answer = inputText.trim();
    addUserMessage(answer);
    setInputText('');
    processAnswer(answer);
  };

  const handleSelection = (option: string) => {
    addUserMessage(option);
    processAnswer(option);
  };

  const handleDateConfirm = (event: any, selectedDate?: Date) => {
    if (selectedDate) {
        setDate(selectedDate);
        const dateString = selectedDate.toLocaleDateString();
        addUserMessage(dateString);
        processAnswer(dateString);
    }
  };

  const processAnswer = async (answer: string) => {
    const currentQuestion = QUESTIONS[currentQuestionIndex];
    
    // Update user data
    setUserData((prev) => ({ ...prev, [currentQuestion.field]: answer }));

    // Move to next question or finish
    if (currentQuestionIndex < QUESTIONS.length - 1) {
      setTimeout(() => {
        const nextQuestion = QUESTIONS[currentQuestionIndex + 1];
        addBotMessage(nextQuestion.text);
        setCurrentQuestionIndex((prev) => prev + 1);
      }, 500);
    } else {
      await finishOnboarding(answer); 
    }
  };

  const finishOnboarding = async (lastAnswer: string) => {
    const finalData = { ...userData, [QUESTIONS[QUESTIONS.length - 1].field]: lastAnswer };
    
    setLoading(true);
    addBotMessage("Thank you! Saving your profile...");

    try {
      const user = auth.currentUser;
      if (user) {
        await updateDoc(doc(firestore, 'users', user.uid), {
            ...finalData,
            isProfileComplete: true,
        });
        
        setTimeout(() => {
            router.replace('./dashboard');
        }, 1500);
      } else {
        router.replace('./login');
      }
    } catch (error: any) {
      console.error("Error saving profile:", error);
      Alert.alert("Error", "Failed to save profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const renderFooter = () => {
    const currentQuestion = QUESTIONS[currentQuestionIndex];
    
    if (loading) return null;

    if (currentQuestion && currentQuestion.type === 'selection' && currentQuestion.options) {
      return (
        <View style={styles.inputContainer}>
            <View style={styles.selectionContainer}>
                {currentQuestion.options.map((option) => (
                    <TouchableOpacity
                        key={option}
                        style={styles.selectionButton}
                        onPress={() => handleSelection(option)}
                    >
                        <Text style={styles.selectionText}>{option}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
      );
    }

    if (currentQuestion && currentQuestion.type === 'date') {
        return (
            <View style={[styles.inputContainer, { justifyContent: 'center' }]}>
                {Platform.OS === 'ios' ? (
                   <DateTimePicker
                      value={date}
                      mode="date"
                      display="default"
                      onChange={handleDateConfirm}
                      maximumDate={new Date()}
                   />
                ) : (
                    <>
                        <TouchableOpacity 
                            style={styles.dateButton}
                            onPress={() => setShowPicker(true)}
                        >
                        <Text style={styles.dateButtonText}>
                            {date ? date.toLocaleDateString() : 'Select Date'}
                        </Text>
                        <FontAwesome5 name="calendar" size={20} color="#2563EB" />
                        </TouchableOpacity>
                        {showPicker && (
                            <DateTimePicker
                                value={date}
                                mode="date"
                                display="default"
                                onChange={(event, selectedDate) => {
                                    setShowPicker(false);
                                    handleDateConfirm(event, selectedDate);
                                }}
                                maximumDate={new Date()}
                            />
                        )}
                    </>
                )}
            </View>
        );
    }

    return (
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Type your answer..."
          placeholderTextColor="#9CA3AF"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSend}
        />
        <TouchableOpacity style={styles.sendButton} onPress={handleSend}>
          <FontAwesome5 name="paper-plane" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <LinearGradient colors={['#F0F6FF', '#E0F2FE']} style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
            <Text style={styles.headerTitle}>Health Profile</Text>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <ChatBubble message={item.text} isUser={item.isUser} />}
              contentContainerStyle={styles.chatContent}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
              onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
            />
            {renderFooter()}
        </KeyboardAvoidingView>
      </SafeAreaView>
      
      {loading && (
        <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#2563EB" />
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
    backgroundColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  chatContent: {
    padding: 16,
    paddingBottom: 20,
    flexGrow: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  input: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1F2937',
    marginRight: 8,
  },
  sendButton: {
    backgroundColor: '#2563EB',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  selectionContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    width: '100%',
  },
  selectionButton: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  selectionText: {
    color: '#1E40AF',
    fontWeight: '600',
    fontSize: 16,
  },
  dateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 10,
  },
  dateButtonText: {
      fontSize: 16,
      color: '#2563EB',
      marginRight: 10
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
