import { Link } from 'react-router';
import { useI18n } from '../i18n/I18nContext.jsx';

// NFR-P2: bilingual privacy notice. PDPA 2010 s.7(3) expects notices in the
// national and English languages. Team to review before going live.
const NOTICE = {
  en: [
    ['Who we are', '4Sport is a student project by 5AM Group (SCSE2243, UTM Kuala Lumpur) for booking UTM KL sports facilities.'],
    ['What we collect', 'Your name, UTM email, role (student, staff or admin), optional matric number, your language choice, your bookings and your event registrations. We do not collect IC or passport numbers, phone numbers or location.'],
    ['Why', 'To let you book facilities, prevent double-booking, show the sports office who holds a slot or joins an event, and contact you about your bookings, events and closures.'],
    ['Where it is stored', 'In a Supabase database hosted in Singapore (Southeast Asia region). Singapore has its own Personal Data Protection Act 2012.'],
    ['Who can see it', 'You and the 4Sport administrators. Other users never see who booked a slot or registered for an event. To send you emails, we pass your name, email address and the message to an email delivery company.'],
    ['How long', 'While your account is active. Booking history older than one year is anonymised. Event registrations stay until you delete your account.'],
    ['Your rights', 'You can download a copy of your data and delete your account on the My account page (your name at the top of the app). For a correction, email the team. Data breaches are reported to UTM within 72 hours.'],
  ],
  ms: [
    ['Siapa kami', '4Sport ialah projek pelajar oleh Kumpulan 5AM (SCSE2243, UTM Kuala Lumpur) untuk menempah kemudahan sukan UTM KL.'],
    ['Data yang dikumpul', 'Nama, e-mel UTM, peranan (pelajar, staf atau pentadbir), no. matrik (pilihan), pilihan bahasa, tempahan dan pendaftaran acara anda. Kami tidak mengumpul no. KP atau pasport, no. telefon atau lokasi.'],
    ['Tujuan', 'Untuk membolehkan anda menempah kemudahan, mengelakkan tempahan bertindih, memaklumkan pejabat sukan siapa yang menempah slot atau menyertai acara, dan menghubungi anda tentang tempahan, acara dan penutupan.'],
    ['Lokasi penyimpanan', 'Dalam pangkalan data Supabase di Singapura (rantau Asia Tenggara). Singapura mempunyai Akta Perlindungan Data Peribadi 2012.'],
    ['Siapa boleh melihat', 'Anda dan pentadbir 4Sport. Pengguna lain tidak dapat melihat siapa yang menempah slot atau mendaftar untuk acara. Untuk menghantar e-mel kepada anda, kami memberikan nama, alamat e-mel anda dan mesej itu kepada syarikat penghantaran e-mel.'],
    ['Tempoh', 'Selagi akaun anda aktif. Sejarah tempahan lebih daripada setahun akan dinyahnamakan. Pendaftaran acara disimpan sehingga anda memadam akaun.'],
    ['Hak anda', 'Anda boleh memuat turun salinan data dan memadam akaun di halaman Akaun saya (nama anda di bahagian atas aplikasi). Untuk pembetulan, e-mel pasukan kami. Pelanggaran data dilaporkan kepada UTM dalam masa 72 jam.'],
  ],
};

export function PrivacyPage() {
  const { t, lang } = useI18n();
  return (
    <section className="panel prose">
      <Link to="/register" className="back-link">{t('privacy.back')}</Link>
      <h1>{t('privacy.title')}</h1>
      {NOTICE[lang].map(([h, p]) => (
        <div key={h}><h2>{h}</h2><p>{p}</p></div>
      ))}
    </section>
  );
}
