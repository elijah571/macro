import { useEffect, useRef } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useVerifyEmailMutation } from '../services/api';
import { COLORS } from '../../constants/theme';
export default function VerifyEmailScreen(){const {token}=useLocalSearchParams<{token:string}>();const router=useRouter();const [verify]=useVerifyEmailMutation();const once=useRef(false);useEffect(()=>{if(!token||once.current)return;once.current=true;void verify({token}).unwrap().then(()=>Alert.alert('Email verified','You can now sign in to MacroMate.',[{text:'Continue',onPress:()=>router.replace('/auth')}])).catch(()=>Alert.alert('Verification failed','This link may have expired. Request another verification email.',[{text:'OK',onPress:()=>router.replace('/auth')} ]));},[token,verify,router]);return <View style={styles.page}><ActivityIndicator color={COLORS.primary}/><Text style={styles.text}>Verifying your email…</Text></View>;}
const styles=StyleSheet.create({page:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:COLORS.pageBackground,gap:14},text:{color:COLORS.textStrong}});
