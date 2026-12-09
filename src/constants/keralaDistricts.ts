export interface KeralaDistrict {
  id: string;
  ml: string;
  en: string;
}

export const KERALA_STATE = {
  id: 'kerala',
  ml: 'കേരളം',
  en: 'Kerala',
} as const;

export const DEFAULT_SITE_NAME = 'Bahrain Malayali';
export const DEFAULT_SITE_LOGO = '/assets/aistudio/Gemini_Generated_Image_ajigiuajigiuajig_ba535630.jpeg';

export const KERALA_DISTRICTS: KeralaDistrict[] = [
  { id: 'thiruvananthapuram', ml: 'തിരുവനന്തപുരം', en: 'Thiruvananthapuram' },
  { id: 'kollam', ml: 'കൊല്ലം', en: 'Kollam' },
  { id: 'pathanamthitta', ml: 'പത്തനംതിട്ട', en: 'Pathanamthitta' },
  { id: 'alappuzha', ml: 'ആലപ്പുഴ', en: 'Alappuzha' },
  { id: 'kottayam', ml: 'കോട്ടയം', en: 'Kottayam' },
  { id: 'idukki', ml: 'ഇടുക്കി', en: 'Idukki' },
  { id: 'ernakulam', ml: 'എറണാകുളം', en: 'Ernakulam' },
  { id: 'thrissur', ml: 'തൃശ്ശൂർ', en: 'Thrissur' },
  { id: 'palakkad', ml: 'പാലക്കാട്', en: 'Palakkad' },
  { id: 'malappuram', ml: 'മലപ്പുറം', en: 'Malappuram' },
  { id: 'kozhikode', ml: 'കോഴിക്കോട്', en: 'Kozhikode' },
  { id: 'wayanad', ml: 'വയനാട്', en: 'Wayanad' },
  { id: 'kannur', ml: 'കണ്ണൂർ', en: 'Kannur' },
  { id: 'kasaragod', ml: 'കാസർഗോഡ്', en: 'Kasaragod' },
];

export const DEFAULT_CATEGORIES = [
  { id: 'job', ml: 'ജോലി', en: 'Job', isJob: true, active: true, order: 1 },
  { id: 'help', ml: 'സഹായം', en: 'Help', isJob: false, active: true, order: 2 },
  { id: 'event', ml: 'പരിപാടികൾ', en: 'Event', isJob: false, active: true, order: 3 },
  { id: 'buysell', ml: 'വാങ്ങുക / വിൽക്കുക', en: 'Buy / Sell', isJob: false, active: true, order: 4 },
  { id: 'accommodation', ml: 'താമസം', en: 'Accommodation', isJob: false, active: true, order: 5 },
  { id: 'general', ml: 'പൊതുവായത്', en: 'General', isJob: false, active: true, order: 6 },
];

export const MIN_POST_LEVEL = 10;

export const DEFAULT_LEVEL_THRESHOLDS = [
  { level: 1, minXp: 0, ml: 'പുതിയ അംഗം', en: 'Newcomer' },
  { level: 2, minXp: 20, ml: 'സുഹൃത്ത്', en: 'Connector' },
  { level: 3, minXp: 50, ml: 'സജീവ അംഗം', en: 'Active Member' },
  { level: 4, minXp: 100, ml: 'സഹായി', en: 'Helper' },
  { level: 5, minXp: 175, ml: 'വഴികാട്ടി', en: 'Guide' },
  { level: 6, minXp: 275, ml: 'കമ്മ്യൂണിറ്റി തൂൺ', en: 'Community Pillar' },
  { level: 7, minXp: 400, ml: 'മുതിർന്ന അംഗം', en: 'Senior Member' },
  { level: 8, minXp: 550, ml: 'ഉപദേശകൻ', en: 'Mentor' },
  { level: 9, minXp: 725, ml: 'നേതാവ്', en: 'Leader' },
  { level: 10, minXp: 925, ml: 'വിശ്വസ്ത അംഗം', en: 'Trusted Member' },
  { level: 11, minXp: 1150, ml: 'പ്രചോദകൻ', en: 'Motivator' },
  { level: 12, minXp: 1400, ml: 'അംബാസഡർ', en: 'Ambassador' },
  { level: 13, minXp: 1700, ml: 'സംഘാടകൻ', en: 'Organizer' },
  { level: 14, minXp: 2050, ml: 'രക്ഷാധികാരി', en: 'Guardian' },
  { level: 15, minXp: 2450, ml: 'വിശിഷ്ട അംഗം', en: 'Distinguished' },
  { level: 16, minXp: 2900, ml: 'മുഖ്യ അംഗം', en: 'Veteran' },
  { level: 17, minXp: 3400, ml: 'മാതൃകാംഗം', en: 'Role Model' },
  { level: 18, minXp: 3950, ml: 'സീനിയർ ലീഡർ', en: 'Senior Leader' },
  { level: 19, minXp: 4550, ml: 'ചാമ്പ്യൻ', en: 'Champion' },
  { level: 20, minXp: 5200, ml: 'ലെജൻഡ്', en: 'Legend' },
];

export interface KeralaCity {
  id: string;
  ml: string;
  en: string;
}

export const KERALA_CITIES_BY_DISTRICT: Record<string, KeralaCity[]> = {
  thiruvananthapuram: [
    { id: 'thiruvananthapuram_city', ml: 'തിരുവനന്തപുരം നഗരം', en: 'Thiruvananthapuram City' },
    { id: 'kazhakootam', ml: 'കഴക്കൂട്ടം', en: 'Kazhakootam' },
    { id: 'neyyattinkara', ml: 'നെയ്യാറ്റിൻകര', en: 'Neyyattinkara' },
    { id: 'attingal', ml: 'ആറ്റിങ്ങൽ', en: 'Attingal' },
    { id: 'nedumangad', ml: 'നെടുമങ്ങാട്', en: 'Nedumangad' },
    { id: 'varkala', ml: 'വർക്കല', en: 'Varkala' },
  ],
  kollam: [
    { id: 'kollam_city', ml: 'കൊല്ലം നഗരം', en: 'Kollam City' },
    { id: 'karunagappally', ml: 'കരുനാഗപ്പള്ളി', en: 'Karunagappally' },
    { id: 'kottarakkara', ml: 'കൊട്ടാരക്കര', en: 'Kottarakkara' },
    { id: 'punalur', ml: 'പുനലൂർ', en: 'Punalur' },
    { id: 'paravur_kollam', ml: 'പരവൂർ', en: 'Paravur' },
    { id: 'chathannoor', ml: 'ചാത്തന്നൂർ', en: 'Chathannoor' },
  ],
  pathanamthitta: [
    { id: 'pathanamthitta_town', ml: 'പത്തനംതിട്ട', en: 'Pathanamthitta' },
    { id: 'thiruvalla', ml: 'തിരുവല്ല', en: 'Thiruvalla' },
    { id: 'adoor', ml: 'അടൂർ', en: 'Adoor' },
    { id: 'pandalam', ml: 'പന്തളം', en: 'Pandalam' },
    { id: 'ranni', ml: 'റാന്നി', en: 'Ranni' },
    { id: 'konni', ml: 'കോന്നി', en: 'Konni' },
  ],
  alappuzha: [
    { id: 'alappuzha_town', ml: 'ആലപ്പുഴ', en: 'Alappuzha' },
    { id: 'cherthala', ml: 'ചേർത്തല', en: 'Cherthala' },
    { id: 'kayamkulam', ml: 'കായംകുളം', en: 'Kayamkulam' },
    { id: 'chengannur', ml: 'ചെങ്ങന്നൂർ', en: 'Chengannur' },
    { id: 'mavelikkara', ml: 'മാവേലിക്കര', en: 'Mavelikkara' },
    { id: 'haripad', ml: 'ഹരിപ്പാട്', en: 'Haripad' },
  ],
  kottayam: [
    { id: 'kottayam_town', ml: 'കോട്ടയം', en: 'Kottayam' },
    { id: 'pala', ml: 'പാലാ', en: 'Pala' },
    { id: 'changanassery', ml: 'ചങ്ങനാശ്ശേരി', en: 'Changanassery' },
    { id: 'vaikom', ml: 'വൈക്കം', en: 'Vaikom' },
    { id: 'ettumanoor', ml: 'ഏറ്റുമാനൂർ', en: 'Ettumanoor' },
    { id: 'kanjirappally', ml: 'കാഞ്ഞിരപ്പള്ളി', en: 'Kanjirappally' },
  ],
  idukki: [
    { id: 'thodupuzha', ml: 'തൊടുപുഴ', en: 'Thodupuzha' },
    { id: 'kattappana', ml: 'കട്ടപ്പന', en: 'Kattappana' },
    { id: 'munnar', ml: 'മൂന്നാർ', en: 'Munnar' },
    { id: 'adimali', ml: 'അടിമാലി', en: 'Adimali' },
    { id: 'nedumkandam', ml: 'നെടുങ്കണ്ടം', en: 'Nedumkandam' },
    { id: 'kumily', ml: 'കുമളി', en: 'Kumily' },
  ],
  ernakulam: [
    { id: 'kochi', ml: 'കൊച്ചി', en: 'Kochi' },
    { id: 'ernakulam_city', ml: 'എറണാകുളം', en: 'Ernakulam' },
    { id: 'aluva', ml: 'ആലുവ', en: 'Aluva' },
    { id: 'kakkanad', ml: 'കാക്കനാട്', en: 'Kakkanad' },
    { id: 'angamaly', ml: 'അങ്കമാലി', en: 'Angamaly' },
    { id: 'perumbavoor', ml: 'പെരുമ്പാവൂർ', en: 'Perumbavoor' },
    { id: 'muvattupuzha', ml: 'മൂവാറ്റുപുഴ', en: 'Muvattupuzha' },
    { id: 'north_paravur', ml: 'നോർത്ത് പറവൂർ', en: 'North Paravur' },
  ],
  thrissur: [
    { id: 'thrissur_city', ml: 'തൃശ്ശൂർ നഗരം', en: 'Thrissur City' },
    { id: 'chalakudy', ml: 'ചാലക്കുടി', en: 'Chalakudy' },
    { id: 'irinjalakuda', ml: 'ഇരിങ്ങാലക്കുട', en: 'Irinjalakuda' },
    { id: 'guruvayur', ml: 'ഗുരുവായൂർ', en: 'Guruvayur' },
    { id: 'kodungallur', ml: 'കൊടുങ്ങല്ലൂർ', en: 'Kodungallur' },
    { id: 'kunnamkulam', ml: 'കുന്നംകുളം', en: 'Kunnamkulam' },
    { id: 'chavakkad', ml: 'ചാവക്കാട്', en: 'Chavakkad' },
  ],
  palakkad: [
    { id: 'palakkad_town', ml: 'പാലക്കാട്', en: 'Palakkad' },
    { id: 'ottapalam', ml: 'ഒറ്റപ്പാലം', en: 'Ottapalam' },
    { id: 'shoranur', ml: 'ഷൊർണൂർ', en: 'Shoranur' },
    { id: 'chittur', ml: 'ചിറ്റൂർ', en: 'Chittur' },
    { id: 'pattambi', ml: 'പട്ടാമ്പി', en: 'Pattambi' },
    { id: 'mannarkkad', ml: 'മണ്ണാർക്കാട്', en: 'Mannarkkad' },
  ],
  malappuram: [
    { id: 'malappuram_town', ml: 'മലപ്പുറം', en: 'Malappuram' },
    { id: 'manjeri', ml: 'മഞ്ചേരി', en: 'Manjeri' },
    { id: 'perinthalmanna', ml: 'പെരിന്തൽമണ്ണ', en: 'Perinthalmanna' },
    { id: 'tirur', ml: 'തിരൂർ', en: 'Tirur' },
    { id: 'kottakkal', ml: 'കോട്ടയ്ക്കൽ', en: 'Kottakkal' },
    { id: 'ponnani', ml: 'പൊന്നാനി', en: 'Ponnani' },
    { id: 'nilambur', ml: 'നിലമ്പൂർ', en: 'Nilambur' },
  ],
  kozhikode: [
    { id: 'kozhikode_city', ml: 'കോഴിക്കോട് നഗരം', en: 'Kozhikode City' },
    { id: 'vadakara', ml: 'വടകര', en: 'Vadakara' },
    { id: 'koyilandy', ml: 'കൊയിലാണ്ടി', en: 'Koyilandy' },
    { id: 'feroke', ml: 'ഫറോക്ക്', en: 'Feroke' },
    { id: 'thamarassery', ml: 'താമരശ്ശേരി', en: 'Thamarassery' },
    { id: 'ramanattukara', ml: 'രാമനാട്ടുകര', en: 'Ramanattukara' },
  ],
  wayanad: [
    { id: 'kalpetta', ml: 'കൽപ്പറ്റ', en: 'Kalpetta' },
    { id: 'sulthan_bathery', ml: 'സുൽത്താൻ ബത്തേരി', en: 'Sulthan Bathery' },
    { id: 'mananthavady', ml: 'മാനന്തവാടി', en: 'Mananthavady' },
    { id: 'meppadi', ml: 'മേപ്പാടി', en: 'Meppadi' },
    { id: 'vythiri', ml: 'വൈത്തിരി', en: 'Vythiri' },
  ],
  kannur: [
    { id: 'kannur_city', ml: 'കണ്ണൂർ നഗരം', en: 'Kannur City' },
    { id: 'thalassery', ml: 'തലശ്ശേരി', en: 'Thalassery' },
    { id: 'payyanur', ml: 'പയ്യന്നൂർ', en: 'Payyanur' },
    { id: 'taliparamba', ml: 'തളിപ്പറമ്പ്', en: 'Taliparamba' },
    { id: 'mattannur', ml: 'മട്ടന്നൂർ', en: 'Mattannur' },
    { id: 'iritty', ml: 'ഇരിട്ടി', en: 'Iritty' },
  ],
  kasaragod: [
    { id: 'kasaragod_town', ml: 'കാസർഗോഡ്', en: 'Kasaragod' },
    { id: 'kanhangad', ml: 'കാഞ്ഞങ്ങാട്', en: 'Kanhangad' },
    { id: 'nileshwar', ml: 'നീലേശ്വരം', en: 'Nileshwar' },
    { id: 'uppala', ml: 'ഉപ്പള', en: 'Uppala' },
    { id: 'cheruvathur', ml: 'ചെറുവത്തൂർ', en: 'Cheruvathur' },
  ],
};

export function getDistrictLabel(districtId: string, lang: 'ml' | 'en' = 'ml'): string {
  if (districtId.toLowerCase() === 'bahrain') {
    return lang === 'en' ? 'Bahrain' : 'ബഹ്‌റൈൻ';
  }
  const found = KERALA_DISTRICTS.find((d) => d.id === districtId || d.ml === districtId || d.en === districtId);
  if (!found) return districtId;
  return lang === 'en' ? found.en : found.ml;
}

export function getCitiesForDistrict(districtId: string): KeralaCity[] {
  return KERALA_CITIES_BY_DISTRICT[districtId] || [];
}

export function getCityLabel(cityValue: string | undefined, districtId: string, lang: 'ml' | 'en' = 'ml'): string {
  if (!cityValue) return '';
  const cities = getCitiesForDistrict(districtId);
  const found = cities.find((c) => c.id === cityValue || c.ml === cityValue || c.en === cityValue);
  if (found) return lang === 'en' ? found.en : found.ml;
  return cityValue;
}
