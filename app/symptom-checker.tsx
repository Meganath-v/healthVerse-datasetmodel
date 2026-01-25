// screens/SymptomChecker.tsx - Disease Prediction Based on Symptoms
import { FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import * as Animatable from 'react-native-animatable';

// OpenRouter API Configuration
const OPENROUTER_API_KEY = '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';
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const FREE_DEEPSEEK_MODEL = 'deepseek/deepseek-chat';

import { router } from 'expo-router';
import { getAuth } from 'firebase/auth';
import { doc, getDoc, getFirestore } from 'firebase/firestore';

/* ────────────────────────────────────────── */
/*                 Types & data               */
/* ────────────────────────────────────────── */

interface Symptom {
  id: string;
  name: string;
  category: string;
}

interface Disease {
  name: string;
  description: string;
  severity: 'Mild' | 'Moderate' | 'Severe' | 'Chronic';
  category: 'Infectious' | 'Chronic' | 'Acute' | 'Genetic' | 'Rubella' | 'Neurological' | 'Musculoskeletal' | 'Endocrine';
  commonSymptoms: string[];
  recommendations: string[];
  prevalentIn: string[];
}

interface ConsultationResult {
  id: string;
  selectedSymptoms: string[];
  predictedDiseases: Disease[];
  timestamp: string;
  recommendations: string[];
}

// Comprehensive Indian disease database with symptoms
const INDIAN_DISEASES: Disease[] = [
  {
    name: 'Malaria',
    description: 'Mosquito-borne infectious disease common in tropical regions of India',
    severity: 'Severe',
    category: 'Infectious',
    commonSymptoms: ['fever', 'chills', 'headache', 'nausea', 'vomiting', 'body_ache', 'fatigue'],
    recommendations: ['Immediate medical attention', 'Blood test for confirmation', 'Antimalarial medication'],
    prevalentIn: ['West Bengal', 'Odisha', 'Jharkhand', 'Chhattisgarh', 'Madhya Pradesh']
  },
  {
    name: 'Dengue Fever',
    description: 'Viral infection transmitted by Aedes mosquitoes, common during monsoons',
    severity: 'Severe',
    category: 'Infectious',
    commonSymptoms: ['high_fever', 'severe_headache', 'body_ache', 'rash', 'nausea', 'vomiting'],
    recommendations: ['Immediate hospitalization if severe', 'Platelet count monitoring', 'Adequate fluid intake'],
    prevalentIn: ['Delhi', 'Kerala', 'Tamil Nadu', 'Punjab', 'Haryana']
  },
  {
    name: 'Tuberculosis (TB)',
    description: 'Bacterial infection primarily affecting lungs, highly prevalent in India',
    severity: 'Severe',
    category: 'Infectious',
    commonSymptoms: ['persistent_cough', 'fever', 'night_sweats', 'weight_loss', 'chest_pain', 'fatigue'],
    recommendations: ['DOTS therapy', 'Sputum test', 'Chest X-ray', 'Complete isolation initially'],
    prevalentIn: ['All states', 'Higher in urban slums', 'Maharashtra', 'Uttar Pradesh']
  },
  {
    name: 'Typhoid',
    description: 'Bacterial infection caused by Salmonella typhi, common due to poor sanitation',
    severity: 'Moderate',
    category: 'Infectious',
    commonSymptoms: ['prolonged_fever', 'headache', 'abdominal_pain', 'diarrhea', 'rose_spots', 'weakness'],
    recommendations: ['Antibiotic treatment', 'Widal test', 'Complete rest', 'Proper hygiene'],
    prevalentIn: ['Bihar', 'West Bengal', 'Uttar Pradesh', 'Delhi', 'Rajasthan']
  },
  {
    name: 'Diabetes Mellitus',
    description: 'Metabolic disorder with high blood sugar levels, epidemic in India',
    severity: 'Moderate',
    category: 'Chronic',
    commonSymptoms: ['frequent_urination', 'excessive_thirst', 'unexplained_weight_loss', 'fatigue', 'blurred_vision'],
    recommendations: ['Blood sugar monitoring', 'Dietary changes', 'Regular exercise', 'Medication compliance'],
    prevalentIn: ['Kerala', 'Tamil Nadu', 'Punjab', 'Goa', 'Delhi']
  },
  {
    name: 'Hypertension',
    description: 'High blood pressure, silent killer affecting millions in India',
    severity: 'Moderate',
    category: 'Chronic',
    commonSymptoms: ['headache', 'dizziness', 'chest_pain', 'shortness_of_breath', 'nosebleeds'],
    recommendations: ['Regular BP monitoring', 'Low sodium diet', 'Weight management', 'Stress reduction'],
    prevalentIn: ['Kerala', 'Punjab', 'Tamil Nadu', 'Delhi', 'Maharashtra']
  },
  {
    name: 'Jaundice (Hepatitis)',
    description: 'Liver condition causing yellowing of skin and eyes',
    severity: 'Moderate',
    category: 'Infectious',
    commonSymptoms: ['yellow_skin', 'yellow_eyes', 'dark_urine', 'pale_stool', 'abdominal_pain', 'fatigue'],
    recommendations: ['Liver function tests', 'Rest and hydration', 'Avoid alcohol', 'Vaccination for Hepatitis B'],
    prevalentIn: ['West Bengal', 'Bihar', 'Assam', 'Uttar Pradesh', 'Delhi']
  },
  {
    name: 'Chikungunya',
    description: 'Viral disease transmitted by mosquitoes causing severe joint pain',
    severity: 'Moderate',
    category: 'Infectious',
    commonSymptoms: ['fever', 'severe_joint_pain', 'muscle_pain', 'headache', 'rash', 'fatigue'],
    recommendations: ['Pain management', 'Adequate rest', 'Physiotherapy', 'Mosquito control measures'],
    prevalentIn: ['Karnataka', 'Maharashtra', 'Rajasthan', 'Delhi', 'Andhra Pradesh']
  },
  {
    name: 'Gastroenteritis',
    description: 'Stomach flu causing inflammation of digestive tract',
    severity: 'Mild',
    category: 'Infectious',
    commonSymptoms: ['diarrhea', 'vomiting', 'abdominal_cramps', 'nausea', 'fever', 'dehydration'],
    recommendations: ['Oral rehydration therapy', 'BRAT diet', 'Avoid dairy products', 'Probiotics'],
    prevalentIn: ['All states during monsoon', 'Higher in areas with poor sanitation']
  },
  {
    name: 'Common Cold',
    description: 'Viral respiratory infection affecting upper respiratory tract',
    severity: 'Mild',
    category: 'Infectious',
    commonSymptoms: ['runny_nose', 'sneezing', 'cough', 'sore_throat', 'mild_fever', 'body_ache'],
    recommendations: ['Rest and fluids', 'Steam inhalation', 'Warm saltwater gargling', 'Vitamin C'],
    prevalentIn: ['All states', 'More common during winter months']
  },
  {
    name: 'COVID-19',
    description: 'Viral respiratory illness caused by SARS-CoV-2',
    severity: 'Severe',
    category: 'Rubella',
    commonSymptoms: ['fever', 'dry_cough', 'fatigue', 'loss_of_taste', 'loss_of_smell', 'shortness_of_breath'],
    recommendations: ['Isolate immediately', 'Monitor oxygen levels', 'Consult doctor if breathing is difficult'],
    prevalentIn: ['All states']
  },
  {
    name: 'Migraine',
    description: 'Severe recurring headache, often with nausea and light sensitivity',
    severity: 'Moderate',
    category: 'Neurological',
    commonSymptoms: ['severe_headache', 'nausea', 'sensitivity_to_light', 'blurred_vision', 'dizziness'],
    recommendations: ['Rest in a dark room', 'Pain relief medication', 'Stay hydrated', 'Avoid triggers'],
    prevalentIn: ['Urban areas', 'High stress environments']
  },
  {
    name: 'Anemia',
    description: 'Details lack of healthy red blood cells to carry oxygen',
    severity: 'Moderate',
    category: 'Chronic',
    commonSymptoms: ['fatigue', 'weakness', 'dizziness', 'pale_skin', 'cold_hands_feet', 'shortness_of_breath'],
    recommendations: ['Iron-rich diet', 'Iron supplements', 'Vitamin C intake'],
    prevalentIn: ['Across India', 'Common in women and children']
  },
  {
    name: 'Arthritis',
    description: 'Inflammation of one or more joints causing pain and stiffness',
    severity: 'Chronic',
    category: 'Musculoskeletal',
    commonSymptoms: ['joint_pain', 'stiffness', 'swelling', 'reduced_range_of_motion'],
    recommendations: ['Physical therapy', 'Pain management', 'Regular gentle exercise', 'Weight management'],
    prevalentIn: ['Senior citizens', 'All states']
  },
  {
    name: 'Hypothyroidism',
    description: 'Thyroid gland does not produce enough thyroid hormone',
    severity: 'Chronic',
    category: 'Endocrine',
    commonSymptoms: ['fatigue', 'weight_gain', 'cold_sensitivity', 'dry_skin', 'hair_loss'],
    recommendations: ['Thyroid hormone replacement', 'Regular TSH testing', 'Balanced diet'],
    prevalentIn: ['All states', 'Common in women']
  },
  {
    name: 'Heat Stroke',
    description: 'Condition caused by your body overheating, usually as a result of prolonged exposure to or physical exertion in high temperatures',
    severity: 'Severe',
    category: 'Acute',
    commonSymptoms: ['high_fever', 'headache', 'dizziness', 'nausea', 'confusion', 'no_sweating'],
    recommendations: ['Move to cool place', 'Cool water sponging', 'Rehydration', 'Medical emergency - call ambulance'],
    prevalentIn: ['Summer months', 'North and Central India']
  }
];

// Comprehensive symptom database
const ALL_SYMPTOMS: Symptom[] = [
  { id: 'fever', name: 'Fever', category: 'General' },
  { id: 'high_fever', name: 'High Fever (>102°F)', category: 'General' },
  { id: 'prolonged_fever', name: 'Prolonged Fever', category: 'General' },
  { id: 'mild_fever', name: 'Mild Fever', category: 'General' },
  { id: 'chills', name: 'Chills', category: 'General' },
  { id: 'headache', name: 'Headache', category: 'Neurological' },
  { id: 'severe_headache', name: 'Severe Headache', category: 'Neurological' },
  { id: 'sensitivity_to_light', name: 'Sensitivity to Light', category: 'Neurological' },
  { id: 'body_ache', name: 'Body Ache', category: 'Musculoskeletal' },
  { id: 'muscle_pain', name: 'Muscle Pain', category: 'Musculoskeletal' },
  { id: 'joint_pain', name: 'Joint Pain', category: 'Musculoskeletal' },
  { id: 'severe_joint_pain', name: 'Severe Joint Pain', category: 'Musculoskeletal' },
  { id: 'stiffness', name: 'Joint Stiffness', category: 'Musculoskeletal' },
  { id: 'swelling', name: 'Joint Swelling', category: 'Musculoskeletal' },
  { id: 'fatigue', name: 'Fatigue/Weakness', category: 'General' },
  { id: 'weakness', name: 'General Weakness', category: 'General' },
  { id: 'nausea', name: 'Nausea', category: 'Gastrointestinal' },
  { id: 'vomiting', name: 'Vomiting', category: 'Gastrointestinal' },
  { id: 'diarrhea', name: 'Diarrhea', category: 'Gastrointestinal' },
  { id: 'abdominal_pain', name: 'Abdominal Pain', category: 'Gastrointestinal' },
  { id: 'abdominal_cramps', name: 'Abdominal Cramps', category: 'Gastrointestinal' },
  { id: 'persistent_cough', name: 'Persistent Cough', category: 'Respiratory' },
  { id: 'dry_cough', name: 'Dry Cough', category: 'Respiratory' },
  { id: 'cough', name: 'Cough', category: 'Respiratory' },
  { id: 'chest_pain', name: 'Chest Pain', category: 'Respiratory' },
  { id: 'shortness_of_breath', name: 'Shortness of Breath', category: 'Respiratory' },
  { id: 'sore_throat', name: 'Sore Throat', category: 'Respiratory' },
  { id: 'runny_nose', name: 'Runny Nose', category: 'Respiratory' },
  { id: 'sneezing', name: 'Sneezing', category: 'Respiratory' },
  { id: 'loss_of_taste', name: 'Loss of Taste', category: 'Neurological' },
  { id: 'loss_of_smell', name: 'Loss of Smell', category: 'Neurological' },
  { id: 'night_sweats', name: 'Night Sweats', category: 'General' },
  { id: 'weight_loss', name: 'Unexplained Weight Loss', category: 'General' },
  { id: 'weight_gain', name: 'Unexplained Weight Gain', category: 'General' },
  { id: 'unexplained_weight_loss', name: 'Unexplained Weight Loss', category: 'General' },
  { id: 'frequent_urination', name: 'Frequent Urination', category: 'Urological' },
  { id: 'excessive_thirst', name: 'Excessive Thirst', category: 'General' },
  { id: 'blurred_vision', name: 'Blurred Vision', category: 'Neurological' },
  { id: 'dizziness', name: 'Dizziness', category: 'Neurological' },
  { id: 'confusion', name: 'Confusion', category: 'Neurological' },
  { id: 'rash', name: 'Skin Rash', category: 'Dermatological' },
  { id: 'yellow_skin', name: 'Yellowing of Skin', category: 'Dermatological' },
  { id: 'yellow_eyes', name: 'Yellowing of Eyes', category: 'Dermatological' },
  { id: 'pale_skin', name: 'Pale Skin', category: 'Dermatological' },
  { id: 'dry_skin', name: 'Dry Skin', category: 'Dermatological' },
  { id: 'hair_loss', name: 'Hair Loss', category: 'Dermatological' },
  { id: 'cold_hands_feet', name: 'Cold Hands & Feet', category: 'Circulatory' },
  { id: 'cold_sensitivity', name: 'Sensitivity to Cold', category: 'General' },
  { id: 'no_sweating', name: 'Absence of Sweating', category: 'General' },
  { id: 'dark_urine', name: 'Dark Colored Urine', category: 'Urological' },
  { id: 'pale_stool', name: 'Pale Colored Stool', category: 'Gastrointestinal' },
  { id: 'rose_spots', name: 'Rose Colored Spots', category: 'Dermatological' },
  { id: 'dehydration', name: 'Signs of Dehydration', category: 'General' },
  { id: 'nosebleeds', name: 'Frequent Nosebleeds', category: 'General' }
];

const HEALTH_TIPS = [
  '🩺 Regular health checkups can prevent serious conditions',
  '💧 Stay hydrated - drink 8-10 glasses of water daily',
  '🦟 Use mosquito repellents during monsoon season',
  '🧼 Wash hands frequently to prevent infections',
  '🥗 Maintain a balanced diet rich in vitamins',
  '🏃‍♂️ Regular exercise boosts immunity naturally'
];

const severityColors = {
  Mild: '#10b981',
  Moderate: '#f59e0b', 
  Severe: '#ef4444',
  Chronic: '#8b5cf6'
};

export default function SymptomChecker() {
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [predictedDiseases, setPredictedDiseases] = useState<Disease[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tip, setTip] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedDisease, setSelectedDisease] = useState<Disease | null>(null);

  // New State for AI Analysis
  const [aiAnalysis, setAiAnalysis] = useState<{
    specialist: string;
    reasoning: string;
    urgency: string;
  } | null>(null);
  
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    setTip(HEALTH_TIPS[Math.floor(Math.random() * HEALTH_TIPS.length)]);
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const auth = getAuth();
      const user = auth.currentUser;
      if (user) {
        const db = getFirestore();
        const docRef = await getDoc(doc(db, 'users', user.uid));
        if (docRef.exists()) {
          setUserProfile(docRef.data());
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  const categories = ['All', ...Array.from(new Set(ALL_SYMPTOMS.map(s => s.category)))];

  const filteredSymptoms = ALL_SYMPTOMS.filter(symptom => {
    const matchesCategory = activeCategory === 'All' || symptom.category === activeCategory;
    const matchesSearch = symptom.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const toggleSymptom = (symptomId: string) => {
    setSelectedSymptoms(prev => 
      prev.includes(symptomId) 
        ? prev.filter(id => id !== symptomId)
        : [...prev, symptomId]
    );
  };

  const predictDiseases = async () => {
    if (selectedSymptoms.length === 0) {
      Alert.alert('Select Symptoms', 'Please select at least one symptom to get predictions.');
      return;
    }

    setLoading(true);

    try {
      const symptomNames = selectedSymptoms.map(id => ALL_SYMPTOMS.find(s => s.id === id)?.name).join(', ');
      
      const profileContext = userProfile ? `
        Patient Profile:
        - Age: ${userProfile.age || 'Unknown'}
        - Gender: ${userProfile.gender || 'Unknown'}
        - Medical History: ${userProfile.medicalHistory || 'None'}
        - Allergies: ${userProfile.allergies || 'None'}
      ` : 'Patient Profile: Unknown';

      const prompt = `
        ${profileContext}
        Symptoms Reported: ${symptomNames}

        Task: Analyze these symptoms for this patient. 
        1. Recommend the SINGLE best medical specialist type they should see (e.g., Cardiologist, Orthopedist, General Physician).
        2. Provide a brief 1-sentence reasoning.
        3. Assess urgency (Low, Moderate, High).

        Format response EXACTLY as JSON:
        {
          "specialist": "Specialist Name",
          "reasoning": "Brief explanation",
          "urgency": "High/Moderate/Low"
        }
      `;

      const response = await fetch(OPENROUTER_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://healthverse.app',
          'X-Title': 'HealthVerse Symptom Checker',
        },
        body: JSON.stringify({
          model: FREE_DEEPSEEK_MODEL,
          messages: [
            { role: 'system', content: 'You are an AI medical triage assistant. Output JSON only.' },
            { role: 'user', content: prompt }
          ],
          temperature: 0.3, 
          max_tokens: 200,
        }),
      });

      const data = await response.json();
      const content = data.choices[0].message.content;
      
      // Basic clean up if markdown is present
      const jsonStr = content.replace(/```json/g, '').replace(/```/g, '').trim();
      const result = JSON.parse(jsonStr);

      setAiAnalysis({
        specialist: result.specialist,
        reasoning: result.reasoning,
        urgency: result.urgency
      });
      
      setShowResults(true);

    } catch (error) {
      console.error('AI Analysis Error:', error);
      Alert.alert("Analysis Error", "Could not complete AI analysis. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const clearSelection = () => {
    setSelectedSymptoms([]);
    setAiAnalysis(null);
    setPredictedDiseases([]);
    setShowResults(false);
  };

  const showDiseaseDetails = (disease: Disease) => {
    setSelectedDisease(disease);
    setShowDetailsModal(true);
  };

  const showDisclaimer = () => {
    Alert.alert(
      '⚠️ Medical Disclaimer',
      'The results provided by this app are for informational purposes only and do not constitute medical advice.\n\nPlease ALWAYS consult a qualified healthcare professional for proper diagnosis and treatment. Do not take medical actions based solely on this app.',
      [{ text: 'I Understand', style: 'default' }]
    );
  };

  return (
    <LinearGradient colors={['#F0F6FF', '#BFDBFE']} style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2563EB" />
      
      {/* Header - Matching PrescriptionArchive design */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? 50 : 60 }]}>
        <View style={styles.headerRow}>
          <View style={styles.symptomIconContainer}>
            <FontAwesome5 name="user-md" size={32} color="#ffffff" />
            <View style={styles.onlineIndicator} />
          </View>

          <View style={styles.titleSection}>
            <Text style={styles.greetingLine}>AI Health Assistant</Text>
            <Text style={styles.userName}>Symptom Checker</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity 
              style={styles.headerActionBtn} 
              onPress={showDisclaimer}
              activeOpacity={0.8}
            >
              <FontAwesome5 name="question" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Tip Card - Matching design */}
      <View style={styles.tipCard}>
        <View style={styles.tipIconWrap}>
          <FontAwesome5 name="user-md" color="#f97316" size={24} />
        </View>
        <View style={styles.tipContent}>
          <Text style={styles.tipTitle}>Health Tip</Text>
          <Text style={styles.tipText}>{tip}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.content}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search symptoms..."
            placeholderTextColor="#94a3b8"
            style={styles.searchInput}
          />
        </View>

        {/* Category Filter */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
          contentContainerStyle={styles.categoryContainer}
        >
          {categories.map(category => (
            <TouchableOpacity
              key={category}
              onPress={() => setActiveCategory(category)}
              style={[
                styles.categoryChip,
                activeCategory === category && styles.activeCategoryChip
              ]}
              activeOpacity={0.8}
            >
              <Text style={[
                styles.categoryText,
                activeCategory === category && styles.activeCategoryText
              ]}>
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Selected Symptoms Count */}
        <View style={styles.selectionCount}>
          <Text style={styles.selectionText}>
            {selectedSymptoms.length} symptom(s) selected
          </Text>
          {selectedSymptoms.length > 0 && (
            <TouchableOpacity onPress={clearSelection} activeOpacity={0.8}>
              <Text style={styles.clearText}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Symptoms Grid */}
        <View style={styles.symptomsGrid}>
          {filteredSymptoms.map((symptom, index) => (
            <Animatable.View 
              key={symptom.id}
              animation="fadeInUp"
              delay={index * 50}
              style={styles.symptomItemWrapper}
            >
              <TouchableOpacity
                onPress={() => toggleSymptom(symptom.id)}
                style={[
                  styles.symptomItem,
                  selectedSymptoms.includes(symptom.id) && styles.selectedSymptom
                ]}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.symptomText,
                  selectedSymptoms.includes(symptom.id) && styles.selectedSymptomText
                ]}>
                  {symptom.name}
                </Text>
                {selectedSymptoms.includes(symptom.id) && (
                  <FontAwesome5 name="check" size={16} color="#fff" style={styles.checkIcon} />
                )}
              </TouchableOpacity>
            </Animatable.View>
          ))}
        </View>

        {/* Check Button */}
        <TouchableOpacity
          onPress={predictDiseases}
          disabled={loading || selectedSymptoms.length === 0}
          style={[
            styles.checkButton,
            (loading || selectedSymptoms.length === 0) && styles.checkButtonDisabled
          ]}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <FontAwesome5 name="brain" size={18} color="#fff" />
              <Text style={styles.checkButtonText}>AI Analyze Symptoms</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* ✅ RESULTS MODAL (Replaces inline results) */}
      <Modal visible={showResults} transparent animationType="slide" onRequestClose={() => setShowResults(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>AI Analysis Results</Text>
              <TouchableOpacity 
                onPress={() => setShowResults(false)}
                style={styles.closeButton}
                activeOpacity={0.8}
              >
                <FontAwesome5 name="times" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {aiAnalysis ? (
                <View style={{ paddingVertical: 10 }}>
                    <View style={{ 
                        backgroundColor: aiAnalysis.urgency === 'High' ? '#FEE2E2' : '#EFF6FF', 
                        padding: 16, 
                        borderRadius: 12, 
                        borderLeftWidth: 4, 
                        borderLeftColor: aiAnalysis.urgency === 'High' ? '#EF4444' : '#2563EB',
                        marginBottom: 20
                    }}>
                        <Text style={{ fontSize: 14, color: '#6B7280', marginBottom: 4 }}>Recommended Specialist:</Text>
                        <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#1F2937', marginBottom: 10 }}>
                            {aiAnalysis.specialist}
                        </Text>
                        <Text style={{ fontSize: 16, color: '#374151', lineHeight: 24 }}>
                            {aiAnalysis.reasoning}
                        </Text>
                    </View>

                    <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 12, color: '#374151' }}>Next Steps:</Text>
                    
                    <TouchableOpacity
                        style={{
                            backgroundColor: '#2563EB',
                            paddingVertical: 16,
                            borderRadius: 12,
                            alignItems: 'center',
                            flexDirection: 'row',
                            justifyContent: 'center',
                            marginBottom: 12,
                            shadowColor: '#2563EB',
                            shadowOpacity: 0.3,
                            shadowOffset: { width: 0, height: 4 },
                            elevation: 4
                        }}
                        onPress={() => {
                            setShowResults(false);
                            // Pass the specialist as a search parameter to the locator
                            router.push({
                                pathname: '/emergency-locator', 
                                params: { search: aiAnalysis?.specialist }
                            });
                        }}
                    >
                        <FontAwesome5 name="hospital-alt" size={18} color="#fff" style={{ marginRight: 8 }} />
                        <Text style={{ color: '#fff', fontSize: 16, fontWeight: 'bold' }}>
                            Find {aiAnalysis.specialist} Hospitals
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={{
                            backgroundColor: '#fff',
                            borderWidth: 1,
                            borderColor: '#E5E7EB',
                            paddingVertical: 14,
                            borderRadius: 12,
                            alignItems: 'center',
                        }}
                        onPress={() => setShowResults(false)}
                    >
                        <Text style={{ color: '#6B7280', fontSize: 16, fontWeight: '600' }}>Close</Text>
                    </TouchableOpacity>

                </View>
              ) : (
                <View style={styles.noResultsContainer}>
                  <ActivityIndicator size="large" color="#2563EB" />
                  <Text style={{ marginTop: 10, color: '#6B7280' }}>Analyzing...</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Disease Details Modal */}
      <Modal visible={showDetailsModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedDisease && (
                <>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>{selectedDisease.name}</Text>
                    <TouchableOpacity 
                      onPress={() => setShowDetailsModal(false)}
                      style={styles.closeButton}
                      activeOpacity={0.8}
                    >
                      <FontAwesome5 name="times" size={20} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  <View style={[
                    styles.modalSeverityBadge,
                    { backgroundColor: severityColors[selectedDisease.severity] }
                  ]}>
                    <Text style={styles.modalSeverityText}>{selectedDisease.severity}</Text>
                  </View>

                  <Text style={styles.modalDescription}>{selectedDisease.description}</Text>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Common Symptoms</Text>
                    <View style={styles.symptomsList}>
                      {selectedDisease.commonSymptoms.map(symptomId => {
                        const symptom = ALL_SYMPTOMS.find(s => s.id === symptomId);
                        return symptom ? (
                          <View key={symptomId} style={styles.modalSymptomItem}>
                            <FontAwesome5 name="circle" size={6} color="#2563EB" />
                            <Text style={styles.modalSymptomText}>{symptom.name}</Text>
                          </View>
                        ) : null;
                      })}
                    </View>
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Recommendations</Text>
                    {selectedDisease.recommendations.map((rec, index) => (
                      <View key={index} style={styles.recommendationItem}>
                        <FontAwesome5 name="check-circle" size={16} color="#10b981" />
                        <Text style={styles.recommendationText}>{rec}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Prevalent Areas</Text>
                    <Text style={styles.prevalentText}>
                      {selectedDisease.prevalentIn.join(', ')}
                    </Text>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

/* ────────────────────────────────────────── */
/*                   Styles                   */
/* ────────────────────────────────────────── */
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Header - Copied from PrescriptionArchive
  header: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingBottom: 30,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    shadowColor: '#667eea',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  headerRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between' 
  },
  symptomIconContainer: { 
    width: 74, 
    height: 74, 
    borderRadius: 37, 
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', 
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
    position: 'relative',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10b981',
    borderWidth: 3,
    borderColor: '#2563EB',
  },
  titleSection: { marginLeft: 20, flex: 1 },
  greetingLine: { fontSize: 18, color: 'rgba(255,255,255,0.9)', marginBottom: 4 },
  userName: { fontSize: 28, color: '#fff', fontWeight: 'bold' },
  headerActionBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 25,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },

  // Tip Card - Copied from PrescriptionArchive
  tipCard: {
    marginHorizontal: 20,
    marginTop: -15,
    marginBottom: 20,
    backgroundColor: '#fcb69f',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#fcb69f',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 15,
    elevation: 8,
  },
  tipIconWrap: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  tipContent: { flex: 1 },
  tipTitle: {
    fontSize: 12,
    color: '#7c2d12',
    fontWeight: '600',
    marginBottom: 4,
    opacity: 0.8,
  },
  tipText: { 
    color: '#7c2d12', 
    fontWeight: '700', 
    fontSize: 16,
    lineHeight: 22,
  },

  content: { flex: 1 },

  // Search
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  searchInput: {
    borderBottomWidth: 2,
    borderBottomColor: '#2563EB',
    paddingVertical: 12,
    fontSize: 16,
    color: '#1E3A8A',
  },

  // Categories
  categoryScroll: { marginBottom: 15 },
  categoryContainer: {
    paddingHorizontal: 20,
    paddingRight: 40,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#2563EB',
    backgroundColor: 'rgba(255,255,255,0.9)',
    marginRight: 8,
  },
  activeCategoryChip: { backgroundColor: '#2563EB' },
  categoryText: { color: '#2563EB', fontWeight: '600', fontSize: 14 },
  activeCategoryText: { color: '#fff' },

  // Selection count
  selectionCount: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  selectionText: { fontSize: 16, color: '#64748B', fontWeight: '500' },
  clearText: { color: '#ef4444', fontSize: 14, fontWeight: '600' },

  // Symptoms grid
  symptomsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 15,
    marginBottom: 20,
  },
  symptomItemWrapper: { width: '50%', padding: 5 },
  symptomItem: {
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    minHeight: 50,
    justifyContent: 'center',
    position: 'relative',
  },
  selectedSymptom: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  symptomText: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
    textAlign: 'center',
  },
  selectedSymptomText: { color: '#fff' },
  checkIcon: {
    position: 'absolute',
    top: 4,
    right: 8,
  },

  // Check button
  checkButton: {
    flexDirection: 'row',
    backgroundColor: '#2563EB',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginBottom: 30,
    elevation: 8,
    shadowColor: '#2563EB',
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  checkButtonDisabled: { opacity: 0.5 },
  checkButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
    marginLeft: 8,
  },

  // Results
  resultsSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2563EB',
    marginBottom: 8,
  },
  resultsSubtitle: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 20,
    lineHeight: 20,
  },

  // Disease cards
  diseaseCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(37,99,235,0.1)',
    elevation: 3,
    shadowColor: '#2563EB',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
  },
  diseaseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  diseaseInfo: {
    flex: 1,
    marginRight: 10,
  },
  diseaseName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E3A8A',
    marginBottom: 6,
  },
  severityBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  noResultsContainer: {
    alignItems: 'center',
    padding: 30,
    marginTop: 20,
  },
  noResultsText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
  },
  closeResultsBtn: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  closeResultsBtnText: {
    color: '#4B5563',
    fontWeight: '600',
    fontSize: 16,
  },
  severityText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 12,
  },
  matchContainer: { alignItems: 'flex-end' },
  matchPercentage: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
    marginBottom: 4,
  },
  diseaseDescription: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    marginBottom: 8,
  },
  categoryLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(245,158,11,0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  disclaimerText: {
    fontSize: 14,
    color: '#92400e',
    flex: 1,
    marginLeft: 12,
    lineHeight: 20,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '85%',
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E3A8A',
    flex: 1,
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  modalSeverityBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginBottom: 16,
  },
  modalSeverityText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  modalDescription: {
    fontSize: 16,
    color: '#64748B',
    lineHeight: 24,
    marginBottom: 24,
  },
  modalSection: { marginBottom: 24 },
  modalSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2563EB',
    marginBottom: 12,
  },
  symptomsList: { gap: 8 },
  modalSymptomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  modalSymptomText: {
    fontSize: 15,
    color: '#374151',
    marginLeft: 12,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  recommendationText: {
    fontSize: 15,
    color: '#374151',
    flex: 1,
    marginLeft: 12,
    lineHeight: 22,
  },
  prevalentText: {
    fontSize: 15,
    color: '#64748B',
    lineHeight: 22,
  },
});
