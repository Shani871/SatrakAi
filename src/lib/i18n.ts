import type { PreferredLang } from "../../shared/types.ts";

export interface UIStrings {
  heroTitle: string;
  heroSubtitle: string;
  langLabel: string;
  tabAudio: string;
  tabImage: string;
  tabText: string;
  recordStart: string;
  recordStop: string;
  recordHint: string;
  uploadAudioLabel: string;
  audioReadyLabel: string;
  uploadImageTitle: string;
  uploadImageHint: string;
  replaceImage: string;
  imageNotePlaceholder: string;
  textLabel: string;
  textPlaceholder: string;
  submitCheck: string;
  tryExamplePrefix: string;
  statusRecording: string;
  statusUploading: string;
  statusThinking: string;
  statusErrorTitle: string;
  tryAgain: string;
  whyTitle: string;
  doNowTitle: string;
  listenTe: string;
  listenHi: string;
  stopVoice: string;
  complaintTitle: string;
  complaintNote: string;
  copyDraft: string;
  copied: string;
  openPortal: string;
  callbackTitle: string;
  checkAnother: string;
  alertFamilyBtn: string;
  actVerifyBtn: string;
  demoClipsTitle: string;
  demoClipsHint: string;
  ttsLoading: string;
}

export const UI_COPY: Record<PreferredLang, UIStrings> = {
  en: {
    heroTitle: "Is this call or message a scam?",
    heroSubtitle:
      "Record up to 30 seconds of a suspicious call, upload a screenshot, or paste a link or UPI ID. Get a clear answer and safe next steps in seconds.",
    langLabel: "Answer language",
    tabAudio: "Record a Call",
    tabImage: "Upload Screenshot",
    tabText: "Paste Link or UPI",
    recordStart: "Start Recording",
    recordStop: "Stop & Check Now",
    recordHint: "Hold the phone on speaker near the microphone. Stops automatically at 30 seconds.",
    uploadAudioLabel: "Or choose a saved call recording",
    audioReadyLabel: "Recording ready to check",
    uploadImageTitle: "Tap to choose a screenshot",
    uploadImageHint: "SMS, WhatsApp chat, QR code, or payment request (PNG, JPG, WebP up to 10 MB)",
    replaceImage: "Choose another screenshot",
    imageNotePlaceholder: "Optional: add what the sender asked you to do",
    textLabel: "Paste the suspicious message, link, or UPI ID",
    textPlaceholder: "Example: bit.ly/kyc-update-now or 'This is Mumbai Police, do not disconnect...'",
    submitCheck: "Check if This Is a Scam",
    tryExamplePrefix: "Try a quick example:",
    statusRecording: "Recording call audio...",
    statusUploading: "Uploading securely...",
    statusThinking: "Checking for scam pressure patterns...",
    statusErrorTitle: "Could not complete this check",
    tryAgain: "Try Again",
    whyTitle: "Why we gave this verdict",
    doNowTitle: "Do this in the next 60 seconds",
    listenTe: "Listen in Telugu",
    listenHi: "Listen in Hindi",
    stopVoice: "Stop Audio",
    complaintTitle: "Draft complaint for cybercrime.gov.in",
    complaintNote: "Review and copy this text yourself. SatarkAI never submits complaints automatically.",
    copyDraft: "Copy Draft",
    copied: "Copied",
    openPortal: "Open cybercrime.gov.in",
    callbackTitle: "Verified official numbers to call back",
    checkAnother: "Check Another Call or Message",
    alertFamilyBtn: "Warn Family & Take Action",
    actVerifyBtn: "Official Numbers & Complaint Draft",
    demoClipsTitle: "Try a sample call recording",
    demoClipsHint: "Tap any clip to listen and test how SatarkAI flags pressure tactics.",
    ttsLoading: "Preparing voice...",
  },
  te: {
    heroTitle: "ఈ కాల్ లేదా మెసేజ్ మోసమా?",
    heroSubtitle:
      "అనుమానాస్పద కాల్‌ను 30 సెకన్లు రికార్డ్ చేయండి, స్క్రీన్‌షాట్ అప్‌లోడ్ చేయండి లేదా లింక్/UPI ID పేస్ట్ చేయండి. సులభమైన సమాధానం పొందండి.",
    langLabel: "సమాధానం భాష",
    tabAudio: "కాల్ రికార్డ్ చేయండి",
    tabImage: "స్క్రీన్‌షాట్ పెట్టండి",
    tabText: "లింక్ లేదా UPI పేస్ట్",
    recordStart: "రికార్డింగ్ ప్రారంభించండి",
    recordStop: "ఆపి ఇప్పుడే పరీక్షించండి",
    recordHint: "ఫోన్‌ను స్పీకర్‌లో పెట్టి మైక్రోఫోన్ దగ్గర ఉంచండి. 30 సెకన్లకు ఆటోమేటిక్‌గా ఆగుతుంది.",
    uploadAudioLabel: "లేదా సేవ్ చేసిన ఆడియో ఫైల్ ఎంచుకోండి",
    audioReadyLabel: "రికార్డింగ్ పరీక్షకు సిద్ధంగా ఉంది",
    uploadImageTitle: "స్క్రీన్‌షాట్ ఎంచుకోవడానికి నొక్కండి",
    uploadImageHint: "SMS, WhatsApp మెసేజ్, QR కోడ్ లేదా UPI రిక్వెస్ట్ (PNG, JPG, WebP గరిష్టంగా 10 MB)",
    replaceImage: "మరో స్క్రీన్‌షాట్ ఎంచుకోండి",
    imageNotePlaceholder: "ఐచ్ఛికం: పంపినవారు ఏమి చేయమన్నారో రాయండి",
    textLabel: "అనుమానాస్పద మెసేజ్, లింక్ లేదా UPI ID ఇక్కడ పేస్ట్ చేయండి",
    textPlaceholder: "ఉదాహరణ: bit.ly/kyc-update-now లేదా 'ఇది పోలీస్ స్టేషన్ కాల్...'",
    submitCheck: "ఇది మోసమా అని పరీక్షించండి",
    tryExamplePrefix: "ఉదాహరణను పరీక్షించండి:",
    statusRecording: "కాల్ రికార్డ్ అవుతోంది...",
    statusUploading: "సురక్షితంగా పంపుతున్నాము...",
    statusThinking: "మోసపూరిత లక్షణాలను పరిశీలిస్తున్నాము...",
    statusErrorTitle: "ఇప్పుడే పరీక్షించడం సాధ్యపడలేదు",
    tryAgain: "మళ్లీ ప్రయత్నించండి",
    whyTitle: "ఈ నిర్ణయానికి కారణాలు",
    doNowTitle: "వచ్చే 60 సెకన్లలో ఇవి చేయండి",
    listenTe: "తెలుగులో వినండి",
    listenHi: "హిందీలో వినండి",
    stopVoice: "ఆడియో ఆపండి",
    complaintTitle: "cybercrime.gov.in ఫిర్యాదు డ్రాఫ్ట్",
    complaintNote: "దీనిని మీరే చూసి కాపీ చేయండి. SatarkAI ఫిర్యాదును ఆటోమేటిక్‌గా పంపదు.",
    copyDraft: "డ్రాఫ్ట్ కాపీ చేయండి",
    copied: "కాపీ అయింది",
    openPortal: "cybercrime.gov.in తెరవండి",
    callbackTitle: "అధికారిక సహాయ నంబర్లు",
    checkAnother: "మరో కాల్ లేదా మెసేజ్ పరీక్షించండి",
    alertFamilyBtn: "కుటుంబానికి హెచ్చరిక పంపండి",
    actVerifyBtn: "అధికారిక నంబర్లు & ఫిర్యాదు డ్రాఫ్ట్",
    demoClipsTitle: "నమూనా కాల్ రికార్డింగ్‌ను పరీక్షించండి",
    demoClipsHint: "విని పరీక్షించడానికి ఏదైనా క్లిప్‌పై నొక్కండి.",
    ttsLoading: "వాయిస్ సిద్ధమవుతోంది...",
  },
  hi: {
    heroTitle: "क्या यह कॉल या मैसेज धोखाधड़ी है?",
    heroSubtitle:
      "संदिग्ध कॉल को 30 सेकंड तक रिकॉर्ड करें, स्क्रीनशॉट अपलोड करें, या लिंक/UPI ID पेस्ट करें। कुछ सेकंड में साफ जवाब और सुरक्षित कदम पाएं।",
    langLabel: "जवाब की भाषा",
    tabAudio: "कॉल रिकॉर्ड करें",
    tabImage: "स्क्रीनशॉट अपलोड",
    tabText: "लिंक या UPI पेस्ट करें",
    recordStart: "रिकॉर्डिंग शुरू करें",
    recordStop: "रोकें और अभी जांचें",
    recordHint: "फोन को स्पीकर पर रखकर माइक्रोफोन के पास रखें। 30 सेकंड में अपने आप रुक जाएगा।",
    uploadAudioLabel: "या सेव की गई कॉल रिकॉर्डिंग चुनें",
    audioReadyLabel: "रिकॉर्डिंग जांच के लिए तैयार है",
    uploadImageTitle: "स्क्रीनशॉट चुनने के लिए टैप करें",
    uploadImageHint: "SMS, WhatsApp चैट, QR कोड या पेमेंट रिक्वेस्ट (PNG, JPG, WebP अधिकतम 10 MB)",
    replaceImage: "दूसरा स्क्रीनशॉट चुनें",
    imageNotePlaceholder: "वैकल्पिक: भेजने वाले ने क्या करने को कहा लिखें",
    textLabel: "संदिग्ध मैसेज, लिंक या UPI ID यहाँ पेस्ट करें",
    textPlaceholder: "उदाहरण: bit.ly/kyc-update-now या 'मैं पुलिस से बोल रहा हूँ...'",
    submitCheck: "जांचें कि यह धोखाधड़ी है या नहीं",
    tryExamplePrefix: "उदाहरण आज़माएं:",
    statusRecording: "कॉल रिकॉर्ड हो रही है...",
    statusUploading: "सुरक्षित रूप से भेजा जा रहा है...",
    statusThinking: "दबाव और धोखाधड़ी के संकेतों की जांच हो रही है...",
    statusErrorTitle: "अभी यह जांच पूरी नहीं हो सकी",
    tryAgain: "फिर से कोशिश करें",
    whyTitle: "हमने यह निर्णय क्यों दिया",
    doNowTitle: "अगले 60 सेकंड में ये करें",
    listenTe: "तेलुगु में सुनें",
    listenHi: "हिंदी में सुनें",
    stopVoice: "आवाज़ रोकें",
    complaintTitle: "cybercrime.gov.in शिकायत ड्राफ्ट",
    complaintNote: "इसे खुद जांचें और कॉपी करें। SatarkAI शिकायत अपने आप जमा नहीं करता।",
    copyDraft: "ड्राफ्ट कॉपी करें",
    copied: "कॉपी हो गया",
    openPortal: "cybercrime.gov.in खोलें",
    callbackTitle: "सत्यापित आधिकारिक हेल्पलाइन नंबर",
    checkAnother: "दूसरी कॉल या मैसेज जांचें",
    alertFamilyBtn: "परिवार को अलर्ट करें और कदम उठाएं",
    actVerifyBtn: "आधिकारिक नंबर और शिकायत ड्राफ्ट",
    demoClipsTitle: "सैंपल कॉल रिकॉर्डिंग आज़माएं",
    demoClipsHint: "सुनने और जांचने के लिए किसी भी क्लिप पर टैप करें।",
    ttsLoading: "आवाज़ तैयार हो रही है...",
  },
};
