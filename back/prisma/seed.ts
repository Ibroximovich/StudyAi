import {
  DifficultyLevel,
  PrismaClient,
  QuestionOption,
  SubjectCategory,
} from '@prisma/client';

const prisma = new PrismaClient();

interface SeedQuestionInput {
  id: string;
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: QuestionOption;
  explanation: string;
  difficulty: DifficultyLevel;
  dtmYear: number;
}

interface SeedTopicInput {
  slug: string;
  titleUz: string;
  summary: string;
  isProOnly: boolean;
  sortOrder: number;
  questions: SeedQuestionInput[];
}

interface SeedSubjectInput {
  slug: string;
  nameUz: string;
  description: string;
  icon: string;
  category: SubjectCategory;
  sortOrder: number;
  topics: SeedTopicInput[];
}

const SUBSCRIPTION_PLANS = [
  {
    code: 'PRO_1_MONTH',
    nameUz: 'PRO 1 Oylik',
    description: 'Barcha PRO mavzular, cheksiz kunlik sprint, xatolar banki va AI tushuntirishlar (30 kun)',
    priceUzs: 29000,
    durationDays: 30,
    sortOrder: 1,
  },
  {
    code: 'PRO_3_MONTHS',
    nameUz: 'PRO 3 Oylik',
    description: '3 oy davomida to‘liq PRO imkoniyatlar va 20% tejamkorlik (90 kun)',
    priceUzs: 69000,
    durationDays: 90,
    sortOrder: 2,
  },
  {
    code: 'PRO_SEASON',
    nameUz: 'PRO Mavsumiy',
    description: 'Imtihon mavsumi oxirigacha to‘liq tayyorgarlik paketi (180 kun)',
    priceUzs: 99000,
    durationDays: 180,
    sortOrder: 3,
  },
];

const SUBJECTS_DATA: SeedSubjectInput[] = [
  {
    slug: 'ona-tili',
    nameUz: 'Ona tili',
    description: 'DTM majburiy bloki: fonetika, leksikologiya, morfologiya va imlo qoidalari',
    icon: '📖',
    category: 'MANDATORY',
    sortOrder: 1,
    topics: [
      {
        slug: 'fonetika-va-imlo',
        titleUz: 'Fonetika va imlo qoidalari',
        summary: 'Unli va undosh tovushlar tasnifi, imlo va bo‘g‘in ko‘chirish qoidalari.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-ona-tili-1',
            text: 'Qaysi qatordagi so‘zlarning barchasi imlo qoidalariga ko‘ra to‘g‘ri yozilgan?',
            optionA: 'ma’rifat, mas’ul, taassurot',
            optionB: 'ma’rifat, ma’sul, taasurot',
            optionC: 'marifat, mas’ul, taassurot',
            optionD: 'ma’rifat, masul, taassurot',
            correctOption: 'A',
            explanation: '“Ma’rifat” va “mas’ul” so‘zlari tutuq belgisi bilan, “taassurot” esa ikki “s” bilan yoziladi.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
          {
            id: 'seed-ona-tili-2',
            text: 'Qaysi so‘zda jarangsiz undoshlar juftligi ketma-ket kelgan?',
            optionA: 'kitob',
            optionB: 'daftar',
            optionC: 'shashka',
            optionD: 'maktab',
            correctOption: 'C',
            explanation: '“Shashka” so‘zida “sh” va “k” jarangsiz undoshlari yonma-yon kelgan.',
            difficulty: 'MEDIUM',
            dtmYear: 2023,
          },
        ],
      },
      {
        slug: 'sintaksis-va-tinish-belgilari',
        titleUz: 'Sintaksis va tinish belgilari',
        summary: 'Gap bo‘laklari, qo‘shma gaplar va punktuatsiya qoidalari.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-ona-tili-3',
            text: 'Qaysi gapda tire (—) tinish belgisi ega va kesim orasida qo‘yilgan?',
            optionA: 'Ilm — aql chirog‘idir.',
            optionB: 'Men bugun kutubxonaga bordim.',
            optionC: 'Bahor keldi, gullar ochildi.',
            optionD: 'Kitob o‘qish — foydali odatdir, albatta.',
            correctOption: 'A',
            explanation: 'Ot kesim bog‘lamasiz kelganda ega (“Ilm”) va kesim (“aql chirog‘idir”) orasiga tire qo‘yiladi.',
            difficulty: 'MEDIUM',
            dtmYear: 2024,
          },
        ],
      },
    ],
  },
  {
    slug: 'ozbekiston-tarixi',
    nameUz: 'O‘zbekiston tarixi',
    description: 'DTM majburiy bloki: qadimgi davrdan hozirgi kungacha bo‘lgan tarixiy jarayonlar',
    icon: '🏛️',
    category: 'MANDATORY',
    sortOrder: 2,
    topics: [
      {
        slug: 'qadimgi-davlatlar',
        titleUz: 'Qadimgi davlatlar va tamaddun',
        summary: 'Baqtriya, So‘g‘diyona, Xorazm va Qang‘ davlatlari tarixi.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-tarix-1',
            text: 'Miloddan avvalgi VII–VI asrlarda hozirgi O‘zbekiston hududida mavjud bo‘lgan qadimgi davlatlardan biri qaysi?',
            optionA: 'Somoniylar davlati',
            optionB: 'Qadimgi Baqtriya',
            optionC: 'Temuriylar saltanati',
            optionD: 'Xorazmshohlar davlati',
            correctOption: 'B',
            explanation: 'Qadimgi Baqtriya va Xorazm miloddan avvalgi VII–VI asrlarda shakllangan eng qadimgi davlat uyushmalaridir.',
            difficulty: 'EASY',
            dtmYear: 2023,
          },
        ],
      },
      {
        slug: 'temuriylar-davri',
        titleUz: 'Amir Temur va Temuriylar davri',
        summary: 'Markazlashgan davlat barpo etilishi, ilm-fan va madaniyat rivoji.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-tarix-2',
            text: 'Amir Temur nechanchi yilda Movarounnahrning oliy hukmdori deb e’lon qilingan?',
            optionA: '1365-yil',
            optionB: '1370-yil',
            optionC: '1380-yil',
            optionD: '1395-yil',
            correctOption: 'B',
            explanation: '1370-yilda Balxda bo‘lib o‘tgan qurultoyda Amir Temur Movarounnahr amiri deb e’lon qilingan.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
        ],
      },
    ],
  },
  {
    slug: 'matematika',
    nameUz: 'Matematika',
    description: 'Algebra, geometriya, tenglamalar, funksiyalar va trigonometriya',
    icon: '📐',
    category: 'MAJOR',
    sortOrder: 3,
    topics: [
      {
        slug: 'sonlar-va-foizlar',
        titleUz: 'Natural sonlar, kasrlar va foizlar',
        summary: 'Bo‘linish alomatlari, EKUB, EKUK va foizga oid DTM masalalari.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-math-1',
            text: 'Mahsulot narxi avval 20% ga oshirildi, keyin esa yangi narx 20% ga pasaytirildi. Dastlabki narx qanday o‘zgardi?',
            optionA: 'O‘zgarmadi',
            optionB: '4% ga oshdi',
            optionC: '4% ga kamaydi',
            optionD: '2% ga kamaydi',
            correctOption: 'C',
            explanation: '100 · 1.2 = 120; 120 · 0.8 = 96. Demak, dastlabki narx 4% ga kamaygan.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
          {
            id: 'seed-math-2',
            text: 'Agar x + 1/x = 5 bo‘lsa, x² + 1/x² ning qiymatini toping.',
            optionA: '23',
            optionB: '25',
            optionC: '27',
            optionD: '21',
            correctOption: 'A',
            explanation: '(x + 1/x)² = x² + 2 + 1/x² = 25 => x² + 1/x² = 25 - 2 = 23.',
            difficulty: 'MEDIUM',
            dtmYear: 2024,
          },
        ],
      },
      {
        slug: 'trigonometriya-va-logarifm',
        titleUz: 'Trigonometriya va logarifmik tenglamalar',
        summary: 'Trigonometrik ayniyatlar, tenglamalar va logarifm xossalari.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-math-3',
            text: 'log₂(x - 1) = 3 tenglamaning ildizini toping.',
            optionA: '7',
            optionB: '8',
            optionC: '9',
            optionD: '10',
            correctOption: 'C',
            explanation: 'x - 1 = 2³ = 8 => x = 9.',
            difficulty: 'EASY',
            dtmYear: 2023,
          },
        ],
      },
    ],
  },
  {
    slug: 'ingliz-tili',
    nameUz: 'Ingliz tili',
    description: 'Grammar, Vocabulary, Reading comprehension va DTM test strategiyalari',
    icon: '🇬🇧',
    category: 'MAJOR',
    sortOrder: 4,
    topics: [
      {
        slug: 'tenses-and-articles',
        titleUz: 'Zamonlar (Tenses) va Artikl',
        summary: 'Present, Past, Future zamonlari va a/an/the artikllari.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-eng-1',
            text: 'Choose the correct answer: By the time we arrived at the station, the train ___ already ___.',
            optionA: 'has / left',
            optionB: 'had / left',
            optionC: 'was / leaving',
            optionD: 'will / leave',
            correctOption: 'B',
            explanation: '“By the time + Past Simple” o‘tgan zamondagi boshqa ish-harakatdan oldin tugallangan harakatni bildiradi, shuning uchun Past Perfect (had left) ishlatiladi.',
            difficulty: 'MEDIUM',
            dtmYear: 2024,
          },
        ],
      },
      {
        slug: 'conditionals-and-passive',
        titleUz: 'Conditionals & Passive Voice',
        summary: 'Shart ergash gaplar (0, 1, 2, 3-turlar) va majhul nisbat.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-eng-2',
            text: 'If I ___ harder last year, I would have passed the exam with a higher score.',
            optionA: 'studied',
            optionB: 'study',
            optionC: 'had studied',
            optionD: 'would study',
            correctOption: 'C',
            explanation: 'Third Conditional tuzilishi: If + Past Perfect (had studied), ... would have + V3.',
            difficulty: 'MEDIUM',
            dtmYear: 2024,
          },
        ],
      },
    ],
  },
  {
    slug: 'biologiya',
    nameUz: 'Biologiya',
    description: 'Sitologiya, genetika, botanika, zoologiya va odam anatomiyasi',
    icon: '🧬',
    category: 'MAJOR',
    sortOrder: 5,
    topics: [
      {
        slug: 'hujayra-biologiyasi',
        titleUz: 'Hujayra tuzilishi va organoidlar',
        summary: 'Prokariot va eukariot hujayralar, mitoxondriya, ribosoma va yadro.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-bio-1',
            text: 'Hujayrada ATF sintezlovchi asosiy organoid qaysi?',
            optionA: 'Ribosoma',
            optionB: 'Mitoxondriya',
            optionC: 'Lizosoma',
            optionD: 'Golji majmuasi',
            correctOption: 'B',
            explanation: 'Mitoxondriya hujayraning “energetik stansiyasi” bo‘lib, asosiy ATF molekulalari shu yerda sintezlanadi.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
        ],
      },
      {
        slug: 'genetika-asoslari',
        titleUz: 'Genetika va Mendel qonunlari',
        summary: 'Monoduragay va diduragay chatishtirish, irsiyat qonuniyatlari.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-bio-2',
            text: 'Monoduragay chatishtirishda ikkita geterozigota (Aa × Aa) chatishtirilganda F₂ avlodda genotiplar nisbati qanday bo‘ladi?',
            optionA: '3 : 1',
            optionB: '1 : 2 : 1',
            optionC: '9 : 3 : 3 : 1',
            optionD: '1 : 1',
            correctOption: 'B',
            explanation: 'Aa × Aa chatishtirishda AA : Aa : aa genotiplari 1 : 2 : 1 nisbatda ajraladi.',
            difficulty: 'MEDIUM',
            dtmYear: 2023,
          },
        ],
      },
    ],
  },
  {
    slug: 'kimyo',
    nameUz: 'Kimyo',
    description: 'Umumiy, anorganik va organik kimyo hamda molyar hisoblashlar',
    icon: '⚗️',
    category: 'MAJOR',
    sortOrder: 6,
    topics: [
      {
        slug: 'atom-tuzilishi',
        titleUz: 'Atom tuzilishi va davriy qonun',
        summary: 'Proton, neytron, elektron konfiguratsiya va Mendeleyev davriy jadvali.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-chem-1',
            text: '44 g uglerod(IV)-oksid (CO₂) normal sharoitda qancha hajm (litr) egallaydi?',
            optionA: '11.2 l',
            optionB: '22.4 l',
            optionC: '33.6 l',
            optionD: '44.8 l',
            correctOption: 'B',
            explanation: 'M(CO₂) = 44 g/mol. 44 g = 1 mol gaz, normal sharoitda 1 mol gaz 22.4 litr hajm egallaydi.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
        ],
      },
      {
        slug: 'organik-kimyo',
        titleUz: 'Uglevodorodlar (Alkanlar, Alkenlar)',
        summary: 'Izomeriya, gomologik qator va yonish reaksiyalari.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-chem-2',
            text: 'Alkanlarning umumiy formulasi qaysi javobda to‘g‘ri berilgan?',
            optionA: 'CₙH₂ₙ',
            optionB: 'CₙH₂ₙ₋₂',
            optionC: 'CₙH₂ₙ₊₂',
            optionD: 'CₙH₂ₙ₋₆',
            correctOption: 'C',
            explanation: 'To‘yingan uglevodorodlar (alkanlar) ning umumiy formulasi CₙH₂ₙ₊₂.',
            difficulty: 'EASY',
            dtmYear: 2023,
          },
        ],
      },
    ],
  },
  {
    slug: 'fizika',
    nameUz: 'Fizika',
    description: 'Mexanika, molekulyar fizika, elektr va optika bo‘limlari',
    icon: '⚡',
    category: 'MAJOR',
    sortOrder: 7,
    topics: [
      {
        slug: 'kinematika-va-dinamika',
        titleUz: 'Kinematika va Nyuton qonunlari',
        summary: 'Tekis tezlanuvchan harakat, kuch, impuls va energiya saqlanish qonuni.',
        isProOnly: false,
        sortOrder: 1,
        questions: [
          {
            id: 'seed-phys-1',
            text: 'Massasi 4 kg bo‘lgan jism 3 m/s² tezlanish bilan harakatlanmoqda. Jismga ta’sir etuvchi natijaviy kuchni toping.',
            optionA: '7 N',
            optionB: '12 N',
            optionC: '1.33 N',
            optionD: '36 N',
            correctOption: 'B',
            explanation: 'Nyutonning 2-qonuniga ko‘ra F = m · a = 4 · 3 = 12 N.',
            difficulty: 'EASY',
            dtmYear: 2024,
          },
        ],
      },
      {
        slug: 'elektr-toki',
        titleUz: 'O‘zgarmas elektr toki va Om qonuni',
        summary: 'Zanjirning bir qismi uchun Om qonuni, qarshilik va quvvat.',
        isProOnly: true,
        sortOrder: 2,
        questions: [
          {
            id: 'seed-phys-2',
            text: 'Qarshiligi 10 Om bo‘lgan o‘tkazgichdan 2 A tok o‘tmoqda. O‘tkazgich uchlaridagi kuchlanishni toping.',
            optionA: '5 V',
            optionB: '12 V',
            optionC: '20 V',
            optionD: '40 V',
            correctOption: 'C',
            explanation: 'Om qonuniga ko‘ra U = I · R = 2 · 10 = 20 V.',
            difficulty: 'EASY',
            dtmYear: 2023,
          },
        ],
      },
    ],
  },
];

async function main(): Promise<void> {
  console.log('🌱 StudyAI seed jarayoni boshlandi...');

  for (const plan of SUBSCRIPTION_PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      create: {
        code: plan.code,
        nameUz: plan.nameUz,
        description: plan.description,
        priceUzs: plan.priceUzs,
        durationDays: plan.durationDays,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
      update: {
        nameUz: plan.nameUz,
        description: plan.description,
        priceUzs: plan.priceUzs,
        durationDays: plan.durationDays,
        sortOrder: plan.sortOrder,
        isActive: true,
      },
    });
  }
  console.log(`✅ ${SUBSCRIPTION_PLANS.length} ta SubscriptionPlan kiritildi/yangilandi.`);

  let topicsCount = 0;
  let questionsCount = 0;

  for (const subjectData of SUBJECTS_DATA) {
    const subject = await prisma.subject.upsert({
      where: { slug: subjectData.slug },
      create: {
        slug: subjectData.slug,
        nameUz: subjectData.nameUz,
        description: subjectData.description,
        icon: subjectData.icon,
        category: subjectData.category,
        sortOrder: subjectData.sortOrder,
        isActive: true,
      },
      update: {
        nameUz: subjectData.nameUz,
        description: subjectData.description,
        icon: subjectData.icon,
        category: subjectData.category,
        sortOrder: subjectData.sortOrder,
        isActive: true,
      },
    });

    for (const topicData of subjectData.topics) {
      const topic = await prisma.topic.upsert({
        where: {
          subjectId_slug: {
            subjectId: subject.id,
            slug: topicData.slug,
          },
        },
        create: {
          subjectId: subject.id,
          slug: topicData.slug,
          titleUz: topicData.titleUz,
          summary: topicData.summary,
          isProOnly: topicData.isProOnly,
          sortOrder: topicData.sortOrder,
          isActive: true,
        },
        update: {
          titleUz: topicData.titleUz,
          summary: topicData.summary,
          isProOnly: topicData.isProOnly,
          sortOrder: topicData.sortOrder,
          isActive: true,
        },
      });
      topicsCount++;

      for (const q of topicData.questions) {
        await prisma.question.upsert({
          where: { id: q.id },
          create: {
            id: q.id,
            subjectId: subject.id,
            topicId: topic.id,
            text: q.text,
            optionA: q.optionA,
            optionB: q.optionB,
            optionC: q.optionC,
            optionD: q.optionD,
            correctOption: q.correctOption,
            explanation: q.explanation,
            difficulty: q.difficulty,
            dtmYear: q.dtmYear,
            isProOnly: topicData.isProOnly,
            isActive: true,
          },
          update: {
            subjectId: subject.id,
            topicId: topic.id,
            text: q.text,
            optionA: q.optionA,
            optionB: q.optionB,
            optionC: q.optionC,
            optionD: q.optionD,
            correctOption: q.correctOption,
            explanation: q.explanation,
            difficulty: q.difficulty,
            dtmYear: q.dtmYear,
            isProOnly: topicData.isProOnly,
            isActive: true,
          },
        });
        questionsCount++;
      }
    }
  }

  console.log(
    `✅ ${SUBJECTS_DATA.length} ta fan, ${topicsCount} ta mavzu va ${questionsCount} ta savol seed qilindi.`
  );
}

main()
  .catch((error) => {
    console.error('❌ Seed xatoligi:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
