export interface SupportedLanguage {
  id: string;
  label: string;
  nativeLabel: string;
  htmlLang: string;
}

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  { id: "English", label: "English", nativeLabel: "English", htmlLang: "en" },
  { id: "हिन्दी", label: "Hindi", nativeLabel: "हिन्दी", htmlLang: "hi" },
  { id: "ಕನ್ನಡ", label: "Kannada", nativeLabel: "ಕನ್ನಡ", htmlLang: "kn" },
  { id: "मराठी", label: "Marathi", nativeLabel: "मराठी", htmlLang: "mr" },
  { id: "తెలుగు", label: "Telugu", nativeLabel: "తెలుగు", htmlLang: "te" },
  { id: "Español", label: "Spanish", nativeLabel: "Español", htmlLang: "es" },
  { id: "简体中文", label: "Chinese", nativeLabel: "简体中文", htmlLang: "zh-CN" },
  { id: "Français", label: "French", nativeLabel: "Français", htmlLang: "fr" },
];

const SUPPORTED_IDS = new Set(SUPPORTED_LANGUAGES.map((l) => l.id));

export const LANGUAGE_CHANGE_EVENT = "tradifive_language_changed";

// Core TradiFive UI dictionary across English + top 7 languages
const DICT: Record<string, Record<string, string>> = {
  हिन्दी: {
    Overview: "ओवरव्यू",
    Dashboard: "डैशबोर्ड",
    Journal: "जर्नल",
    "Trade Journal": "ट्रेड जर्नल",
    Trades: "ट्रेड्स",
    "Risk Guard": "रिस्क गार्ड",
    "AI Coach": "AI कोच",
    Discover: "खोजें",
    Community: "कम्युनिटी",
    Leaderboard: "लीडरबोर्ड",
    Competitions: "प्रतियोगिताएँ",
    Rewards: "रिवॉर्ड्स",
    Referrals: "रेफरल",
    Settings: "सेटिंग्स",
    Profile: "प्रोफ़ाइल",
    "Edit profile": "प्रोफ़ाइल संपादित करें",
    "Account & Security": "खाता और सुरक्षा",
    Appearance: "दिखावट",
    "Global Color Theme": "ग्लोबल कलर थीम",
    "Reset Defaults": "डिफ़ॉल्ट रीसेट करें",
    Notifications: "सूचनाएँ",
    Subscription: "सब्सक्रिप्शन",
    "Help & Support": "सहायता और समर्थन",
    "Report a Problem": "समस्या रिपोर्ट करें",
    "Terms & Privacy": "नियम और गोपनीयता",
    "Sign out": "साइन आउट",
    "Set a password": "पासवर्ड सेट करें",
    Save: "सहेजें",
    Cancel: "रद्द करें",
    "Save changes": "बदलाव सहेजें",
    LANGUAGE: "भाषा",
    "TIME FORMAT": "समय प्रारूप",
    "DATE FORMAT": "तारीख प्रारूप",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "ट्रेडिंग टाइमज़ोन (स्ट्रीक्स और मिशन)",
    EMAIL: "ईमेल",
    "Automatic": "स्वचालित",
    "Upgrade to Pro": "प्रो में अपग्रेड करें",
    "Upgrade to Elite": "एलीट में अपग्रेड करें",
    "Current Plan": "वर्तमान प्लान",
    "Daily P&L": "दैनिक लाभ/हानि",
    "Win Rate": "जीत दर",
    "Discipline Score": "अनुशासन स्कोर",
  },
  ಕನ್ನಡ: {
    Overview: "ಅವಲೋಕನ",
    Dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    Journal: "ಜರ್ನಲ್",
    "Trade Journal": "ಟ್ರೇಡ್ ಜರ್ನಲ್",
    Trades: "ಟ್ರೇಡ್‌ಗಳು",
    "Risk Guard": "ರಿಸ್ಕ್ ಗಾರ್ಡ್",
    "AI Coach": "AI ಕೋಚ್",
    Discover: "ಅನ್ವೇಷಿಸಿ",
    Community: "ಸಮುದಾಯ",
    Leaderboard: "ಲೀಡರ್‌ಬೋರ್ಡ್",
    Competitions: "ಸ್ಪರ್ಧೆಗಳು",
    Rewards: "ಬಹುಮಾನಗಳು",
    Referrals: "ರೆಫರಲ್‌ಗಳು",
    Settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
    Profile: "ಪ್ರೊಫೈಲ್",
    "Edit profile": "ಪ್ರೊಫೈಲ್ ಸಂಪಾದಿಸಿ",
    "Account & Security": "ಖಾತೆ ಮತ್ತು ಭದ್ರತೆ",
    Appearance: "ನೋಟ",
    "Global Color Theme": "ಗ್ಲೋಬಲ್ ಬಣ್ಣದ ಥೀಮ್",
    "Reset Defaults": "ಡೀಫಾಲ್ಟ್‌ಗೆ ಮರುಹೊಂದಿಸಿ",
    Notifications: "ಅಧಿಸೂಚನೆಗಳು",
    Subscription: "ಚಂದಾದಾರಿಕೆ",
    "Help & Support": "ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ",
    "Report a Problem": "ಸಮಸ್ಯೆಯನ್ನು ವರದಿ ಮಾಡಿ",
    "Terms & Privacy": "ನಿಯಮಗಳು ಮತ್ತು ಗೌಪ್ಯತೆ",
    "Sign out": "ಸೈನ್ ಔಟ್",
    "Set a password": "ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಿಸಿ",
    Save: "ಉಳಿಸಿ",
    Cancel: "ರದ್ದುಮಾಡಿ",
    "Save changes": "ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ",
    LANGUAGE: "ಭಾಷೆ",
    "TIME FORMAT": "ಸಮಯದ ಸ್ವರೂಪ",
    "DATE FORMAT": "ದಿನಾಂಕದ ಸ್ವರೂಪ",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "ಟ್ರೇಡಿಂಗ್ ಸಮಯ ವಲಯ (ಸ್ಟ್ರೀಕ್ಸ್ ಮತ್ತು ಮಿಷನ್‌ಗಳು)",
    EMAIL: "ಇಮೇಲ್",
    "Automatic": "ಸ್ವಯಂಚಾಲಿತ",
    "Upgrade to Pro": "ಪ್ರೋಗೆ ಅಪ್‌ಗ್ರೇಡ್ ಮಾಡಿ",
    "Upgrade to Elite": "ಎಲೈಟ್‌ಗೆ ಅಪ್‌ಗ್ರೇಡ್ ಮಾಡಿ",
    "Current Plan": "ಪ್ರಸ್ತುತ ಯೋಜನೆ",
    "Daily P&L": "ದೈನಂದಿನ ಲಾಭ/ನಷ್ಟ",
    "Win Rate": "ಗೆಲುವಿನ ದರ",
    "Discipline Score": "ಶಿಸ್ತಿನ ಸ್ಕೋರ್",
  },
  मराठी: {
    Overview: "आढावा",
    Dashboard: "डॅशबोर्ड",
    Journal: "जर्नल",
    "Trade Journal": "ट्रेड जर्नल",
    Trades: "ट्रेड्स",
    "Risk Guard": "रिस्क गार्ड",
    "AI Coach": "AI कोच",
    Discover: "शोधा",
    Community: "समुदाय",
    Leaderboard: "लीडरबोर्ड",
    Competitions: "स्पर्धा",
    Rewards: "रिवॉर्ड्स",
    Referrals: "रेफरल्स",
    Settings: "सेटिंग्ज",
    Profile: "प्रोफाइल",
    "Edit profile": "प्रोफाइल संपादित करा",
    "Account & Security": "खाते आणि सुरक्षा",
    Appearance: "दिसावट",
    "Global Color Theme": "ग्लोबल रंग थीम",
    "Reset Defaults": "डीफॉल्ट रीसेट करा",
    Notifications: "सूचना",
    Subscription: "सदस्यता",
    "Help & Support": "मदत आणि समर्थन",
    "Report a Problem": "समस्या नोंदवा",
    "Terms & Privacy": "अटी आणि गोपनीयता",
    "Sign out": "साइन आउट",
    "Set a password": "पासवर्ड सेट करा",
    Save: "जतन करा",
    Cancel: "रद्द करा",
    "Save changes": "बदल जतन करा",
    LANGUAGE: "भाषा",
    "TIME FORMAT": "वेळेचे स्वरूप",
    "DATE FORMAT": "तारखेचे स्वरूप",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "ट्रेडिंग टाइमझोन (स्ट्रीक्स आणि मिशन्स)",
    EMAIL: "ईमेल",
    "Automatic": "स्वयंचलित",
    "Upgrade to Pro": "प्रो वर अपग्रेड करा",
    "Upgrade to Elite": "एलिट वर अपग्रेड करा",
    "Current Plan": "सध्याचा प्लॅन",
    "Daily P&L": "दैनिक नफा/तोटा",
    "Win Rate": "विजय दर",
    "Discipline Score": "शिस्त स्कोअर",
  },
  తెలుగు: {
    Overview: "అవలోకనం",
    Dashboard: "డ్యాష్‌బోర్డ్",
    Journal: "జర్నల్",
    "Trade Journal": "ట్రేడ్ జర్నల్",
    Trades: "ట్రేడ్లు",
    "Risk Guard": "రిస్క్ గార్డ్",
    "AI Coach": "AI కోచ్",
    Discover: "కనుగొనండి",
    Community: "కమ్యూనిటీ",
    Leaderboard: "లీడర్‌బోర్డ్",
    Competitions: "పోటీలు",
    Rewards: "రివార్డులు",
    Referrals: "రెఫరల్స్",
    Settings: "సెట్టింగ్‌లు",
    Profile: "ప్రొఫైల్",
    "Edit profile": "ప్రొఫైల్ సవరించండి",
    "Account & Security": "ఖాతా & భద్రత",
    Appearance: "రూపం",
    "Global Color Theme": "గ్లోబల్ కలర్ థీమ్",
    "Reset Defaults": "డిఫాల్ట్‌కు రీసెట్ చేయండి",
    Notifications: "నోటిఫికేషన్లు",
    Subscription: "సబ్‌స్క్రిప్షన్",
    "Help & Support": "సహాయం & మద్దతు",
    "Report a Problem": "సమస్యను నివేదించండి",
    "Terms & Privacy": "నిబంధనలు & గోప్యత",
    "Sign out": "సైన్ అవుట్",
    "Set a password": "పాస్‌వర్డ్ సెట్ చేయండి",
    Save: "సేవ్ చేయండి",
    Cancel: "రద్దు చేయండి",
    "Save changes": "మార్పులను సేవ్ చేయండి",
    LANGUAGE: "భాష",
    "TIME FORMAT": "సమయ ఫార్మాట్",
    "DATE FORMAT": "తేదీ ఫార్మాట్",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "ట్రేడింగ్ టైమ్‌జోన్ (స్ట్రీక్స్ & మిషన్లు)",
    EMAIL: "ఇమెయిల్",
    "Automatic": "ఆటోమేటిక్",
    "Upgrade to Pro": "ప్రోకు అప్‌గ్రేడ్ చేయండి",
    "Upgrade to Elite": "ఎలైట్‌కు అప్‌గ్రేడ్ చేయండి",
    "Current Plan": "ప్రస్తుత ప్లాన్",
    "Daily P&L": "రోజువారీ లాభం/నష్టం",
    "Win Rate": "విజయ శాతం",
    "Discipline Score": "క్రమశిక్షణ స్కోర్",
  },
  Español: {
    Overview: "Resumen",
    Dashboard: "Panel",
    Journal: "Diario",
    "Trade Journal": "Diario de Trading",
    Trades: "Operaciones",
    "Risk Guard": "Control de Riesgo",
    "AI Coach": "Entrenador IA",
    Discover: "Explorar",
    Community: "Comunidad",
    Leaderboard: "Clasificación",
    Competitions: "Competencias",
    Rewards: "Recompensas",
    Referrals: "Referidos",
    Settings: "Configuración",
    Profile: "Perfil",
    "Edit profile": "Editar perfil",
    "Account & Security": "Cuenta y Seguridad",
    Appearance: "Apariencia",
    "Global Color Theme": "Tema de Color Global",
    "Reset Defaults": "Restablecer valores",
    Notifications: "Notificaciones",
    Subscription: "Suscripción",
    "Help & Support": "Ayuda y Soporte",
    "Report a Problem": "Reportar un problema",
    "Terms & Privacy": "Términos y Privacidad",
    "Sign out": "Cerrar sesión",
    "Set a password": "Crear contraseña",
    Save: "Guardar",
    Cancel: "Cancelar",
    "Save changes": "Guardar cambios",
    LANGUAGE: "IDIOMA",
    "TIME FORMAT": "FORMATO DE HORA",
    "DATE FORMAT": "FORMATO DE FECHA",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "ZONA HORARIA DE TRADING (RACHAS Y MISIONES)",
    EMAIL: "CORREO",
    "Automatic": "Automático",
    "Upgrade to Pro": "Mejorar a Pro",
    "Upgrade to Elite": "Mejorar a Elite",
    "Current Plan": "Plan actual",
    "Daily P&L": "P&G Diario",
    "Win Rate": "Tasa de acierto",
    "Discipline Score": "Puntuación de Disciplina",
  },
  "简体中文": {
    Overview: "概览",
    Dashboard: "仪表盘",
    Journal: "交易日志",
    "Trade Journal": "交易日志",
    Trades: "交易记录",
    "Risk Guard": "风控卫士",
    "AI Coach": "AI 教练",
    Discover: "发现",
    Community: "社区",
    Leaderboard: "排行榜",
    Competitions: "交易竞赛",
    Rewards: "奖励",
    Referrals: "邀请返佣",
    Settings: "设置",
    Profile: "个人资料",
    "Edit profile": "编辑资料",
    "Account & Security": "账户与安全",
    Appearance: "外观",
    "Global Color Theme": "全局配色主题",
    "Reset Defaults": "恢复默认",
    Notifications: "通知",
    Subscription: "订阅管理",
    "Help & Support": "帮助与支持",
    "Report a Problem": "反馈问题",
    "Terms & Privacy": "条款与隐私",
    "Sign out": "退出登录",
    "Set a password": "设置密码",
    Save: "保存",
    Cancel: "取消",
    "Save changes": "保存更改",
    LANGUAGE: "语言",
    "TIME FORMAT": "时间格式",
    "DATE FORMAT": "日期格式",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "交易时区（连续记录与任务）",
    EMAIL: "邮箱",
    "Automatic": "自动",
    "Upgrade to Pro": "升级至 Pro",
    "Upgrade to Elite": "升级至 Elite",
    "Current Plan": "当前方案",
    "Daily P&L": "当日盈亏",
    "Win Rate": "胜率",
    "Discipline Score": "纪律评分",
  },
  Français: {
    Overview: "Aperçu",
    Dashboard: "Tableau de bord",
    Journal: "Journal",
    "Trade Journal": "Journal de Trading",
    Trades: "Transactions",
    "Risk Guard": "Garde-Risque",
    "AI Coach": "Coach IA",
    Discover: "Découvrir",
    Community: "Communauté",
    Leaderboard: "Classement",
    Competitions: "Compétitions",
    Rewards: "Récompenses",
    Referrals: "Parrainages",
    Settings: "Paramètres",
    Profile: "Profil",
    "Edit profile": "Modifier le profil",
    "Account & Security": "Compte et Sécurité",
    Appearance: "Apparence",
    "Global Color Theme": "Thème de couleur global",
    "Reset Defaults": "Réinitialiser",
    Notifications: "Notifications",
    Subscription: "Abonnement",
    "Help & Support": "Aide et Support",
    "Report a Problem": "Signaler un problème",
    "Terms & Privacy": "Conditions et Confidentialité",
    "Sign out": "Déconnexion",
    "Set a password": "Définir un mot de passe",
    Save: "Enregistrer",
    Cancel: "Annuler",
    "Save changes": "Enregistrer les modifications",
    LANGUAGE: "LANGUE",
    "TIME FORMAT": "FORMAT DE L'HEURE",
    "DATE FORMAT": "FORMAT DE LA DATE",
    "TRADING TIMEZONE (STREAKS & MISSIONS)": "FUSEAU HORAIRE DE TRADING (SÉRIES & MISSIONS)",
    EMAIL: "E-MAIL",
    "Automatic": "Automatique",
    "Upgrade to Pro": "Passer à Pro",
    "Upgrade to Elite": "Passer à Elite",
    "Current Plan": "Forfait actuel",
    "Daily P&L": "P&L du jour",
    "Win Rate": "Taux de réussite",
    "Discipline Score": "Score de Discipline",
  },
};

const originalTextByNode = new WeakMap<Text, string>();
let observer: MutationObserver | null = null;
let pendingFrame = 0;

export function getStoredLanguage(): string {
  if (typeof window === "undefined") return "English";
  try {
    const raw = localStorage.getItem("tradifive_language");
    if (raw && SUPPORTED_IDS.has(raw)) return raw;
    if (raw) localStorage.setItem("tradifive_language", "English");
  } catch {
    // ignore storage errors
  }
  return "English";
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === "SCRIPT" ||
    tag === "STYLE" ||
    tag === "NOSCRIPT" ||
    tag === "CODE" ||
    tag === "PRE" ||
    tag === "TEXTAREA" ||
    tag === "INPUT"
  ) {
    return true;
  }
  return Boolean(el.closest("[data-no-translate='true']"));
}

export function applyLanguageToDom(lang: string): void {
  if (typeof document === "undefined" || !document.body) return;

  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.id === lang) ?? SUPPORTED_LANGUAGES[0];
  document.documentElement.lang = langMeta.htmlLang;

  const map = lang === "English" ? null : DICT[lang] || null;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;

  while (node) {
    if (!shouldSkipElement(node.parentElement)) {
      const current = node.nodeValue || "";
      const original = originalTextByNode.get(node) ?? current;
      if (!originalTextByNode.has(node) && current.trim()) {
        originalTextByNode.set(node, current);
      }

      const trimmed = original.trim();
      if (trimmed) {
        if (!map) {
          if (current !== original) node.nodeValue = original;
        } else {
          const translated = map[trimmed];
          if (translated) {
            const lead = original.slice(0, original.indexOf(trimmed));
            const trail = original.slice(original.indexOf(trimmed) + trimmed.length);
            const nextVal = `${lead}${translated}${trail}`;
            if (current !== nextVal) node.nodeValue = nextVal;
          }
        }
      }
    }
    node = walker.nextNode() as Text | null;
  }
}

function scheduleTranslate() {
  if (pendingFrame) cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(() => {
    pendingFrame = 0;
    const lang = getStoredLanguage();
    if (lang !== "English") {
      applyLanguageToDom(lang);
    }
  });
}

export function setStoredLanguage(lang: string): string {
  const safeLang = SUPPORTED_IDS.has(lang) ? lang : "English";
  try {
    localStorage.setItem("tradifive_language", safeLang);
  } catch {
    // ignore storage errors
  }
  applyLanguageToDom(safeLang);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LANGUAGE_CHANGE_EVENT, { detail: safeLang }));
  }
  return safeLang;
}

export function initAppTranslator(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const applyInitial = () => {
    const lang = getStoredLanguage();
    applyLanguageToDom(lang);

    if (!observer && document.body) {
      observer = new MutationObserver(() => {
        if (getStoredLanguage() !== "English") {
          scheduleTranslate();
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyInitial, { once: true });
  } else {
    applyInitial();
  }
}
