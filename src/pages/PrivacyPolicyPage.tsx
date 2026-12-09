import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export const PrivacyPolicyPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl mx-auto py-4 px-4 space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E4E8E5] bg-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-bold text-[#111916]">{t('nav.privacy')}</h1>
      </div>

      <div className="bg-white border border-[#E4E8E5] rounded-2xl p-6 space-y-6 text-sm text-[#36423D] leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B5D46]">
            സ്വകാര്യതാ നയവും കമ്മ്യൂണിറ്റി നിബന്ധനകളും (മലയാളം)
          </h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>ചാറ്റ് സ്വയം മായ്ക്കൽ (7 ദിവസം):</strong> അംഗങ്ങളുടെ സ്വകാര്യത സംരക്ഷിക്കുന്നതിനായി എല്ലാ സ്വകാര്യ ചാറ്റ് സന്ദേശങ്ങളും പൊതു ഗ്രൂപ്പ് ചാറ്റ് സന്ദേശങ്ങളും ഓരോ 7 ദിവസത്തിലും സ്വയം പൂർണ്ണമായി മായ്ക്കപ്പെടുന്നതാണ്.
            </li>
            <li>
              <strong>പോസ്റ്റുകളുടെ കാലാവധി (30 ദിവസം):</strong> 30 ദിവസത്തിൽ കൂടുതൽ പഴക്കമുള്ള പോസ്റ്റുകളും അവയുമായി ബന്ധപ്പെട്ട ചിത്രങ്ങളും ഡാറ്റാബേസിൽ നിന്നും സ്വയം നീക്കം ചെയ്യപ്പെടുന്നതാണ്.
            </li>
            <li>
              <strong>സുരക്ഷയും മോഡറേഷനും:</strong> ലൈംഗിക ചുവയുള്ള ഉള്ളടക്കങ്ങൾ, മയക്കുമരുന്ന്/നിയമവിരുദ്ധ ഇടപാടുകൾ, തട്ടിപ്പുകൾ എന്നിവ കർശനമായി നിരോധിച്ചിരിക്കുന്നു. അത്തരം വാക്കുകൾ കണ്ടെത്തിയാൽ പോസ്റ്റുകൾ നീക്കം ചെയ്യപ്പെടുകയും, ചാറ്റുകളിൽ ഫ്ലാഗ് ചെയ്യപ്പെടുന്ന സന്ദേശങ്ങൾ മാത്രം സുരക്ഷാ പരിശോധനയ്ക്കായി അഡ്മിൻ അവലോകനം ചെയ്യുകയും ചെയ്യും (സാധാരണ സ്വകാര്യ ചാറ്റുകൾ അഡ്മിന് കാണാൻ കഴിയില്ല).
            </li>
            <li>
              <strong>സ്ട്രൈക്ക് &amp; ബാൻ:</strong> നിയമലംഘനങ്ങൾ ആവർത്തിച്ചാലോ ഗുരുതരമായ ലംഘനങ്ങൾ നടത്തിയാലോ അക്കൗണ്ട് സ്വയം സസ്‌പെൻഡ് ചെയ്യപ്പെടും.
            </li>
          </ul>
        </section>

        <hr className="border-[#E4E8E5]" />

        <section className="space-y-2">
          <h2 className="text-base font-bold text-[#0B5D46]">
            Privacy Policy &amp; Community Terms (English)
          </h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong>Weekly Chat Auto-Deletion (7 Days):</strong> To protect member privacy, all private 1-to-1 chat messages and all "Bahrain Malayali" group chat messages are automatically deleted every 7 days.
            </li>
            <li>
              <strong>30-Day Post Retention:</strong> Community posts older than 30 days—along with their comments, likes, and hosted images—are automatically removed daily.
            </li>
            <li>
              <strong>Automated Safety &amp; Flagged Review:</strong> Sexual content, illegal deals, drugs, alcohol sales, and scams are strictly prohibited. Automated filters block or remove violations and create a safety alert for admins on flagged chat messages only. Admins cannot browse unflagged private chats.
            </li>
            <li>
              <strong>Strike &amp; Suspension Policy:</strong> Severe violations result in an immediate ban; repeated violations automatically suspend the account once the strike threshold is reached.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};
