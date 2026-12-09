import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ArrowLeft, Camera, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db } from '../firebase';
import {
  KERALA_DISTRICTS,
  getCitiesForDistrict,
} from '../constants/keralaDistricts';
import { useAuth } from '../context/AuthContext';
import { ScrollableSelect } from '../components/ScrollableSelect';
import { compressImageUnder90KB } from '../utils/imageCompression';
import { isCloudinaryConfigured, uploadImageToCloudinary } from '../utils/cloudinary';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import type { LanguageCode } from '../types';

export const EditProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { firebaseUser, profile, refreshProfile, switchLanguage } = useAuth();

  const initialDistrict =
    profile?.district && profile.district !== 'private' ? profile.district : 'ernakulam';
  const initialCity = profile?.city || '';
  const knownCityMatch = getCitiesForDistrict(initialDistrict).some((c) => c.id === initialCity);

  const [name, setName] = useState(profile?.name || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>(profile?.gender || '');
  const [district, setDistrict] = useState(initialDistrict);
  const [cityChoice, setCityChoice] = useState(
    initialCity ? (knownCityMatch ? initialCity : '__other__') : ''
  );
  const [customCity, setCustomCity] = useState(
    initialCity && !knownCityMatch ? initialCity : ''
  );
  const [phone, setPhone] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(profile?.language || 'ml');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [avatarPublicId, setAvatarPublicId] = useState(profile?.avatarPublicId || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [compressedLabel, setCompressedLabel] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const lang = i18n.language === 'en' ? 'en' : 'ml';

  useEffect(() => {
    if (!firebaseUser) return;
    getDoc(doc(db, 'userPrivate', firebaseUser.uid))
      .then((snap) => {
        if (snap.exists()) {
          const priv = snap.data();
          setPhone(String(priv.phone || ''));
          if (priv.district) {
            const d = String(priv.district);
            setDistrict(d);
            const c = String(priv.city || '');
            if (c) {
              const known = getCitiesForDistrict(d).some((item) => item.id === c);
              setCityChoice(known ? c : '__other__');
              setCustomCity(known ? '' : c);
            }
          }
        }
      })
      .catch(() => {});
  }, [firebaseUser]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      const compressed = await compressImageUnder90KB(file, { maxDimension: 512 });
      setCompressedLabel(`${compressed.sizeKB} KB`);
      if (isCloudinaryConfigured()) {
        const uploaded = await uploadImageToCloudinary(
          compressed.file,
          'bahrain_malayali/avatars'
        );
        setAvatarUrl(uploaded.secure_url);
        setAvatarPublicId(uploaded.public_id);
      } else {
        setErrorMsg(t('createPost.cloudinaryMissing'));
      }
    } catch {
      setErrorMsg(t('common.errorGeneric'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;

    const resolvedCity = (
      cityChoice === '__other__' ? customCity.trim() : cityChoice
    ).slice(0, 80);

    if (!gender || !district || !resolvedCity) {
      setErrorMsg(t('auth.completeProfileRequiredError'));
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', firebaseUser.uid), {
        name: name.trim(),
        bio: bio.trim(),
        gender,
        district: 'private',
        city: '',
        profileCompleted: true,
        avatarUrl,
        avatarPublicId,
        language,
        updatedAt: serverTimestamp(),
      });

      batch.set(
        doc(db, 'userPrivate', firebaseUser.uid),
        {
          uid: firebaseUser.uid,
          email: (firebaseUser.email || `${firebaseUser.uid}@user.local`).toLowerCase().slice(0, 160),
          phone: phone.trim(),
          district,
          city: resolvedCity,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();
      await switchLanguage(language);
      await refreshProfile();
      navigate('/profile');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E8E5] bg-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-bold text-[#111916]">{t('profile.editProfile')}</h1>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E4E8E5] rounded-2xl p-5 md:p-6 space-y-5"
      >
        {errorMsg && <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] p-3 rounded-xl">{errorMsg}</p>}

        {/* Avatar */}
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border border-[#E4E8E5]"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#0B5D46]/10 text-[#0B5D46] flex items-center justify-center text-xl font-bold">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D4DCD7] text-xs font-medium cursor-pointer hover:bg-[#F7F8F6] min-h-[40px]">
              {uploadingAvatar ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4 text-[#0B5D46]" />
              )}
              <span>{t('createPost.images')}</span>
              <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            </label>
            {compressedLabel && (
              <p className="mt-1 text-[11px] font-mono-tabular text-[#0B5D46]">
                {compressedLabel} (≤ 90 KB)
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#111916] mb-1.5">{t('auth.name')}</label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-[#D4DCD7] px-4 py-2.5 text-sm min-h-[44px]"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#111916] mb-1.5">{t('profile.bio')}</label>
          <textarea
            rows={3}
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={t('profile.bioPlaceholder')}
            className="w-full rounded-xl border border-[#D4DCD7] px-4 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#111916] mb-1.5">
              {t('profile.gender')} <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              required
              value={gender}
              onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other' | '')}
              className="w-full rounded-xl border border-[#D4DCD7] bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
            >
              <option value="">{t('profile.selectGender')}</option>
              <option value="male">{t('profile.male')}</option>
              <option value="female">{t('profile.female')}</option>
              <option value="other">{t('profile.otherGender')}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111916] mb-1.5">
              {t('profile.language')}
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-xl border border-[#D4DCD7] bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
            >
              <option value="ml">മലയാളം (Malayalam)</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#111916] mb-1.5">
              {t('auth.district')} <span className="text-[#B91C1C]">*</span>
            </label>
            <ScrollableSelect
              ariaLabel={t('auth.district')}
              placeholder={t('auth.selectDistrict')}
              value={district}
              onChange={(nextDistrict) => {
                setDistrict(nextDistrict);
                setCityChoice('');
                setCustomCity('');
              }}
              options={KERALA_DISTRICTS.map((d) => ({
                value: d.id,
                label: lang === 'en' ? d.en : d.ml,
              }))}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111916] mb-1.5">
              {t('profile.city')} <span className="text-[#B91C1C]">*</span>
            </label>
            <ScrollableSelect
              ariaLabel={t('profile.city')}
              placeholder={t('profile.selectCity')}
              value={cityChoice}
              onChange={(nextCity) => setCityChoice(nextCity)}
              options={[
                ...getCitiesForDistrict(district).map((c) => ({
                  value: c.id,
                  label: lang === 'en' ? c.en : c.ml,
                })),
                { value: '__other__', label: t('profile.otherCity') },
              ]}
            />
          </div>
        </div>

        {cityChoice === '__other__' && (
          <div>
            <input
              type="text"
              required
              maxLength={80}
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              placeholder={t('profile.enterCityPlaceholder')}
              className="w-full rounded-xl border border-[#D4DCD7] px-4 py-2.5 text-sm min-h-[44px]"
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#111916] mb-1.5">
            {t('profile.phone')} ({t('common.optional')})
          </label>
          <input
            type="tel"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-xl border border-[#D4DCD7] px-4 py-2.5 text-sm min-h-[44px]"
          />
        </div>

        <button
          type="submit"
          disabled={saving || uploadingAvatar}
          className="w-full py-3 rounded-xl bg-[#0B5D46] text-white text-sm font-semibold hover:bg-[#094B38] disabled:opacity-50 min-h-[48px]"
        >
          {saving ? t('common.loading') : t('common.save')}
        </button>
      </form>
    </div>
  );
};
