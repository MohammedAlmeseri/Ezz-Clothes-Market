// -----------------------------
// Legal pages: DRAFT text to be reviewed by a lawyer and completed with
// the business's registered details (the [BRACKETED] fields) before the
// store takes real payments. Turkish law (KVKK, Law 6502 and the
// Distance Contracts Regulation) governs; the Turkish text prevails.
// -----------------------------
import type { Locale } from "@/lib/i18n/config";

export const LEGAL_SLUGS = ["privacy", "distance-sales", "returns", "terms", "cookies"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

type Section = { heading: string; body: string[] };
type Doc = Record<Locale, Section[]>;

const SELLER = {
  en: "[BUSINESS NAME], [ADDRESS], tax no. [TAX NUMBER], MERSİS [MERSİS NO], email [EMAIL], phone +90 538 071 80 76",
  tr: "[UNVAN], [ADRES], vergi no [VERGİ NO], MERSİS [MERSİS NO], e-posta [E-POSTA], telefon +90 538 071 80 76",
  ar: "[الاسم التجاري]، [العنوان]، الرقم الضريبي [الرقم الضريبي]، رقم MERSİS [الرقم]، البريد [البريد]، الهاتف ‎+90 538 071 80 76",
};

export const LEGAL: Record<LegalSlug, Doc> = {
  privacy: {
    en: [
      {
        heading: "Data controller",
        body: [
          `IZZ is operated by ${SELLER.en}. This notice is given under Law No. 6698 on the Protection of Personal Data (KVKK).`,
        ],
      },
      {
        heading: "What we collect",
        body: [
          "Account: name, email, phone, preferred language.",
          "Orders: delivery address, items, amounts and payment status. Card details are handled only by the payment provider; we never see or store them.",
          'Signed-in browsing: which products you open, used only to show the "Chosen for you" row.',
        ],
      },
      {
        heading: "Why and on what basis",
        body: [
          "To create and run your account and to perform the sales contract (KVKK art. 5/2-c).",
          "To meet legal duties such as invoicing and record keeping (art. 5/2-ç).",
          "To recommend products based on your own activity, in our legitimate interest (art. 5/2-f).",
        ],
      },
      {
        heading: "Who receives it",
        body: [
          "Service providers that run the store for us: Supabase (database), Vercel (hosting), Resend (email), OpenAI (product search and recommendations, receiving product text and your chat messages, not your name or address), the payment provider and the cargo company. Some are located abroad; transfers follow KVKK art. 9.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "Under KVKK art. 11 you can ask what we hold, ask for correction or deletion, and object. Delete your account at any time from your Account page; past orders are kept as tax law requires. Write to [EMAIL] for any other request.",
        ],
      },
    ],
    tr: [
      {
        heading: "Veri sorumlusu",
        body: [
          `IZZ, ${SELLER.tr} tarafından işletilmektedir. Bu metin 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında sunulur.`,
        ],
      },
      {
        heading: "Topladığımız veriler",
        body: [
          "Hesap: ad, e-posta, telefon, tercih edilen dil.",
          "Siparişler: teslimat adresi, ürünler, tutarlar ve ödeme durumu. Kart bilgileri yalnızca ödeme sağlayıcısı tarafından işlenir; tarafımızca görülmez ve saklanmaz.",
          'Giriş yapılmış gezinme: açtığınız ürünler, yalnızca "Sizin için seçildi" bölümünü göstermek için.',
        ],
      },
      {
        heading: "Amaç ve hukuki sebep",
        body: [
          "Hesabınızı oluşturmak ve yönetmek, satış sözleşmesini ifa etmek (KVKK m. 5/2-c).",
          "Fatura ve kayıt saklama gibi yasal yükümlülükler (m. 5/2-ç).",
          "Kendi etkinliğinize göre ürün önermek, meşru menfaat (m. 5/2-f).",
        ],
      },
      {
        heading: "Aktarılan taraflar",
        body: [
          "Mağazayı bizim adımıza çalıştıran hizmet sağlayıcılar: Supabase (veritabanı), Vercel (barındırma), Resend (e-posta), OpenAI (ürün arama ve öneri; ürün metinleri ve sohbet mesajlarınız, ad veya adresiniz değil), ödeme sağlayıcısı ve kargo şirketi. Bazıları yurt dışındadır; aktarımlar KVKK m. 9'a uygun yapılır.",
        ],
      },
      {
        heading: "Haklarınız",
        body: [
          "KVKK m. 11 uyarınca hangi verilerinizin işlendiğini öğrenme, düzeltme, silme ve itiraz haklarına sahipsiniz. Hesabınızı Hesabım sayfasından istediğiniz zaman silebilirsiniz; geçmiş siparişler vergi mevzuatı gereği saklanır. Diğer talepler için [E-POSTA] adresine yazın.",
        ],
      },
    ],
    ar: [
      {
        heading: "المسؤول عن البيانات",
        body: [
          `يدير متجر عز ${SELLER.ar}. يُقدَّم هذا الإشعار وفق القانون رقم 6698 لحماية البيانات الشخصية (KVKK).`,
        ],
      },
      {
        heading: "ما نجمعه",
        body: [
          "الحساب: الاسم والبريد والهاتف واللغة المفضلة.",
          "الطلبات: عنوان التوصيل والقطع والمبالغ وحالة الدفع. بيانات البطاقة يعالجها مزوّد الدفع وحده، ولا نراها ولا نحفظها.",
          "التصفح بعد تسجيل الدخول: القطع التي تفتحها، لعرض قسم «مختار لك» فقط.",
        ],
      },
      {
        heading: "الغرض والأساس القانوني",
        body: [
          "إنشاء حسابك وإدارته وتنفيذ عقد البيع (المادة 5/2-ج).",
          "الالتزامات القانونية مثل الفوترة وحفظ السجلات (المادة 5/2-ç).",
          "اقتراح قطع بحسب نشاطك، بناءً على المصلحة المشروعة (المادة 5/2-f).",
        ],
      },
      {
        heading: "من يتلقى البيانات",
        body: [
          "مزوّدو خدمات يشغّلون المتجر نيابة عنا: Supabase (قاعدة البيانات)، Vercel (الاستضافة)، Resend (البريد)، OpenAI (البحث والاقتراحات، ويتلقى نصوص المنتجات ورسائل المحادثة لا اسمك ولا عنوانك)، ومزوّد الدفع وشركة الشحن. بعضهم خارج تركيا، ويتم النقل وفق المادة 9.",
        ],
      },
      {
        heading: "حقوقك",
        body: [
          "وفق المادة 11 يحق لك معرفة البيانات المحفوظة وطلب تصحيحها أو حذفها والاعتراض. يمكنك حذف حسابك في أي وقت من صفحة «حسابي»، وتبقى الطلبات السابقة كما يشترط قانون الضرائب. لأي طلب آخر راسلنا على [البريد].",
        ],
      },
    ],
  },
  "distance-sales": {
    en: [
      {
        heading: "Parties",
        body: [
          `Seller: ${SELLER.en}. Buyer: the account holder placing the order, with the contact and delivery details given at checkout.`,
        ],
      },
      {
        heading: "Subject",
        body: [
          "The sale of the products listed in the order, at the prices shown at checkout including VAT, under Law No. 6502 on Consumer Protection and the Distance Contracts Regulation.",
        ],
      },
      {
        heading: "Payment and delivery",
        body: [
          "Payment is by card at checkout; cash on delivery is not offered. Products are delivered to the address given, within 30 days at most. Delivery cost, if any, is shown before payment.",
        ],
      },
      {
        heading: "Right of withdrawal",
        body: [
          "You may withdraw within 14 days of delivery without giving a reason, by writing to [EMAIL]. Return the products within 10 days of notice, unused and with their tags; we refund within 14 days of receiving your notice, to the card used.",
        ],
      },
      {
        heading: "Disputes",
        body: [
          "Consumer arbitration committees and consumer courts at the buyer's or seller's place of residence are competent, within the limits set each year by the Ministry of Trade.",
        ],
      },
    ],
    tr: [
      {
        heading: "Taraflar",
        body: [
          `Satıcı: ${SELLER.tr}. Alıcı: siparişi veren hesap sahibi; iletişim ve teslimat bilgileri ödeme adımında verilen bilgilerdir.`,
        ],
      },
      {
        heading: "Konu",
        body: [
          "Siparişte yer alan ürünlerin, ödeme adımında KDV dahil gösterilen fiyatlarla, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği kapsamında satışı.",
        ],
      },
      {
        heading: "Ödeme ve teslimat",
        body: [
          "Ödeme, ödeme adımında kartla yapılır; kapıda ödeme yoktur. Ürünler belirtilen adrese en geç 30 gün içinde teslim edilir. Varsa teslimat ücreti ödemeden önce gösterilir.",
        ],
      },
      {
        heading: "Cayma hakkı",
        body: [
          "Teslimattan itibaren 14 gün içinde gerekçe göstermeden [E-POSTA] adresine yazarak cayabilirsiniz. Ürünleri bildirimden itibaren 10 gün içinde kullanılmamış ve etiketli olarak iade edin; bildiriminizden itibaren 14 gün içinde ödemenizi kullandığınız karta iade ederiz.",
        ],
      },
      {
        heading: "Uyuşmazlıklar",
        body: [
          "Ticaret Bakanlığınca her yıl belirlenen parasal sınırlar içinde tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir.",
        ],
      },
    ],
    ar: [
      {
        heading: "الطرفان",
        body: [
          `البائع: ${SELLER.ar}. المشتري: صاحب الحساب الذي يقدّم الطلب، ببيانات التواصل والتوصيل المُدخلة عند الدفع.`,
        ],
      },
      {
        heading: "موضوع العقد",
        body: [
          "بيع القطع الواردة في الطلب بالأسعار المعروضة عند الدفع شاملة ضريبة القيمة المضافة، وفق قانون حماية المستهلك رقم 6502 ولائحة العقود عن بُعد.",
        ],
      },
      {
        heading: "الدفع والتوصيل",
        body: [
          "الدفع بالبطاقة عند إتمام الطلب، ولا يوجد دفع عند الاستلام. تُسلَّم القطع إلى العنوان المحدد خلال 30 يومًا كحد أقصى. تُعرض تكلفة التوصيل، إن وُجدت، قبل الدفع.",
        ],
      },
      {
        heading: "حق الانسحاب",
        body: [
          "يمكنك الانسحاب خلال 14 يومًا من الاستلام دون ذكر سبب، بمراسلة [البريد]. أعد القطع خلال 10 أيام من الإشعار غير مستعملة وبملصقاتها، ونرد المبلغ خلال 14 يومًا من إشعارك إلى البطاقة المستخدمة.",
        ],
      },
      {
        heading: "النزاعات",
        body: [
          "تختص لجان التحكيم الاستهلاكي ومحاكم المستهلك ضمن الحدود المالية التي تحددها وزارة التجارة سنويًا.",
        ],
      },
    ],
  },
  returns: {
    en: [
      {
        heading: "14 days to return",
        body: ["Return any piece within 14 days of delivery, unworn, unwashed and with its tags."],
      },
      {
        heading: "How",
        body: [
          "Message us on WhatsApp or write to [EMAIL] with your order number. We'll send the return cargo details.",
        ],
      },
      {
        heading: "Refunds",
        body: [
          "Once the piece arrives and is checked, we refund to the card you paid with, within 14 days of your request. Your bank may take a few more days to show it.",
        ],
      },
      {
        heading: "Exchanges",
        body: [
          "Need another size? Return the piece and place a new order, or ask us on WhatsApp to check stock first.",
        ],
      },
    ],
    tr: [
      {
        heading: "14 gün içinde iade",
        body: [
          "Her parçayı teslimattan itibaren 14 gün içinde, giyilmemiş, yıkanmamış ve etiketli olarak iade edebilirsiniz.",
        ],
      },
      {
        heading: "Nasıl",
        body: [
          "Sipariş numaranızla WhatsApp'tan yazın veya [E-POSTA] adresine e-posta gönderin. İade kargo bilgilerini iletiriz.",
        ],
      },
      {
        heading: "Geri ödeme",
        body: [
          "Parça bize ulaşıp kontrol edildikten sonra, talebinizden itibaren 14 gün içinde ödemeyi yaptığınız karta iade ederiz. Bankanızın yansıtması birkaç gün sürebilir.",
        ],
      },
      {
        heading: "Değişim",
        body: [
          "Başka beden mi gerekiyor? Parçayı iade edip yeni sipariş verin ya da önce stok için WhatsApp'tan sorun.",
        ],
      },
    ],
    ar: [
      {
        heading: "الإرجاع خلال 14 يومًا",
        body: ["يمكنك إرجاع أي قطعة خلال 14 يومًا من الاستلام، غير ملبوسة وغير مغسولة وبملصقاتها."],
      },
      {
        heading: "الطريقة",
        body: ["راسلنا على واتساب أو على [البريد] مع رقم الطلب، وسنرسل لك تفاصيل شحن الإرجاع."],
      },
      {
        heading: "استرداد المبلغ",
        body: [
          "بعد وصول القطعة وفحصها نرد المبلغ إلى البطاقة التي دفعت بها خلال 14 يومًا من طلبك. قد يستغرق ظهوره في البنك أيامًا إضافية.",
        ],
      },
      {
        heading: "الاستبدال",
        body: ["تحتاج مقاسًا آخر؟ أرجع القطعة واطلب من جديد، أو اسألنا على واتساب عن التوفر أولًا."],
      },
    ],
  },
  terms: {
    en: [
      {
        heading: "The store",
        body: [`This website is operated by ${SELLER.en}. Using it means accepting these terms.`],
      },
      {
        heading: "Accounts",
        body: [
          "You need an account to save favourites and to order. Keep your password private; you are responsible for activity on your account.",
        ],
      },
      {
        heading: "Prices and stock",
        body: [
          "Prices are in Turkish lira and include VAT. Stock and prices may change until an order is paid; the amount shown at checkout is what you pay.",
        ],
      },
      {
        heading: "The assistant",
        body: [
          "The IZZ assistant suggests pieces from our catalog. It can make mistakes; the product page is always the reference for price, colour and size.",
        ],
      },
    ],
    tr: [
      {
        heading: "Mağaza",
        body: [
          `Bu web sitesi ${SELLER.tr} tarafından işletilir. Siteyi kullanmak bu koşulları kabul etmek anlamına gelir.`,
        ],
      },
      {
        heading: "Hesaplar",
        body: [
          "Favori kaydetmek ve sipariş vermek için hesap gerekir. Şifrenizi gizli tutun; hesabınızdaki işlemlerden siz sorumlusunuz.",
        ],
      },
      {
        heading: "Fiyat ve stok",
        body: [
          "Fiyatlar Türk lirasıdır ve KDV dahildir. Stok ve fiyatlar sipariş ödenene kadar değişebilir; ödeme adımında gösterilen tutar ödediğiniz tutardır.",
        ],
      },
      {
        heading: "Asistan",
        body: [
          "IZZ asistanı katalogdan parça önerir. Hata yapabilir; fiyat, renk ve beden için her zaman ürün sayfası esastır.",
        ],
      },
    ],
    ar: [
      { heading: "المتجر", body: [`يدير هذا الموقع ${SELLER.ar}. استخدامك له يعني قبول هذه الشروط.`] },
      {
        heading: "الحسابات",
        body: ["تحتاج حسابًا لحفظ المفضلة والطلب. حافظ على سرية كلمة المرور؛ فأنت مسؤول عن النشاط في حسابك."],
      },
      {
        heading: "الأسعار والمخزون",
        body: [
          "الأسعار بالليرة التركية وتشمل ضريبة القيمة المضافة. قد تتغير الأسعار والكميات حتى يُدفع الطلب، والمبلغ المعروض عند الدفع هو ما تدفعه.",
        ],
      },
      {
        heading: "المساعد",
        body: ["يقترح مساعد عز قطعًا من مجموعتنا وقد يخطئ؛ صفحة القطعة هي المرجع دائمًا للسعر واللون والمقاس."],
      },
    ],
  },
  cookies: {
    en: [
      {
        heading: "Cookies we use",
        body: [
          "Only cookies the store needs to work: your sign-in session, your language and your light or dark theme. No advertising or tracking cookies.",
        ],
      },
      {
        heading: "Your choice",
        body: [
          "Because these cookies are strictly necessary, they don't need consent. You can clear them in your browser at any time; you'll be signed out.",
        ],
      },
    ],
    tr: [
      {
        heading: "Kullandığımız çerezler",
        body: [
          "Yalnızca mağazanın çalışması için gerekli çerezler: oturumunuz, dil tercihiniz ve açık/koyu tema seçiminiz. Reklam veya takip çerezi yoktur.",
        ],
      },
      {
        heading: "Tercihiniz",
        body: [
          "Bu çerezler zorunlu olduğundan onay gerektirmez. Tarayıcınızdan istediğiniz zaman silebilirsiniz; oturumunuz kapanır.",
        ],
      },
    ],
    ar: [
      {
        heading: "ملفات الارتباط المستخدمة",
        body: [
          "فقط ما يحتاجه المتجر ليعمل: جلسة تسجيل الدخول، ولغتك، والوضع الفاتح أو الداكن. لا ملفات إعلانية ولا تتبّع.",
        ],
      },
      {
        heading: "اختيارك",
        body: ["لأن هذه الملفات ضرورية فلا تحتاج موافقة. يمكنك حذفها من متصفحك في أي وقت، وسيُسجَّل خروجك."],
      },
    ],
  },
};
