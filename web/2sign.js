/**
 * 2Sign — webcam sign recognition + speech-to-sign avatar.
 */
(function () {
    'use strict';

    document.addEventListener('click', function (event) {
        var btn = event.target.closest('[data-page]');
        if (!btn || btn === document.body) return;
        event.preventDefault();
        var page = btn.getAttribute('data-page');
        var learnGroup = btn.getAttribute('data-learn-group');
        if (page === 'learn' && btn.classList.contains('home-cta-btn')) {
            openLearnFromHome();
            return;
        }
        if (page === 'learn' && learnGroup) {
            showPage('learn');
            window.setTimeout(function () { openLearnGroup(learnGroup); }, 40);
            return;
        }
        if (page === 'learn') closeLearnGroup();
        if (page === 'practice' && btn.classList.contains('sb-nav-link')) state.practicePick = null;
        showPage(page);
    });

    function prefersReducedMotion() {
        var choice = document.documentElement.getAttribute('data-motion');
        if (choice === 'reduce') return true;
        if (choice === 'full') return false;
        return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function openLearnFromHome() {
        if (openLearnFromHome.busy) return;
        if (prefersReducedMotion() || document.body.getAttribute('data-page') !== 'home') {
            closeLearnGroup();
            showPage('learn');
            return;
        }
        var home = document.getElementById('pageHome');
        openLearnFromHome.busy = true;
        if (home) home.classList.add('is-exiting');
        window.setTimeout(function () {
            closeLearnGroup();
            showPage('learn');
            var learn = document.getElementById('pageLearn');
            if (learn) {
                learn.classList.remove('is-entering');
                void learn.offsetWidth;
                learn.classList.add('is-entering');
                window.setTimeout(function () { learn.classList.remove('is-entering'); }, 420);
            }
            if (home) home.classList.remove('is-exiting');
            openLearnFromHome.busy = false;
        }, 220);
    }

    var CLOUD_LABELS = {
        hello: 'Hello',
        goodbye: 'Goodbye',
        thank_you: 'Thank you',
        yes: 'Yes',
        no: 'No',
        help: 'Help',
        sorry: 'Sorry',
        please: 'Please',
        water: 'Water',
        food: 'Food',
        hospital: 'Hospital',
        school: 'School',
        home: 'Home',
        emergency: 'Emergency',
        good: 'Good',
        bad: 'Bad',
        want: 'Want',
        need: 'Need',
        stop: 'Stop',
        morning: 'Morning',
        family: 'Family',
        father: 'Father',
        mother: 'Mother',
        i: 'I',
        you: 'You',
        phone: 'Phone',
        car: 'Car',
        book: 'Book',
        fire: 'Fire',
        flood: 'Flood'
    };
    var CLASS_TO_GLOSS = {
        hello: 'HELLO', goodbye: 'GOODBYE', thank_you: 'THANK_YOU', yes: 'YES', no: 'NO',
        help: 'HELP', sorry: 'SORRY', please: 'PLEASE', water: 'WATER', food: 'FOOD',
        emergency: 'EMERGENCY', good: 'GOOD', bad: 'BAD', want: 'WANT', need: 'NEED',
        stop: 'STOP', ok: 'OK', where: 'WHERE', what: 'WHAT', love: 'LOVE', name: 'NAME',
        repeat: 'REPEAT', understand: 'UNDERSTAND', time: 'TIME', bathroom: 'BATHROOM',
        library: 'LIBRARY', hospital: 'HOSPITAL', school: 'SCHOOL', home: 'HOME',
        morning: 'MORNING', family: 'FAMILY', father: 'FATHER', mother: 'MOTHER',
        i: 'I_BIM', you: 'YOU_BIM', they: 'THEY', phone: 'PHONE', car: 'CAR', book: 'BOOK',
        fire: 'FIRE', flood: 'FLOOD', injection: 'INJECTION', malaysia: 'MALAYSIA',
        look: 'LOOK', people: 'PEOPLE', miss: 'MISS', plane: 'PLANE', meeting: 'MEETING',
        museum: 'MUSEUM', education: 'EDUCATION', science: 'SCIENCE', king: 'KING',
        year: 'YEAR', plant: 'PLANT', pull: 'PULL', push: 'PUSH', eye: 'EYE', ear: 'EAR',
        onion: 'ONION', athlete: 'ATHLETE', badminton: 'BADMINTON', court: 'COURT',
        government: 'GOVERNMENT', hall: 'HALL', percent: 'PERCENT', dia: 'DIA', kami: 'KAMI',
        kita: 'KITA', quran: 'QURAN', weightlifting: 'WEIGHTLIFTING', gymnastics: 'GYMNASTICS',
        archery: 'ARCHERY', shipwreck: 'SHIPWRECK', passed_away: 'PASSED_AWAY',
        hari_raya: 'HARI_RAYA', selamat_hari_raya: 'SELAMAT_HARI_RAYA', merdeka: 'MERDEKA',
        olympics: 'OLYMPICS', tongue: 'TONGUE', haji: 'HAJI', umrah: 'UMRAH',
        johor: 'JOHOR', kedah: 'KEDAH', kelantan: 'KELANTAN', melaka: 'MELAKA',
        negeri_sembilan: 'NEGERI_SEMBILAN', pahang: 'PAHANG', perak: 'PERAK', perlis: 'PERLIS',
        penang: 'PENANG', sabah: 'SABAH', sarawak: 'SARAWAK', selangor: 'SELANGOR',
        terengganu: 'TERENGGANU', klang: 'KLANG', kuala_lumpur: 'KUALA_LUMPUR',
        labuan: 'LABUAN', shah_alam: 'SHAH_ALAM', medina: 'MEDINA', brunei: 'BRUNEI',
        datuk: 'DATUK', agong: 'AGONG', sepak_takraw: 'SEPAK_TAKRAW', sir: 'SIR', madam: 'MADAM',
        form: 'FORM', number: 'NUMBER', renew: 'RENEW', wait: 'WAIT'
    };

    var MALAY_CLASS_ALIASES = {
        lihat: 'look', air: 'water', terima_kasih: 'thank_you', aku: 'i', awak: 'you',
        ayah: 'father', ibu: 'mother', rumah: 'home', sekolah: 'school', keluarga: 'family',
        pagi: 'morning', kereta: 'car', buku: 'book', api: 'fire', banjir: 'flood',
        telefon: 'phone', bawang: 'onion', mata: 'eye', telinga: 'ear', lidah: 'tongue',
        atlet: 'athlete', angkat_berat: 'weightlifting', kapal_terbang: 'plane',
        karam: 'shipwreck', kerajaan: 'government', dewan: 'hall', mahkamah: 'court',
        muzium: 'museum', mesyuarat: 'meeting', pendidikan: 'education', sains: 'science',
        raja: 'king', rakyat: 'people', rindu: 'miss', tanam: 'plant', tarik: 'pull',
        tolak: 'push', tahun: 'year', peratus: 'percent', suntik_perubatan: 'injection',
        olimpik: 'olympics', gimnastik: 'gymnastics', memanah: 'archery',
        meninggal_dunia: 'passed_away', mereka: 'they', al_quran: 'quran', madinah: 'medina',
        pulau_pinang: 'penang', saya: 'i', hai: 'hello', encik: 'sir', puan: 'madam',
        tolong: 'help', borang: 'form', nama: 'name', nombor: 'number', tunggu: 'wait',
        mana: 'where'
    };

    function glossIdFromPrediction(prediction) {
        var key = String(prediction || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
        if (!key) return '';
        if (MALAY_CLASS_ALIASES[key]) key = MALAY_CLASS_ALIASES[key];
        if (CLASS_TO_GLOSS[key]) return CLASS_TO_GLOSS[key];
        if (key === 'i_bim') return 'I_BIM';
        if (key === 'you_bim') return 'YOU_BIM';
        return key.toUpperCase();
    }
    var BIM_OUTPUT = {"agong":{"en":"Yang di-Pertuan Agong","ms":"Yang di-Pertuan Agong","zh":"最高元首","ta":"ஆகோங்"},"archery":{"en":"Archery","ms":"Memanah","zh":"射箭","ta":"வில்வித்தை"},"athlete":{"en":"Athlete","ms":"Atlet","zh":"运动员","ta":"விளையாட்டு வீரர்"},"bad":{"en":"Bad","ms":"Buruk","zh":"不好","ta":"கெட்டது"},"badminton":{"en":"Badminton","ms":"Badminton","zh":"羽毛球","ta":"பேட்மின்டன்"},"bathroom":{"en":"Bathroom","ms":"Tandas","zh":"洗手间","ta":"கழிவறை"},"book":{"en":"Book","ms":"Buku","zh":"书","ta":"புத்தகம்"},"brunei":{"en":"Brunei","ms":"Brunei","zh":"文莱","ta":"புருனே"},"car":{"en":"Car","ms":"Kereta","zh":"汽车","ta":"கார்"},"court":{"en":"Court","ms":"Mahkamah","zh":"法庭","ta":"நீதிமன்றம்"},"datuk":{"en":"Datuk","ms":"Datuk","zh":"拿督","ta":"டாத்தோ"},"dia":{"en":"He / She","ms":"Dia","zh":"他/她","ta":"அவர்"},"ear":{"en":"Ear","ms":"Telinga","zh":"耳朵","ta":"காது"},"education":{"en":"Education","ms":"Pendidikan","zh":"教育","ta":"கல்வி"},"emergency":{"en":"Emergency","ms":"Kecemasan","zh":"紧急","ta":"அவசரம்"},"eye":{"en":"Eye","ms":"Mata","zh":"眼睛","ta":"கண்"},"family":{"en":"Family","ms":"Keluarga","zh":"家庭","ta":"குடும்பம்"},"father":{"en":"Father","ms":"Ayah","zh":"父亲","ta":"தந்தை"},"fire":{"en":"Fire","ms":"Api","zh":"火","ta":"நெருப்பு"},"flood":{"en":"Flood","ms":"Banjir","zh":"水灾","ta":"வெள்ளம்"},"food":{"en":"Food","ms":"Makanan","zh":"食物","ta":"உணவு"},"form":{"en":"Form","ms":"Borang","zh":"表格","ta":"படிவம்"},"good":{"en":"Good","ms":"Baik","zh":"好","ta":"நல்லது"},"goodbye":{"en":"Goodbye","ms":"Selamat tinggal","zh":"再见","ta":"பிரியாவிடை"},"government":{"en":"Government","ms":"Kerajaan","zh":"政府","ta":"அரசு"},"gymnastics":{"en":"Gymnastics","ms":"Gimnastik","zh":"体操","ta":"ஜிம்னாஸ்டிக்ஸ்"},"haji":{"en":"Haji","ms":"Haji","zh":"朝觐","ta":"ஹஜ்"},"hall":{"en":"Hall","ms":"Dewan","zh":"大厅","ta":"மண்டபம்"},"hari_raya":{"en":"Hari Raya","ms":"Hari Raya","zh":"开斋节","ta":"ஹரி ராயா"},"hello":{"en":"Hello","ms":"Helo","zh":"你好","ta":"வணக்கம்"},"help":{"en":"Help","ms":"Tolong","zh":"帮忙","ta":"உதவி"},"home":{"en":"Home","ms":"Rumah","zh":"家","ta":"வீடு"},"hospital":{"en":"Hospital","ms":"Hospital","zh":"医院","ta":"மருத்துவமனை"},"i":{"en":"I","ms":"Saya","zh":"我","ta":"நான்"},"injection":{"en":"Injection","ms":"Suntik","zh":"注射","ta":"ஊசி"},"johor":{"en":"Johor","ms":"Johor","zh":"柔佛","ta":"ஜொகூர்"},"kami":{"en":"We (excluding you)","ms":"Kami","zh":"我们","ta":"நாங்கள்"},"kedah":{"en":"Kedah","ms":"Kedah","zh":"吉打","ta":"கேடா"},"kelantan":{"en":"Kelantan","ms":"Kelantan","zh":"吉兰丹","ta":"கிளந்தான்"},"king":{"en":"King","ms":"Raja","zh":"国王","ta":"அரசர்"},"kita":{"en":"We (including you)","ms":"Kita","zh":"咱们","ta":"நாம்"},"klang":{"en":"Klang","ms":"Klang","zh":"巴生","ta":"கிளாங்"},"kuala_lumpur":{"en":"Kuala Lumpur","ms":"Kuala Lumpur","zh":"吉隆坡","ta":"கோலாலம்பூர்"},"labuan":{"en":"Labuan","ms":"Labuan","zh":"纳闽","ta":"லாபுவான்"},"library":{"en":"Library","ms":"Perpustakaan","zh":"图书馆","ta":"நூலகம்"},"look":{"en":"Look","ms":"Lihat","zh":"看","ta":"பார்"},"love":{"en":"Love","ms":"Cinta","zh":"爱","ta":"அன்பு"},"madam":{"en":"Madam","ms":"Puan","zh":"女士","ta":"அம்மணி"},"malaysia":{"en":"Malaysia","ms":"Malaysia","zh":"马来西亚","ta":"மலேசியா"},"medina":{"en":"Medina","ms":"Madinah","zh":"麦地那","ta":"மதீனா"},"meeting":{"en":"Meeting","ms":"Mesyuarat","zh":"会议","ta":"கூட்டம்"},"melaka":{"en":"Melaka","ms":"Melaka","zh":"马六甲","ta":"மலாக்கா"},"merdeka":{"en":"Merdeka","ms":"Merdeka","zh":"独立","ta":"சுதந்திரம்"},"miss":{"en":"Miss (long for)","ms":"Rindu","zh":"想念","ta":"ஏக்கம்"},"morning":{"en":"Morning","ms":"Pagi","zh":"早上","ta":"காலை"},"mother":{"en":"Mother","ms":"Ibu","zh":"母亲","ta":"தாய்"},"museum":{"en":"Museum","ms":"Muzium","zh":"博物馆","ta":"அருங்காட்சியகம்"},"name":{"en":"Name","ms":"Nama","zh":"名字","ta":"பெயர்"},"need":{"en":"Need","ms":"Perlu","zh":"需要","ta":"தேவை"},"negeri_sembilan":{"en":"Negeri Sembilan","ms":"Negeri Sembilan","zh":"森美兰","ta":"நெகிரி செம்பிலான்"},"no":{"en":"No","ms":"Tidak","zh":"不","ta":"இல்லை"},"number":{"en":"Number","ms":"Nombor","zh":"号码","ta":"எண்"},"ok":{"en":"OK","ms":"OK","zh":"好的","ta":"சரி"},"olympics":{"en":"Olympics","ms":"Olimpik","zh":"奥运会","ta":"ஒலிம்பிக்ஸ்"},"onion":{"en":"Onion","ms":"Bawang","zh":"洋葱","ta":"வெங்காயம்"},"pahang":{"en":"Pahang","ms":"Pahang","zh":"彭亨","ta":"பகாங்"},"passed_away":{"en":"Passed away","ms":"Meninggal dunia","zh":"去世","ta":"இறந்துவிட்டார்"},"penang":{"en":"Penang","ms":"Pulau Pinang","zh":"槟城","ta":"பினாங்கு"},"people":{"en":"People","ms":"Rakyat","zh":"人民","ta":"மக்கள்"},"perak":{"en":"Perak","ms":"Perak","zh":"霹雳","ta":"பேராக்"},"percent":{"en":"Percent","ms":"Peratus","zh":"百分之","ta":"சதவீதம்"},"perlis":{"en":"Perlis","ms":"Perlis","zh":"玻璃市","ta":"பெர்லிஸ்"},"phone":{"en":"Phone","ms":"Telefon","zh":"电话","ta":"தொலைபேசி"},"plane":{"en":"Plane","ms":"Kapal terbang","zh":"飞机","ta":"விமானம்"},"plant":{"en":"Plant","ms":"Tanam","zh":"种植","ta":"நடு"},"please":{"en":"Please","ms":"Sila","zh":"请","ta":"தயவுசெய்து"},"pull":{"en":"Pull","ms":"Tarik","zh":"拉","ta":"இழு"},"push":{"en":"Push","ms":"Tolak","zh":"推","ta":"தள்ளு"},"quran":{"en":"Al-Quran","ms":"Al-Quran","zh":"古兰经","ta":"அல்-குர்ஆன்"},"renew":{"en":"Renew","ms":"Perbaharui","zh":"更新","ta":"புதுப்பி"},"repeat":{"en":"Repeat","ms":"Ulang","zh":"重复","ta":"மீண்டும்"},"sabah":{"en":"Sabah","ms":"Sabah","zh":"沙巴","ta":"சபா"},"sarawak":{"en":"Sarawak","ms":"Sarawak","zh":"砂拉越","ta":"சரவாக்"},"school":{"en":"School","ms":"Sekolah","zh":"学校","ta":"பள்ளி"},"science":{"en":"Science","ms":"Sains","zh":"科学","ta":"அறிவியல்"},"selamat_hari_raya":{"en":"Selamat Hari Raya","ms":"Selamat Hari Raya","zh":"开斋节快乐","ta":"ஹரி ராயா வாழ்த்துக்கள்"},"selangor":{"en":"Selangor","ms":"Selangor","zh":"雪兰莪","ta":"சிலாங்கூர்"},"sepak_takraw":{"en":"Sepak takraw","ms":"Sepak takraw","zh":"藤球","ta":"செபாக் தக்ரா"},"shah_alam":{"en":"Shah Alam","ms":"Shah Alam","zh":"莎阿南","ta":"ஷா ஆலாம்"},"shipwreck":{"en":"Shipwreck","ms":"Karam","zh":"沉船","ta":"கப்பல் விரயம்"},"sir":{"en":"Sir","ms":"Encik","zh":"先生","ta":"ஐயா"},"sorry":{"en":"Sorry","ms":"Maaf","zh":"对不起","ta":"மன்னிக்கவும்"},"stop":{"en":"Stop","ms":"Berhenti","zh":"停","ta":"நிறுத்து"},"terengganu":{"en":"Terengganu","ms":"Terengganu","zh":"登嘉楼","ta":"தெரெங்கானு"},"thank_you":{"en":"Thank you","ms":"Terima kasih","zh":"谢谢","ta":"நன்றி"},"they":{"en":"They","ms":"Mereka","zh":"他们","ta":"அவர்கள்"},"time":{"en":"Time","ms":"Masa","zh":"时间","ta":"நேரம்"},"tongue":{"en":"Tongue","ms":"Lidah","zh":"舌头","ta":"நாக்கு"},"umrah":{"en":"Umrah","ms":"Umrah","zh":"副朝","ta":"உம்ரா"},"understand":{"en":"Understand","ms":"Faham","zh":"明白","ta":"புரிந்தது"},"wait":{"en":"Wait","ms":"Tunggu","zh":"等","ta":"காத்திரு"},"want":{"en":"Want","ms":"Mahu","zh":"想要","ta":"வேண்டும்"},"water":{"en":"Water","ms":"Air","zh":"水","ta":"தண்ணீர்"},"weightlifting":{"en":"Weightlifting","ms":"Angkat berat","zh":"举重","ta":"எடை தூக்குதல்"},"what":{"en":"What","ms":"Apa","zh":"什么","ta":"என்ன"},"where":{"en":"Where","ms":"Di mana","zh":"哪里","ta":"எங்கே"},"year":{"en":"Year","ms":"Tahun","zh":"年","ta":"ஆண்டு"},"yes":{"en":"Yes","ms":"Ya","zh":"是","ta":"ஆம்"},"you":{"en":"You","ms":"Awak","zh":"你","ta":"நீங்கள்"}};

    var boot = window.CC_2SIGN || {};
    var profileKey = 'cc-2sign-profile-' + String(boot.userId || 'guest');

    var HAND_EDGES = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17]
    ];

    /* Handshape templates kept for internal practice math. The pages show Bahasa Isyarat Malaysia only. */
    var VOCAB = [
        { id: 'HELLO', label: 'HELLO', speak: 'Hello', how: 'Open hand at the forehead near the ear, then move outward (BIM Hello).', fingers: [1, 1, 1, 1, 1], motion: 'thrust', holdOk: true, high: true },
        { id: 'GOODBYE', label: 'GOODBYE', speak: 'Goodbye', how: '', fingers: [1, 1, 1, 1, 1], motion: 'wave', holdOk: false },
        { id: 'YES', label: 'YES', speak: 'Yes', how: '', fingers: [0, 0, 0, 0, 0], motion: 'nod', holdOk: true },
        { id: 'NO', label: 'NO', speak: 'No', how: '', fingers: [1, 1, 1, 0, 0], pinch: true, motion: 'hold' },
        { id: 'THANK_YOU', label: 'THANK YOU', speak: 'Thank you', how: '', fingers: [1, 1, 1, 1, 1], motion: 'thrust', holdOk: false, high: true },
        { id: 'PLEASE', label: 'PLEASE', speak: 'Please', how: '', fingers: [1, 1, 1, 1, 1], motion: 'circle' },
        { id: 'GOOD', label: 'GOOD', speak: 'Good', how: '', fingers: [1, 1, 1, 1, 1], twoHands: 'flat-on-palm', motion: 'thrust', high: true },
        { id: 'BAD', label: 'BAD', speak: 'Bad', how: '', fingers: [1, 1, 1, 1, 1], motion: 'thrust', high: true },
        { id: 'YOU', label: 'YOU', speak: 'You', how: '', fingers: [0, 1, 0, 0, 0], motion: 'hold' },
        { id: 'I', label: 'ME', speak: 'I', how: '', fingers: [0, 1, 0, 0, 0], motion: 'hold' },
        { id: 'WANT', label: 'WANT', speak: 'want', how: '', fingers: [0, 0, 0, 0, 0], claw: true, motion: 'pull', twoHands: 'both-claw' },
        { id: 'WHERE', label: 'WHERE', speak: 'Where', how: '', fingers: [0, 1, 0, 0, 0], motion: 'wave' },
        { id: 'WHAT', label: 'WHAT', speak: 'What', how: '', fingers: [1, 1, 1, 1, 1], motion: 'wave', palmUp: true, twoHands: 'both-open-wave' },
        { id: 'HELP', label: 'HELP', speak: 'Help', how: '', twoHands: 'fist-on-palm' },
        { id: 'WATER', label: 'WATER', speak: 'water', how: '', fingers: [0, 1, 1, 1, 0], high: true, motion: 'nod' },
        { id: 'FOOD', label: 'FOOD', speak: 'food', how: '', pinch: true, high: true },
        { id: 'LIBRARY', label: 'LIBRARY', speak: 'library', how: '', fingers: [1, 1, 0, 0, 0], shape: 'L', motion: 'circle' },
        { id: 'BATHROOM', label: 'BATHROOM', speak: 'bathroom', how: '', fingers: [0, 0, 0, 0, 0], motion: 'wave' },
        { id: 'STOP', label: 'STOP', speak: 'Stop', how: '', fingers: [1, 1, 1, 1, 1], twoHands: 'chop-palm' },
        { id: 'OK', label: 'OK', speak: 'OK', how: '', pinch: true, fingers: [1, 1, 1, 1, 1], ok: true },
        { id: 'LOVE', label: 'LOVE', speak: 'love', how: '', fingers: [0, 0, 0, 0, 0], twoHands: 'cross-chest' },
        { id: 'ILY', label: 'I LOVE YOU', speak: 'I love you', how: '', fingers: [1, 1, 0, 0, 1] },
        { id: 'PHONE', label: 'PHONE', speak: 'phone', how: '', fingers: [1, 0, 0, 0, 1], high: true },
        { id: 'SORRY', label: 'SORRY', speak: 'Sorry', how: '', fingers: [0, 0, 0, 0, 0], motion: 'circle' },
        { id: 'REPEAT', label: 'AGAIN', speak: 'again', how: '', fingers: [1, 1, 1, 1, 1], twoHands: 'bent-on-palm' },
        { id: 'UNDERSTAND', label: 'UNDERSTAND', speak: 'understand', how: '', fingers: [0, 1, 0, 0, 0], motion: 'up', high: true },
        { id: 'NAME', label: 'NAME', speak: 'name', how: '', fingers: [0, 1, 1, 0, 0], together: true, twoHands: 'name-tap' },
        { id: 'COMMUNITY', label: 'COMMUNITY', speak: 'community', how: '', fingers: [1, 1, 0, 0, 0], shape: 'C', twoHands: 'both-c' },
        { id: 'EMERGENCY', label: 'EMERGENCY', speak: 'Emergency', how: '', twoHands: 'both-open-wave', fingers: [1, 1, 1, 1, 1], motion: 'wave' },
        { id: 'TIME', label: 'TIME', speak: 'time', how: '', twoHands: 'tap-wrist' },
        { id: 'COAT', label: 'COAT', speak: 'coat', how: '', fingers: [0, 0, 0, 0, 0], motion: 'pull', twoHands: 'both-fist' }
    ];

    /* Learn page categories. Extra words are meanings, not handshape instructions. */
    var LEARN_GROUPS = [];
    var LEARN_FILTERS = [
        { id: 'all', label: 'All' },
        { id: 'start', label: 'Start' },
        { id: 'daily', label: 'Daily life' },
        { id: 'phrases', label: 'Phrases' },
        { id: 'places', label: 'Places' },
        { id: 'people', label: 'People' },
        { id: 'safety', label: 'Safety' },
        { id: 'emergency', label: 'Emergency' },
        { id: 'sport', label: 'Sport' },
        { id: 'community', label: 'Community' },
        { id: 'basics', label: 'Basics' }
    ];

    var BIM_SIGNS = (window.SB_VOCAB && window.SB_VOCAB.signs) || [];
    var BIM_ILLUSTRATED = (window.SB_VOCAB && window.SB_VOCAB.illustrated) || [];
    var learnPhraseTimer = 0;

    function filmedWord(id) {
        var sign = null;
        BIM_SIGNS.forEach(function (item) { if (item.id === id) sign = item; });
        if (!sign) return null;
        return {
            id: sign.id,
            label: sign.label,
            ms: sign.ms || '',
            keys: sign.keys || [],
            speak: sign.label,
            video: sign.src,
            kind: 'film',
            note: 'Watch the person signing, then copy the movement.'
        };
    }
    function illustratedWord(id) {
        var item = null;
        BIM_ILLUSTRATED.forEach(function (entry) { if (entry.id === id) item = entry; });
        if (!item) return null;
        return {
            id: item.id,
            label: item.label,
            ms: item.ms || '',
            keys: item.keys || [],
            speak: item.label,
            video: '',
            kind: 'illustrated',
            note: 'Illustrated BIM motion — copy the movement, then type the meaning.'
        };
    }
    function learnWord(id) {
        return filmedWord(id) || illustratedWord(id);
    }
    function filmedWords(ids) {
        return ids.map(filmedWord).filter(Boolean);
    }
    function learnWords(ids) {
        return ids.map(learnWord).filter(Boolean);
    }
    function learnPhraseFrom(phrase) {
        if (!phrase || !phrase.label || !phrase.sequence || !phrase.sequence.length) return null;
        var steps = phrase.sequence.map(learnWord);
        if (steps.some(function (step) { return !step; })) return null;
        return {
            id: 'PHRASE_' + String(phrase.label).toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
            label: phrase.label,
            ms: phrase.ms || '',
            keys: phrase.keys || [],
            speak: phrase.label,
            video: '',
            sequence: phrase.sequence.slice(),
            kind: 'phrase',
            note: 'Watch the full phrase, then type what it means.'
        };
    }
    function learnPhrasesByLabel(labels) {
        var catalog = (window.SB_VOCAB && window.SB_VOCAB.typePhrases) || [];
        var out = [];
        labels.forEach(function (label) {
            var hit = null;
            catalog.forEach(function (phrase) {
                if (phrase.label === label) hit = phrase;
            });
            var item = learnPhraseFrom(hit);
            if (item) out.push(item);
        });
        return out;
    }
    function emergencyLearnIds() {
        var items = (window.SB_VOCAB && window.SB_VOCAB.emergency) || [];
        var ids = [];
        items.forEach(function (item) {
            if (item && item.id && ids.indexOf(item.id) === -1) ids.push(item.id);
        });
        return ids;
    }

    LEARN_GROUPS.push(
        {
            id: 'start',
            type: 'start',
            label: 'Start here',
            image: 'images/learn/learn-start.jpg',
            blurb: 'Core BIM words for your first conversations.',
            words: learnWords([
                'HELLO', 'I_BIM', 'YOU_BIM', 'THANK_YOU', 'PLEASE', 'YES', 'NO',
                'SORRY', 'HELP', 'MOTHER', 'FATHER', 'FRIEND'
            ])
        },
        {
            id: 'greetings',
            type: 'daily',
            label: 'Greetings & celebrations',
            image: 'images/learn/learn-greetings.jpg',
            blurb: 'Hello, goodbye, and festive openings.',
            words: learnWords([
                'HELLO', 'GOODBYE', 'WELCOME', 'THANK_YOU', 'MORNING', 'AFTERNOON', 'NIGHT',
                'HARI_RAYA', 'SELAMAT_HARI_RAYA', 'MERDEKA'
            ])
        },
        {
            id: 'phrases',
            type: 'phrases',
            label: 'Everyday phrases',
            image: 'images/learn/learn-questions.jpg',
            blurb: 'Useful multi-sign phrases for real conversations.',
            words: learnPhrasesByLabel([
                'Good morning',
                'I miss you',
                'Thank you, Mother',
                'Thank you, Father',
                'Call me',
                'Look at me',
                'Water please',
                'I go to school',
                'Go to hospital',
                'I want water',
                'I want food',
                'I am hungry',
                'I am thirsty',
                'I am tired',
                'I am sick',
                'I am happy',
                'I am sorry',
                'Please help me',
                'I need help',
                'Where is the toilet',
                'Where is the hospital',
                'What is your name',
                'My name is',
                'I love you',
                'See you later',
                'See you tomorrow',
                'Come here',
                'Wait for me',
                'I understand',
                'I do not understand',
                'Please repeat',
                'How much is this',
                'I need a doctor',
                'Call the police',
                'Welcome home',
                'Good night',
                'Go home',
                'Hello, how are you'
            ])
        },
        {
            id: 'people',
            type: 'people',
            label: 'Family & people',
            image: 'images/learn/learn-people.jpg',
            blurb: 'Talk about yourself and the people around you.',
            words: learnWords([
                'I_BIM', 'YOU_BIM', 'FAMILY', 'MOTHER', 'FATHER', 'BROTHER', 'SISTER', 'CHILD', 'BABY',
                'FRIEND', 'MAN', 'WOMAN', 'TEACHER', 'STUDENT', 'DIA', 'KAMI', 'KITA', 'THEY', 'PEOPLE'
            ])
        },
        {
            id: 'needs',
            type: 'daily',
            label: 'Daily needs',
            image: 'images/learn/learn-needs.jpg',
            blurb: 'Home, food, money, and everyday requests.',
            words: learnWords([
                'WATER', 'FOOD', 'DRINK', 'COFFEE', 'TEA', 'RICE', 'BREAD', 'PHONE', 'HOME', 'BOOK',
                'MONEY', 'BATHROOM', 'WANT', 'SLEEP', 'ONION', 'PLANT', 'MORNING'
            ])
        },
        {
            id: 'questions',
            type: 'daily',
            label: 'Questions & replies',
            image: 'images/learn/learn-questions.jpg',
            blurb: 'Ask, answer, and keep a conversation going.',
            words: learnWords([
                'WHAT', 'WHERE', 'HOW', 'HOW_MUCH', 'YES', 'NO', 'OK', 'PLEASE', 'SORRY',
                'REPEAT', 'UNDERSTAND', 'KNOW', 'ASK', 'ANSWER', 'NAME'
            ])
        },
        {
            id: 'feelings',
            type: 'daily',
            label: 'Feelings & body',
            image: 'images/learn/learn-feelings.jpg',
            blurb: 'How you feel and basic body words.',
            words: learnWords([
                'HAPPY', 'SAD', 'ANGRY', 'SCARED', 'TIRED', 'HUNGRY', 'THIRSTY', 'SICK',
                'LOVE', 'ILY', 'EYE', 'EAR', 'TONGUE', 'HOT', 'COLD'
            ])
        },
        {
            id: 'actions',
            type: 'daily',
            label: 'Actions',
            image: 'images/learn/learn-help.jpg',
            blurb: 'Common verbs for moving and doing.',
            words: learnWords([
                'COME', 'GO', 'WAIT', 'STOP', 'LOOK', 'HELP', 'WANT', 'OPEN', 'CLOSE',
                'START', 'FINISHED', 'READ', 'WRITE', 'SPEAK', 'LISTEN', 'PULL', 'PUSH'
            ])
        },
        {
            id: 'campus',
            type: 'places',
            label: 'Campus & places',
            image: 'images/learn/learn-school.jpg',
            blurb: 'School, shops, and public places you visit.',
            words: learnWords([
                'SCHOOL', 'HOSPITAL', 'LIBRARY', 'HALL', 'COURT', 'MUSEUM', 'SHOP', 'MARKET',
                'BANK', 'STATION', 'AIRPORT', 'HOTEL', 'MOSQUE', 'WORK', 'EDUCATION', 'SCIENCE',
                'BOOK', 'MEETING'
            ])
        },
        {
            id: 'malaysia',
            type: 'places',
            label: 'Around Malaysia',
            image: 'images/learn/learn-places.jpg',
            blurb: 'Country, states, and cities in filmed BIM.',
            words: filmedWords([
                'MALAYSIA', 'BRUNEI', 'KUALA_LUMPUR', 'KLANG', 'SHAH_ALAM', 'JOHOR', 'KEDAH', 'KELANTAN',
                'MELAKA', 'NEGERI_SEMBILAN', 'PAHANG', 'PERAK', 'PERLIS', 'PENANG', 'SABAH', 'SARAWAK',
                'SELANGOR', 'TERENGGANU', 'LABUAN', 'MEDINA'
            ])
        },
        {
            id: 'transport',
            type: 'daily',
            label: 'Getting around',
            image: 'images/learn/learn-transport.jpg',
            blurb: 'Travel, direction, and movement signs.',
            words: learnWords([
                'CAR', 'PLANE', 'AIRPORT', 'STATION', 'LOOK', 'LEFT', 'RIGHT', 'NEAR', 'FAR',
                'HERE', 'THERE', 'PULL', 'PUSH', 'MISS'
            ])
        },
        {
            id: 'body',
            type: 'safety',
            label: 'Body & health',
            image: 'images/learn/learn-help.jpg',
            blurb: 'Body parts and medical signs for clear help.',
            words: learnWords([
                'EYE', 'EAR', 'TONGUE', 'HOSPITAL', 'INJECTION', 'DOCTOR', 'SICK', 'HELP',
                'CAREFUL', 'DANGEROUS', 'EMERGENCY', 'POLICE'
            ])
        },
        {
            id: 'emergency',
            type: 'emergency',
            label: 'Urgent phrases',
            image: 'images/learn/learn-urgent.jpg',
            blurb: 'Urgent filmed signs and help phrases.',
            words: learnWords(emergencyLearnIds().concat([
                'HELP', 'EMERGENCY', 'POLICE', 'DOCTOR', 'CAREFUL', 'DANGEROUS'
            ])).concat(learnPhrasesByLabel([
                'Please help me',
                'I need help',
                'I need a doctor',
                'Call the police',
                'Fire emergency',
                'Flood emergency',
                'Go to hospital'
            ]))
        },
        {
            id: 'sport',
            type: 'sport',
            label: 'Sport',
            image: 'images/learn/learn-feelings.jpg',
            blurb: 'Games, athletes, and Olympic signs.',
            words: filmedWords(['OLYMPICS', 'BADMINTON', 'GYMNASTICS', 'ARCHERY', 'WEIGHTLIFTING', 'SEPAK_TAKRAW', 'ATHLETE'])
        },
        {
            id: 'community',
            type: 'community',
            label: 'Faith & community',
            image: 'images/learn/learn-community.jpg',
            blurb: 'Faith, public life, and community words.',
            words: learnWords([
                'HAJI', 'UMRAH', 'QURAN', 'MOSQUE', 'GOVERNMENT', 'MEETING', 'KING', 'AGONG', 'DATUK', 'YEAR'
            ])
        },
        {
            id: 'time',
            type: 'daily',
            label: 'Time',
            image: 'images/learn/learn-time.jpg',
            blurb: 'When something happens.',
            words: learnWords([
                'TIME', 'NOW', 'TODAY', 'TOMORROW', 'YESTERDAY', 'LATER', 'MORNING', 'AFTERNOON',
                'NIGHT', 'WEEK', 'MONTH', 'YEAR', 'HOUR'
            ])
        },
        {
            id: 'numbers',
            type: 'basics',
            label: 'Numbers 1–10',
            image: 'images/learn/learn-numbers.jpg',
            blurb: 'Count from one to ten.',
            words: learnWords(['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN'])
        },
        {
            id: 'alphabet',
            type: 'basics',
            label: 'Alphabet A–Z',
            image: 'images/learn/asl-alphabet.png',
            blurb: 'ASL fingerspelling A–Z — including motion letters J and Z.',
            words: learnWords([
                'LETTER_A', 'LETTER_B', 'LETTER_C', 'LETTER_D', 'LETTER_E', 'LETTER_F', 'LETTER_G',
                'LETTER_H', 'LETTER_I', 'LETTER_J', 'LETTER_K', 'LETTER_L', 'LETTER_M', 'LETTER_N',
                'LETTER_O', 'LETTER_P', 'LETTER_Q', 'LETTER_R', 'LETTER_S', 'LETTER_T', 'LETTER_U',
                'LETTER_V', 'LETTER_W', 'LETTER_X', 'LETTER_Y', 'LETTER_Z'
            ])
        }
    );

    var BIM_CLIPS = {};
    BIM_SIGNS.forEach(function (sign) { BIM_CLIPS[sign.id] = sign.src; });

    var PRACTICE_LESSON = BIM_SIGNS.map(function (sign) {
        return {
            id: sign.id,
            label: sign.label,
            level: 1,
            video: sign.src
        };
    });

    var QUICK_PHRASES = BIM_SIGNS.map(function (sign) { return sign.label; });

    var PHRASES = [
        { keys: ['WHERE', 'LIBRARY'], text: 'Where is the library?' },
        { keys: ['WHERE', 'BATHROOM'], text: 'Where is the bathroom?' },
        { keys: ['WHERE', 'FOOD'], text: 'Where is the food?' },
        { keys: ['I', 'WANT', 'WATER'], text: 'I want water.' },
        { keys: ['I', 'WANT', 'FOOD'], text: 'I want food.' },
        { keys: ['I', 'WANT', 'HELP'], text: 'I want help.' },
        { keys: ['THANK_YOU'], text: 'Thank you.' },
        { keys: ['PLEASE', 'HELP'], text: 'Please help me.' },
        { keys: ['PLEASE', 'REPEAT'], text: 'Please repeat.' },
        { keys: ['HELP', 'I'], text: 'Help me.' },
        { keys: ['I', 'UNDERSTAND'], text: 'I understand.' },
        { keys: ['WHAT', 'TIME'], text: 'What time is it?' },
        { keys: ['ILY'], text: 'I love you.' }
    ];

    var STOPWORDS = {
        the: 1, a: 1, an: 1, is: 1, are: 1, am: 1, to: 1, of: 1, for: 1, on: 1, at: 1, in: 1, and: 1, or: 1, it: 1, this: 1, that: 1, with: 1, i: 1
    };

    var CAL_SIGNS = ['HELLO', 'YES', 'NO', 'THANK_YOU', 'PLEASE', 'WATER', 'COAT', 'ILY', 'HELP', 'SORRY'];

    /* Easy to change. These gate the on-device hand-shape matcher only. */
    var RECOGNITION = {
        CONFIDENCE_THRESHOLD: 0.62,
        STABILITY_FRAMES: 3,
        COOLDOWN_TIME: 1200,
        SAMPLE_INTERVAL: 300,
        HAND_GAP: 500
    };

    var state = {
        hands: null,
        stream: null,
        raf: 0,
        running: false,
        ttsOn: true,
        history: [],
        committed: [],
        pending: null,
        pendingCount: 0,
        lastCommitAt: 0,
        lastSampleAt: 0,
        latchedSign: null,
        handAbsentSince: 0,
        lastHandAt: 0,
        spokenFor: '',
        historyRowId: null,
        historySignsKey: '',
        profile: loadProfile(),
        calIndex: 0,
        calBuffer: [],
        avatarAnim: null,
        typeSignPlaying: false,
        listenRec: null,
        listening: false,
        practiceIndex: 2,
        practicePick: null,
        practiceMatch: 0,
        practiceDone: false,
        lastCueAt: 0,
        camTracking: false,
        userWantsCamera: false,
        cameraStarting: false,
        facingMode: 'user',
        recognizing: false,
        lastRecognition: null,
        recognitionStatus: null,
        bimCloudTimer: 0,
        bimCloudLastSpoken: '',
        bimCloudLastAt: 0,
        interpreterLine: [],
        interpreterLog: [],
        interpListenRec: null,
        interpListening: false
    };

    function $(id) { return document.getElementById(id); }

    function dist(a, b) {
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var dz = (a.z || 0) - (b.z || 0);
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

    function now() { return Date.now(); }

    function toast(msg) {
        var el = $('sbToast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
    }

    function loadProfile() {
        try {
            var raw = localStorage.getItem(profileKey);
            if (!raw) return { templates: {} };
            var parsed = JSON.parse(raw);
            return parsed && parsed.templates ? parsed : { templates: {} };
        } catch (e) {
            return { templates: {} };
        }
    }

    function saveProfile() {
        var updatedAt = new Date().toISOString();
        localStorage.setItem(profileKey, JSON.stringify({
            version: 1,
            templates: state.profile.templates,
            updatedAt: updatedAt
        }));
        dbRequest('/api/profile', 'PUT', {
            userId: dbUser(),
            templates: state.profile.templates,
            updatedAt: updatedAt
        }).catch(function () { /* keep the local copy if the database is offline */ });
        updateCalSummary();
    }

    function dbUser() {
        return String(boot.userId || 'local');
    }

    function dbRequest(path, method, body) {
        return fetch(path, {
            method: method || 'GET',
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        }).then(function (res) {
            if (!res.ok) throw new Error('Database request failed');
            if (res.status === 204) return null;
            return res.json();
        });
    }

    function connectDatabase() {
        dbRequest('/api/profile?user=' + encodeURIComponent(dbUser())).then(function (profile) {
            var remote = profile && profile.templates;
            var remoteCount = remote ? Object.keys(remote).length : 0;
            var localCount = Object.keys(state.profile.templates || {}).length;
            if (remoteCount) {
                state.profile = { templates: remote };
                localStorage.setItem(profileKey, JSON.stringify({
                    version: 1,
                    templates: remote,
                    updatedAt: profile.updatedAt
                }));
                updateCalSummary();
            } else if (localCount) {
                saveProfile();
            }
        }).catch(function () { /* local profile remains available */ });
    }

    function vocabById(id) {
        for (var i = 0; i < VOCAB.length; i++) {
            if (VOCAB[i].id === id) return VOCAB[i];
        }
        return null;
    }

    function fingerExtended(lm, tip, pip, mcp) {
        return dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) * 1.12;
    }

    function fingerCurl(lm, tip, pip, mcp) {
        var straight = dist(lm[mcp], lm[tip]);
        var via = dist(lm[mcp], lm[pip]) + dist(lm[pip], lm[tip]);
        if (via < 0.0001) return 0;
        return clamp(1 - (straight / via), 0, 1);
    }

    function extractFeatures(lm) {
        var ext = [
            dist(lm[4], lm[0]) > dist(lm[2], lm[0]) * 1.08 ? 1 : 0,
            fingerExtended(lm, 8, 6, 5) ? 1 : 0,
            fingerExtended(lm, 12, 10, 9) ? 1 : 0,
            fingerExtended(lm, 16, 14, 13) ? 1 : 0,
            fingerExtended(lm, 20, 18, 17) ? 1 : 0
        ];
        var curls = [
            fingerCurl(lm, 4, 3, 2),
            fingerCurl(lm, 8, 6, 5),
            fingerCurl(lm, 12, 10, 9),
            fingerCurl(lm, 16, 14, 13),
            fingerCurl(lm, 20, 18, 17)
        ];
        var pinch = dist(lm[4], lm[8]) < 0.055;
        var avgCurl = (curls[1] + curls[2] + curls[3] + curls[4]) / 4;
        var thumbUp = lm[4].y < lm[2].y - 0.05 && ext[0] && !ext[1];
        var thumbDown = lm[4].y > lm[2].y + 0.05 && ext[0] && !ext[1];
        var together = dist(lm[8], lm[12]) < 0.045;
        var vector = ext.concat([
            pinch ? 1 : 0,
            thumbUp ? 1 : 0,
            thumbDown ? 1 : 0,
            lm[0].x, lm[0].y, lm[0].z || 0,
            avgCurl
        ]);
        return {
            extended: ext,
            curls: curls,
            pinch: pinch,
            avgCurl: avgCurl,
            thumbDir: thumbUp ? 'up' : (thumbDown ? 'down' : 'side'),
            together: together,
            high: lm[0].y < 0.42,
            wrist: { x: lm[0].x, y: lm[0].y, z: lm[0].z || 0 },
            vector: vector,
            palmUp: (lm[9].y > lm[0].y)
        };
    }

    function motionFromHistory(samples) {
        if (samples.length < 6) return 'hold';
        var xs = samples.map(function (s) { return s.x; });
        var ys = samples.map(function (s) { return s.y; });
        var zs = samples.map(function (s) { return s.z; });
        var ampX = Math.max.apply(null, xs) - Math.min.apply(null, xs);
        var ampY = Math.max.apply(null, ys) - Math.min.apply(null, ys);
        var netX = xs[xs.length - 1] - xs[0];
        var netY = ys[ys.length - 1] - ys[0];
        var netZ = zs[zs.length - 1] - zs[0];
        var zx = 0;
        var zy = 0;
        for (var i = 2; i < xs.length; i++) {
            if ((xs[i] - xs[i - 1]) * (xs[i - 1] - xs[i - 2]) < 0) zx++;
            if ((ys[i] - ys[i - 1]) * (ys[i - 1] - ys[i - 2]) < 0) zy++;
        }
        if (ampX > 0.045 && zx >= 2 && ampX > ampY * 0.8) return 'wave';
        if (ampY > 0.04 && zy >= 2 && ampY > ampX) return 'nod';
        if (ampX > 0.03 && ampY > 0.03 && zx >= 1 && zy >= 1) return 'circle';
        if (netY < -0.06) return 'up';
        if (netZ < -0.04 || netY < -0.04) return 'thrust';
        if (netZ > 0.035) return 'pull';
        if (Math.abs(netX) < 0.02 && Math.abs(netY) < 0.02) return 'hold';
        return 'hold';
    }

    function cosine(a, b) {
        var dot = 0, na = 0, nb = 0, i;
        var n = Math.min(a.length, b.length);
        for (i = 0; i < n; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        if (na < 0.0001 || nb < 0.0001) return 0;
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }

    function fingerScore(expected, actual) {
        if (!expected) return 0.5;
        var hits = 0, total = 0;
        for (var i = 0; i < 5; i++) {
            if (expected[i] === null || expected[i] === undefined) continue;
            total++;
            if (expected[i] === actual[i]) hits++;
        }
        return total ? hits / total : 0.5;
    }

    function classify(hands, motion) {
        if (!hands || !hands.length) return [];

        var feats = hands.map(function (h) { return extractFeatures(h); });
        var primary = feats[0];
        var two = feats.length > 1 ? feats[1] : null;
        var scores = [];

        for (var i = 0; i < VOCAB.length; i++) {
            var item = VOCAB[i];
            var s = 0.15;

            if (item.twoHands === 'fist-on-palm' && two) {
                var aFist = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var bOpen = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 3;
                var bFist = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var aOpen = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 3;
                s = ((aFist && bOpen) || (bFist && aOpen)) ? 0.92 : 0.1;
            } else if (item.twoHands === 'flat-on-palm' && two) {
                var flatA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var flatB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = flatA && flatB ? 0.9 : 0.15;
                if (motion === 'thrust') s += 0.06;
            } else if (item.twoHands === 'chop-palm' && two) {
                var chopA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var chopB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = chopA && chopB && dist(hands[0][9], hands[1][9]) < 0.18 ? 0.9 : 0.12;
            } else if (item.twoHands === 'bent-on-palm' && two) {
                s = dist(hands[0][9], hands[1][9]) < 0.16 ? 0.86 : 0.12;
            } else if (item.twoHands === 'name-tap' && two) {
                var uA = primary.extended[1] && primary.extended[2] && !primary.extended[3];
                var uB = two.extended[1] && two.extended[2] && !two.extended[3];
                s = uA && uB ? 0.88 : 0.15;
            } else if (item.twoHands === 'both-c' && two) {
                s = (primary.extended[0] && primary.extended[1] && two.extended[0] && two.extended[1]) ? 0.86 : 0.12;
            } else if (item.twoHands === 'both-claw' && two) {
                var clawA = !primary.pinch && primary.avgCurl > 0.25 && primary.avgCurl < 0.75;
                var clawB = !two.pinch && two.avgCurl > 0.25 && two.avgCurl < 0.75;
                s = clawA && clawB ? 0.88 : 0.12;
                if (motion === 'pull') s += 0.08;
            } else if (item.twoHands === 'cross-chest' && two) {
                var fistL = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var fistR = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var near = dist(hands[0][0], hands[1][0]) < 0.22;
                s = fistL && fistR && near ? 0.9 : 0.1;
            } else if (item.twoHands === 'both-open-wave' && two) {
                var openA = primary.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                var openB = two.extended.reduce(function (n, v) { return n + v; }, 0) >= 4;
                s = openA && openB ? (motion === 'wave' ? 0.9 : 0.7) : 0.2;
            } else if (item.twoHands === 'tap-wrist' && two) {
                s = dist(hands[0][8], hands[1][0]) < 0.12 ? 0.88 : 0.15;
            } else if (item.twoHands === 'both-fist' && two) {
                var fistA = primary.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var fistB = two.extended.reduce(function (n, v) { return n + v; }, 0) <= 1;
                var highish = primary.high || two.high || primary.wrist.y < 0.55;
                s = fistA && fistB ? (highish ? 0.9 : 0.72) : 0.12;
                if (motion === 'pull') s += 0.08;
            } else {
                s = fingerScore(item.fingers, primary.extended);

                if (item.pinch) s = s * 0.45 + (primary.pinch ? 0.55 : 0.05);
                if (item.ok) s = primary.pinch && primary.extended[2] && primary.extended[3] ? 0.9 : s * 0.4;
                if (item.claw) s = (!primary.pinch && primary.avgCurl > 0.28 && primary.avgCurl < 0.7) ? 0.82 : s * 0.35;
                if (item.together) s = primary.together ? Math.max(s, 0.8) : s * 0.6;
                if (item.thumb === 'up') s = primary.thumbDir === 'up' ? 0.93 : 0.08;
                if (item.thumb === 'down') s = primary.thumbDir === 'down' ? 0.93 : 0.08;
                if (item.shape === 'L') {
                    s = primary.extended[0] && primary.extended[1] && !primary.extended[2] ? 0.88 : s * 0.4;
                }
                if (item.shape === 'C') {
                    s = primary.extended[0] && primary.extended[1] && primary.curls[1] > 0.18 ? 0.8 : s * 0.45;
                }
                if (item.high) s += primary.high ? 0.08 : -0.05;
                if (item.palmUp) s += primary.palmUp ? 0.06 : 0;

                if (item.motion) {
                    if (motion === item.motion) s += 0.18;
                    else if (motion === 'hold' && (item.holdOk || item.motion === 'hold')) s += 0.06;
                    else if (item.motion !== 'hold') s -= 0.08;
                }
            }

            var tpl = state.profile.templates[item.id];
            if (tpl && tpl.vector) {
                var sim = cosine(primary.vector, tpl.vector);
                s = s * 0.55 + ((sim + 1) / 2) * 0.45;
            }

            scores.push({ id: item.id, label: item.label, speak: item.speak, score: clamp(s, 0, 1) });
        }

        scores.sort(function (a, b) { return b.score - a.score; });

        if (scores[0] && scores[1]) {
            if (scores[0].id === 'HELLO' && scores[1].id === 'GOODBYE' && motion === 'wave') {
                scores[0] = scores.find(function (x) { return x.id === 'GOODBYE'; }) || scores[0];
            }
            if (scores[0].id === 'YOU' && motion === 'wave') {
                var where = scores.find(function (x) { return x.id === 'WHERE'; });
                var noh = scores.find(function (x) { return x.id === 'NO'; });
                if (where) scores[0] = where;
                else if (noh) scores[0] = noh;
            }
            if (scores[0].id === 'YES' && motion === 'wave') {
                var bath = scores.find(function (x) { return x.id === 'BATHROOM'; });
                if (bath) scores[0] = bath;
            }
        }

        scores.sort(function (a, b) { return b.score - a.score; });
        return scores;
    }

    function outputLangId() {
        var raw = '';
        var sel = $('outLang');
        if (sel && sel.value) raw = sel.value;
        else {
            try { raw = localStorage.getItem('sb-out-lang') || 'en'; } catch (err) { raw = 'en'; }
        }
        raw = String(raw || 'en').trim().toLowerCase();
        if (raw === 'cn' || raw === 'chinese' || raw === 'mandarin' || raw === 'zh-cn' || raw === 'zh-tw') return 'zh';
        if (raw === 'bm' || raw === 'malay' || raw === 'bahasa') return 'ms';
        if (raw === 'tamil') return 'ta';
        return raw || 'en';
    }

    function predictionKey(prediction) {
        var key = String(prediction || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
        if (!key) return '';
        if (MALAY_CLASS_ALIASES[key]) key = MALAY_CLASS_ALIASES[key];
        return key;
    }

    function localizePrediction(prediction, lang) {
        lang = lang || outputLangId();
        var key = predictionKey(prediction);
        if (!key) return '';
        if (BIM_OUTPUT[key] && BIM_OUTPUT[key][lang]) return BIM_OUTPUT[key][lang];
        var glossId = CLASS_TO_GLOSS[key] || glossIdFromPrediction(key);
        var fromGloss = glossOf(glossId || key, lang);
        if (fromGloss) return fromGloss;
        if (BIM_OUTPUT[key] && BIM_OUTPUT[key].en) return BIM_OUTPUT[key].en;
        return '';
    }

    function outputLang() {
        var pack = window.SB_LANGS;
        var id = outputLangId();
        if (!pack) return { id: 'en', speech: 'en-US' };
        var i;
        for (i = 0; i < pack.list.length; i++) {
            if (pack.list[i].id === id) return pack.list[i];
        }
        return pack.list[0];
    }

    function glossSnake(id) {
        var raw = String(id || '').trim();
        if (!raw) return '';
        var upper = raw.toUpperCase().replace(/[\s-]+/g, '_');
        if (upper === 'I_BIM') return 'i';
        if (upper === 'YOU_BIM') return 'you';
        return upper.toLowerCase();
    }

    function glossRowFor(id) {
        var pack = window.SB_LANGS;
        var raw = String(id || '').trim();
        if (!raw) return null;
        var upper = raw.toUpperCase().replace(/[\s-]+/g, '_');
        var snake = glossSnake(raw);
        var aliases = [upper, snake, raw];
        if (upper === 'I_BIM') aliases.push('I', 'i');
        if (upper === 'YOU_BIM') aliases.push('YOU', 'you');
        var i;
        for (i = 0; i < aliases.length; i++) {
            var key = aliases[i];
            if (pack && pack.gloss && pack.gloss[key]) return pack.gloss[key];
            if (BIM_OUTPUT[key]) return BIM_OUTPUT[key];
        }
        return null;
    }

    function glossOf(id, lang) {
        lang = lang || outputLangId();
        var row = glossRowFor(id);
        if (row && row[lang]) return row[lang];
        var sign = bimSignById(id) || bimSignById(String(id || '').toUpperCase());
        if (sign) {
            if (lang === 'ms' && sign.ms) {
                return sign.ms.charAt(0).toUpperCase() + sign.ms.slice(1);
            }
            if (row && row.en) return row.en;
            return sign.label;
        }
        if (row && row.en) return row.en;
        var item = vocabById(id);
        return item ? item.speak : '';
    }

    function phraseLine(keys, lang) {
        var pack = window.SB_LANGS;
        var row = pack && pack.phrases && pack.phrases[keys.join('|')];
        if (row && row[lang]) return row[lang];
        return '';
    }

    function expandSentence(ids) {
        if (!ids.length) return '';
        if (ids.every(function (id) { return /^[A-Z]$/.test(id); })) return ids.join('');
        var lang = outputLangId();
        var best = null;
        var bestLen = 0;
        var p;
        for (p = 0; p < PHRASES.length; p++) {
            var keys = PHRASES[p].keys;
            if (keys.length > ids.length) continue;
            var ok = true;
            var k;
            for (k = 0; k < keys.length; k++) {
                if (ids[k] !== keys[k]) { ok = false; break; }
            }
            if (ok && keys.length > bestLen) {
                best = PHRASES[p];
                bestLen = keys.length;
            }
        }
        if (best && bestLen === ids.length) {
            var phrase = phraseLine(best.keys, lang);
            if (phrase) return phrase;
        }
        var words = ids.map(function (id) { return glossOf(id, lang); });
        var tight = lang === 'zh' || lang === 'ja';
        var joined = words.join(tight ? '' : ' ');
        if (!joined) return '';
        if (tight) return joined;
        return joined.charAt(0).toUpperCase() + joined.slice(1) + (joined.indexOf('?') >= 0 ? '' : '.');
    }

    function soundAllowed() {
        return localStorage.getItem('sb-sound') !== 'off' && state.ttsOn !== false;
    }

    function speak(text) {
        if (!soundAllowed() || !text || !window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        var lang = outputLang();
        u.rate = 0.95;
        u.lang = lang.speech || 'en-US';
        var voices = window.speechSynthesis.getVoices();
        var code = (lang.speech || 'en').slice(0, 2).toLowerCase();
        var match = voices.filter(function (voice) {
            return voice.lang && voice.lang.toLowerCase().indexOf(code) === 0;
        })[0];
        if (match) u.voice = match;
        window.speechSynthesis.speak(u);
    }

    function setGuess(label, meta, conf) {
        var guess = $('liveGuess');
        var idle = !label || label === '—' || label === '-';
        if (guess) {
            guess.textContent = label;
            guess.classList.toggle('is-idle', idle);
        }
        if ($('liveGuessMeta')) $('liveGuessMeta').textContent = meta;
        var bar = $('confBar');
        if (bar) {
            var level = Math.round(clamp(conf, 0, 1) * 100);
            bar.style.width = level + '%';
            if (bar.parentElement) bar.parentElement.classList.toggle('is-off', level <= 0);
        }
    }

    function recognizedText() {
        var last = state.lastRecognition;
        if (!last) return '';
        var lang = outputLangId();
        var map = last.translations || null;
        // Prefer the glossary entry for the language the user picked right now.
        if (map && map[lang]) return map[lang];
        var localized = localizePrediction(last.prediction, lang);
        if (localized) return localized;
        var glossId = glossIdFromPrediction(last.prediction);
        var gloss = glossOf(glossId, lang);
        if (gloss) return gloss;
        if (last.language === lang && last.translatedText) return last.translatedText;
        if (map && map.en) return map.en;
        return localizePrediction(last.prediction, 'en') || last.label || '';
    }

    function glossLive(text) {
        /* Remap a known glossary word into the selected output language. */
        if (!text) return text;
        var lang = outputLangId();
        var needle = String(text).trim().toLowerCase();
        var sources = [];
        var pack = window.SB_LANGS;
        if (pack && pack.gloss) {
            Object.keys(pack.gloss).forEach(function (name) { sources.push(pack.gloss[name]); });
        }
        Object.keys(BIM_OUTPUT).forEach(function (name) { sources.push(BIM_OUTPUT[name]); });
        var i;
        for (i = 0; i < sources.length; i++) {
            var row = sources[i];
            if (!row) continue;
            var values = Object.keys(row).map(function (key) { return String(row[key] || '').trim().toLowerCase(); });
            if (values.indexOf(needle) >= 0) return row[lang] || row.en || text;
        }
        return text;
    }

    function bimSignById(id) {
        var i;
        for (i = 0; i < BIM_SIGNS.length; i++) {
            if (BIM_SIGNS[i].id === id) return BIM_SIGNS[i];
        }
        return null;
    }

    function bimLine(sign) {
        if (!sign) return '';
        var line = glossOf(sign.id, outputLangId());
        return line || sign.label || '';
    }

    function currentTranslateSignId() {
        if (state.bimLatched && state.bimLatched.id) return state.bimLatched.id;
        if (state.signBuffer && state.signBuffer.length) return state.signBuffer[state.signBuffer.length - 1].id;
        if (state.lastRecognition && state.lastRecognition.success) {
            return glossIdFromPrediction(state.lastRecognition.prediction);
        }
        return '';
    }

    function refreshOutputLanguage() {
        var lang = outputLangId();
        var id = currentTranslateSignId();
        var line = '';
        if (state.bimGlossSequence && state.bimGlossSequence.length) {
            line = glossSentenceFromSequence(state.bimGlossSequence);
            state.bimSentence = line;
        }
        if (!line && state.lastRecognition) line = recognizedText();
        if (!line && id) line = glossOf(id, lang) || localizePrediction(id, lang);
        if (!line && state.liveSentence) line = glossLive(state.liveSentence);
        if (line) {
            state.liveSentence = line;
            state.lastCaption = line;
            state.bimStatus = '';
            state.liveUnclear = false;
            writeTranslateText(line, false);
        }
        renderSentence();
        if ($('resultTranslation') && line) {
            $('resultTranslation').textContent = '"' + line + '"';
        }
        if ($('resultWord') && state.lastRecognition && state.lastRecognition.label) {
            // Keep the sign name; only the translation line changes language.
            $('resultWord').textContent = String(state.lastRecognition.label).toUpperCase();
        } else if ($('resultWord') && line && !state.bimSentence) {
            $('resultWord').textContent = String(line);
        }
        if ($('camHelp') && line && boot.mode === 'translate' && state.stream) {
            $('camHelp').textContent = 'Live: ' + line;
        }
        if (state.bimGlossSequence && state.bimGlossSequence.length) {
            paintBimGlossSequence();
        }
    }

    function latestTranslateLine() {
        if (state.bimGlossSequence && state.bimGlossSequence.length) {
            return glossSentenceFromSequence(state.bimGlossSequence);
        }
        var id = currentTranslateSignId();
        if (id) {
            var line = glossOf(id, outputLangId());
            if (line) return line;
        }
        if (state.lastRecognition && state.lastRecognition.success) {
            var cloud = recognizedText();
            if (cloud) return cloud;
        }
        if (state.liveSentence) return glossLive(state.liveSentence);
        return '';
    }

    function renderSentence() {
        if (boot.mode === 'translate' && !state.spelled && !state.spellPreview) {
            var line = latestTranslateLine();
            if (line) {
                state.liveSentence = line;
                if (!state.liveUnclear) state.bimStatus = '';
            }
        } else if (state.spelled || state.spellPreview) {
            state.bimLatched = null;
            state.bimStatus = '';
            var shown = state.spelled || '';
            if (state.spellPreview && state.spellLocked !== state.spellPreview) shown += state.spellPreview;
            state.liveSentence = shown;
        } else if (state.bimLatched) {
            var latchedSign = bimSignById(state.bimLatched.id);
            if (latchedSign) state.liveSentence = bimLine(latchedSign);
        }
        var live = (state.spelled || state.spellPreview)
            ? state.liveSentence
            : (state.liveUnclear ? state.liveSentence : glossLive(state.liveSentence));
        var text = live || recognizedText() || expandSentence(state.committed);
        if (!text && state.bimStatus && boot.mode === 'translate') text = state.bimStatus;
        var edit = $('sentenceEdit');
        if (edit && edit.getAttribute('data-dirty') === 'true') text = edit.value.trim();
        var emptyMsg = 'Waiting for a sign';
        var display = text || emptyMsg;
        var box = $('sentenceBox');
        var unclear = !!state.liveUnclear;
        if (box) {
            box.textContent = display;
            box.classList.toggle('is-empty', !text);
            box.classList.toggle('is-unclear', unclear);
        }
        var side = $('sentenceBoxSide');
        if (side) {
            side.textContent = display;
            side.classList.toggle('is-empty', !text);
            side.classList.toggle('is-unclear', unclear);
        }
        var plain = $('recognizedPlain');
        var guess = $('liveGuess');
        if (plain) {
            plain.textContent = guess && guess.textContent && guess.textContent !== '—'
                ? guess.textContent
                : (text || '—');
        }
        var caption = $('captionBar');
        if (caption) caption.classList.toggle('has-text', !!text);
        var chips = $('signChips');
        if (edit && document.activeElement !== edit && edit.getAttribute('data-dirty') !== 'true') {
            edit.value = text || '';
        }
        if (chips) {
            chips.innerHTML = '';
            state.committed.forEach(function (id) {
                var item = vocabById(id);
                var pill = document.createElement('span');
                pill.className = 'sb-sign-pill';
                pill.textContent = item ? item.label : id;
                chips.appendChild(pill);
            });
        }
        paintSignBuffer();
        return text;
    }

    function paintSignBuffer() {
        var box = $('signBuffer');
        if (!box) return;
        box.innerHTML = '';
        (state.signBuffer || []).forEach(function (item, index) {
            var pill = document.createElement('span');
            pill.className = 'sb-sign-pill';
            pill.textContent = item.label;
            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'sb-pill-x';
            remove.setAttribute('aria-label', 'Remove ' + item.label);
            remove.textContent = '×';
            remove.addEventListener('click', function () {
                state.signBuffer.splice(index, 1);
                state.liveSentence = '';
                renderSentence();
            });
            pill.appendChild(remove);
            box.appendChild(pill);
        });
    }

    function setAiStatus(kind, text) {
        var el = $('aiLiveStatus');
        if (!el) return;
        el.setAttribute('data-state', kind || 'ready');
        el.textContent = text;
    }

    function thresholds() {
        var pack = window.SB_VOCAB && window.SB_VOCAB.thresholds;
        return {
            sequence: (pack && pack.sequence) || 30,
            high: (pack && pack.high) || 0.80,
            low: (pack && pack.low) || 0.50,
            lead: (pack && pack.lead) || 0.12
        };
    }

    function pushLog(containerId, title, body) {
        var box = $(containerId);
        if (!box) return;
        var item = document.createElement('div');
        item.className = 'sb-log-item';
        item.innerHTML = '<strong>' + title + '</strong>' + escapeHtml(body);
        box.prepend(item);
        while (box.children.length > 8) box.removeChild(box.lastChild);
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }

    function commitSign(id, conf, fromClarify) {
        var last = state.committed[state.committed.length - 1];
        if (last === id && now() - state.lastCommitAt < RECOGNITION.COOLDOWN_TIME) return;
        state.committed.push(id);
        state.lastCommitAt = now();
        state.pending = null;
        state.pendingCount = 0;
        var item = vocabById(id);
        var label = item ? item.label : id;
        pushLog('signLog', fromClarify ? 'Corrected' : 'Recognised', label + ' (' + Math.round(conf * 100) + '%)');
        renderSentence();
        setGuess(label, 'Added to translation', conf);
        if (boot.mode === 'translate' && item) {
            speak(glossOf(id, outputLangId()));
        }
        placeCue($('cueA'), 0.5, 0.18, label);
        clearTimeout(commitSign._cue);
        commitSign._cue = setTimeout(function () { placeCue($('cueA'), 0, 0, ''); }, 900);
    }

    function setHandStatus(text) {
        var el = $('handStatus');
        if (!el) return;
        el.textContent = text;
        el.setAttribute('data-on', text === 'Hand detected' ? 'true' : 'false');
    }

    function confidenceBand(score) {
        if (typeof score !== 'number') return { level: 'none', label: '' };
        var pct = Math.round(clamp(score, 0, 1) * 100);
        if (score >= 0.9) return { level: 'high', label: pct + '% · High confidence' };
        if (score >= 0.7) return { level: 'mid', label: pct + '% · Moderate confidence' };
        return { level: 'low', label: pct + '% · Low confidence — please try again' };
    }

    function considerStableSign(ranked) {
        var best = ranked && ranked[0];
        if (state.recognizing) return;
        if (!best) {
            state.pending = null;
            state.pendingCount = 0;
            return;
        }
        var band = confidenceBand(best.score);
        setGuess(best.label, band.label, best.score);
        paintConfidence(best.score, ranked.slice(1, 4).map(function (item) {
            return { label: item.label, confidence: item.score, id: item.id };
        }));
        if (best.score < RECOGNITION.CONFIDENCE_THRESHOLD) {
            state.pending = null;
            state.pendingCount = 0;
            return;
        }
        if (state.pending === best.id) state.pendingCount += 1;
        else {
            state.pending = best.id;
            state.pendingCount = 1;
        }
        if (state.pendingCount < RECOGNITION.STABILITY_FRAMES) {
            setRecognitionStatus('Holding steady ' + state.pendingCount + '/' + RECOGNITION.STABILITY_FRAMES, 'busy');
            return;
        }
        if ($('sentenceEdit') && document.activeElement === $('sentenceEdit')) return;
        state.latchedSign = best.id;
        var sameSign = state.committed[state.committed.length - 1] === best.id;
        var cooling = now() - state.lastCommitAt < RECOGNITION.COOLDOWN_TIME;
        if (!sameSign && !cooling) commitSign(best.id, best.score, false);
        setRecognitionStatus('Added once. Lower your hand before the next sign.', '');
    }

    function aslReady() {
        var info = state.recognitionStatus && state.recognitionStatus.landmarks;
        return !!(info && info.modelLoaded);
    }

    function landmarkSocketSend(payload) {
        var socket = state.landmarkSocket;
        if (!socket || socket.readyState !== 1) return;
        try { socket.send(JSON.stringify(payload)); } catch (err) { /* skip a dropped frame */ }
    }

    function serializeHands(list) {
        return (list || []).map(function (hand) {
            return hand.map(function (point) {
                return { x: point.x, y: point.y, z: point.z || 0 };
            });
        });
    }

    function openLandmarkSocket() {
        if (!aslReady()) return;
        var current = state.landmarkSocket;
        if (current && (current.readyState === 0 || current.readyState === 1)) return;
        var socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live-landmarks');
        state.landmarkSocket = socket;
        socket.onmessage = function (event) {
            var data;
            try { data = JSON.parse(event.data); } catch (err) { return; }
            if (data && data.type === 'prediction') applyAslLetter(data);
            else if (data && data.type === 'error' && $('camHelp')) $('camHelp').textContent = data.message;
        };
    }

    function applyAslLetter(data) {
        var letter = String((data && (data.label || data.sign)) || '').trim().toUpperCase();
        if (!/^[A-Z]$/.test(letter) || state.latchedSign) return;
        state.latchedSign = letter;
        state.committed.push(letter);
        state.lastCommitAt = now();
        state.pending = null;
        state.pendingCount = 0;
        renderSentence();
        setGuess(letter, Math.round((data.confidence || 0) * 100) + '%', data.confidence || 0);
        paintConfidence(typeof data.confidence === 'number' ? data.confidence : null, null);
        if (boot.mode === 'translate') speak(letter);
        setRecognitionStatus('Added once. Lower your hand before the next letter.', '');
    }

    function onHands(landmarksList, labels) {
        if (state.yoloSocket) {
            if (landmarksList && landmarksList.length) state.lastHandAt = now();
            return;
        }
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);

        if (!landmarksList || !landmarksList.length) {
            state.lastLandmarks = null;
            if (!state.handAbsentSince) state.handAbsentSince = now();
            var stillSettling = state.latchedSign && now() - state.handAbsentSince < RECOGNITION.HAND_GAP;
            if (!stillSettling) {
                cancelUnclear();
                state.latchedSign = null;
                state.pending = null;
                state.pendingCount = 0;
                if (aslReady()) landmarkSocketSend({ type: 'reset' });
                setHandStatus(state.stream ? 'No hand detected' : 'Camera is off');
                if ((boot.dialect || 'BIM') === 'BIM' && boot.mode === 'translate') {
                    if (now() - state.handAbsentSince < 280) return;
                    clearBimSignLock();
                    state.signSequence = [];
                    state.gestureMoved = false;
                    state.stillSamples = 0;
                    state.signStableId = '';
                    state.signStableHits = 0;
                    state.gestureCooldown = 0;
                    setAiStatus(state.stream ? 'ready' : 'ready', 'Ready');
                    // Keep bimsigner gloss chips / sentence visible between signs.
                    if (state.bimGlossSequence && state.bimGlossSequence.length) {
                        paintBimGlossSequence();
                    } else if (state.liveSentence) {
                        setGuess(state.liveSentence, 'Ready for the next sign', 0);
                    } else {
                        setGuess('—', 'Hold a supported BIM sign', 0);
                        paintConfidence(null, []);
                    }
                } else if (!state.liveSentence && !state.lastRecognition && !state.recognizing) {
                    setGuess('—', 'Hold a sign in frame', 0);
                }
                placeCue($('cueB'), 0, 0, '');
            }
            return;
        }

        state.handAbsentSince = 0;
        state.lastHandAt = now();
        state.lastLandmarks = landmarksList;
        setHandStatus('Hand detected');
        var wrist = landmarksList[0][0];
        state.history.push({ x: wrist.x, y: wrist.y, z: wrist.z || 0, t: now() });
        if (state.history.length > 14) state.history.shift();
        drawFaceBox(ctx, overlay, landmarksList);
        landmarksList.forEach(function (lm, i) {
            drawHand(ctx, overlay, lm, i === 0 ? 'rgba(94,234,212,0.95)' : 'rgba(45,212,191,0.95)');
        });
        if ((boot.dialect || 'BIM') === 'BIM') {
            if (boot.mode === 'translate') {
                state.bimLstmHandsSeen = true;
                // Local film-matching only when cloud/LSTM path is unavailable.
                if (!bimCloudEnabled() && !bimLstmEnabled()) considerBimLive(landmarksList);
            }
            return;
        }
        if (boot.mode === 'translate') return;
        if (aslReady()) {
            openLandmarkSocket();
            if (state.latchedSign) return;
            if (now() - state.lastSampleAt < 50) return;
            state.lastSampleAt = now();
            landmarkSocketSend({
                hands: serializeHands(landmarksList),
                labels: labels || []
            });
            return;
        }
        if (now() - state.lastSampleAt < RECOGNITION.SAMPLE_INTERVAL) return;
        state.lastSampleAt = now();
        considerStableSign(classify(landmarksList, motionFromHistory(state.history)));
    }

    function drawHand(ctx, canvas, lm, tint) {
        var stroke = 'rgba(94, 234, 212, 0.95)';
        var fill = 'rgba(45, 212, 191, 0.35)';
        var joint = '#99f6e4';
        ctx.fillStyle = fill;
        ctx.beginPath();
        [0, 5, 9, 13, 17].forEach(function (hi, i) {
            var p = lm[hi];
            var x = (1 - p.x) * canvas.width;
            var y = p.y * canvas.height;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = stroke;
        ctx.lineCap = 'round';
        ctx.shadowColor = stroke;
        ctx.shadowBlur = 8;
        HAND_EDGES.forEach(function (edge) {
            var a = lm[edge[0]];
            var b = lm[edge[1]];
            ctx.beginPath();
            ctx.moveTo((1 - a.x) * canvas.width, a.y * canvas.height);
            ctx.lineTo((1 - b.x) * canvas.width, b.y * canvas.height);
            ctx.stroke();
        });
        ctx.shadowBlur = 0;
        ctx.fillStyle = joint;
        lm.forEach(function (p) {
            ctx.beginPath();
            ctx.arc((1 - p.x) * canvas.width, p.y * canvas.height, 3.8, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function drawFaceBox(ctx, canvas, landmarksList) {
        if (!landmarksList || !landmarksList.length) return;
        var xs = [], ys = [];
        landmarksList.forEach(function (lm) {
            [0, 5, 9, 13, 17].forEach(function (i) {
                xs.push(1 - lm[i].x);
                ys.push(lm[i].y);
            });
        });
        var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), minY = Math.min.apply(null, ys);
        var faceW = clamp((maxX - minX) * 1.4, 0.2, 0.44) * canvas.width;
        var faceH = faceW * 1.28;
        var cx = ((minX + maxX) / 2) * canvas.width;
        var cy = Math.max(faceH * 0.58, (minY * canvas.height) - faceH * 0.88);
        var x = cx - faceW / 2, y = cy - faceH / 2, len = Math.min(faceW, faceH) * 0.18, r = 14;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = 'rgba(31, 59, 87, 0.25)';
        ctx.shadowBlur = 4;
        function corner(cx0, cy0, dx, dy) {
            ctx.beginPath();
            ctx.moveTo(cx0 + dx * len, cy0);
            ctx.arcTo(cx0, cy0, cx0, cy0 + dy * len, r * 0.55);
            ctx.lineTo(cx0, cy0 + dy * len);
            ctx.stroke();
        }
        corner(x, y, 1, 1);
        corner(x + faceW, y, -1, 1);
        corner(x, y + faceH, 1, -1);
        corner(x + faceW, y + faceH, -1, -1);
        ctx.shadowBlur = 0;
    }

    function placeCue(el, x, y, text) {
        if (!el) return;
        if (!text) { el.hidden = true; return; }
        el.hidden = false;
        el.textContent = text;
        el.style.left = (x * 100) + '%';
        el.style.top = (y * 100) + '%';
    }

    var FINGER_NAMES = ['thumb', 'index finger', 'middle finger', 'ring finger', 'pinky'];
    var MOTION_TIPS = {
        wave: 'Move your hand side to side.',
        nod: 'Move your hand up and down.',
        circle: 'Trace a small circle with your hand.',
        thrust: 'Move your hand forward, away from your body.',
        pull: 'Pull your hand in toward your body.',
        up: 'Lift your hand upward.',
        hold: 'Hold your hand still.'
    };

    function practiceTargetScore(ranked, targetId) {
        if (!ranked) return 0;
        for (var i = 0; i < ranked.length; i++) {
            if (ranked[i].id === targetId) return ranked[i].score;
        }
        return 0;
    }

    function practiceTips(landmarks, motion, target) {
        var tips = [];
        if (!landmarks || !landmarks.length || !target) {
            return ['Place your hand in front of the camera, with the palm easy to see.'];
        }
        var seen = extractFeatures(landmarks[0]);
        if (target.twoHands && landmarks.length < 2) {
            tips.push('This sign uses both hands. Bring your other hand into the frame.');
        }
        if (target.fingers && !target.twoHands) {
            target.fingers.forEach(function (expected, index) {
                if (expected === null || expected === undefined) return;
                if (expected === seen.extended[index]) return;
                tips.push(expected
                    ? 'Straighten your ' + FINGER_NAMES[index] + '.'
                    : 'Curl your ' + FINGER_NAMES[index] + ' in.');
            });
        }
        if (target.pinch && !seen.pinch) tips.push('Touch your thumb and index finger together.');
        if (target.high && !seen.high) tips.push('Raise the hand higher, closer to your face.');
        if (target.motion && target.motion !== 'hold' && motion !== target.motion && !(motion === 'hold' && target.holdOk)) {
            tips.push(MOTION_TIPS[target.motion] || 'Copy the movement shown on the model.');
        }
        return tips.slice(0, 3);
    }

    function renderPracticeScore(percent, tips, ready, band) {
        var value = $('practiceScoreValue');
        var bar = $('practiceScoreBar');
        var note = $('practiceScoreNote');
        var list = $('practiceTips');
        var kicker = document.querySelector('#practiceScoreCard .sb-kicker');
        var shown = ready ? Math.round(clamp(percent, 0, 100)) : null;
        var inaccurate = band === 'inaccurate';
        if (kicker) kicker.textContent = inaccurate ? 'Result' : 'Accuracy';
        if (value) value.textContent = shown === null ? '—' : (inaccurate ? 'Inaccurate' : shown + '%');
        if (bar) bar.style.width = (shown === null ? 0 : shown) + '%';
        if (note) {
            if (!ready) note.textContent = 'Record the whole sign, then submit.';
            else if (inaccurate) note.textContent = 'This falls on the inaccurate side.';
            else if (shown === 100 || shown >= 80) note.textContent = 'That matches the filmed sign.';
            else if (shown >= 55) note.textContent = 'Close. The movement is similar to the film.';
            else note.textContent = 'That recording does not match the film yet.';
        }
        if (!list) return;
        list.innerHTML = '';
        (tips || []).forEach(function (tip) {
            var item = document.createElement('li');
            item.textContent = tip;
            list.appendChild(item);
        });
    }

    function updatePracticeCues(landmarksList, ranked, targetId) {
        var cueA = $('cueA'), cueB = $('cueB');
        if (!landmarksList || !landmarksList.length) {
            placeCue(cueA, 0, 0, '');
            placeCue(cueB, 0, 0, '');
            return;
        }
        var wrist = { x: 1 - landmarksList[0][0].x, y: landmarksList[0][0].y };
        var best = ranked && ranked[0];
        var tip = (!best || best.score < 0.4) ? 'Show the lesson sign'
            : (best.id !== targetId) ? 'Match the model'
            : (best.score < 0.62) ? 'Adjust Hand Rotation' : 'Hold steady';
        placeCue(cueA, clamp(wrist.x, 0.12, 0.88), clamp(wrist.y - 0.06, 0.08, 0.85), tip);
        if (landmarksList[1]) {
            var w1 = { x: 1 - landmarksList[1][0].x, y: landmarksList[1][0].y };
            placeCue(cueB, clamp(w1.x, 0.12, 0.88), clamp(w1.y - 0.06, 0.08, 0.85),
                best && best.id === targetId && best.score >= 0.55 ? 'Wait' : 'Follow the demo');
        } else placeCue(cueB, 0, 0, '');
    }

    function showFeedback(msg) {
        var pill = $('feedbackPill'), line = $('feedbackText');
        if (!pill || !line) return;
        line.textContent = msg;
        pill.hidden = false;
        pill.classList.add('show');
        clearTimeout(showFeedback._t);
        showFeedback._t = setTimeout(function () { pill.classList.remove('show'); }, 4200);
    }

    function currentPractice() {
        if (state.practicePick) return state.practicePick;
        return PRACTICE_LESSON[state.practiceIndex] || PRACTICE_LESSON[0];
    }

    function titleCase(s) {
        return String(s || '').toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    }

    function updatePracticeHeader() {
        var item = currentPractice();
        var vocab = vocabById(item.id);
        if ($('levelBadge')) $('levelBadge').textContent = state.practicePick ? 'Practice' : ('Level ' + item.level);
        if ($('lessonMeta')) {
            $('lessonMeta').textContent = state.practicePick
                ? 'Record the sign, then submit'
                : ('Sign ' + (state.practiceIndex + 1) + ' of ' + PRACTICE_LESSON.length);
        }
        if ($('nowSigning')) $('nowSigning').textContent = item.label || (vocab ? titleCase(vocab.label) : item.id);
        if ($('howHint')) $('howHint').textContent = item.how || 'Copy the person signing Bahasa Isyarat Malaysia.';
        showClip(
            $('sbSigner'),
            $('sbAvatar'),
            $('signerNote'),
            item.video || '',
            item.video ? '' : 'This word does not have a filmed sign yet.'
        );
        clearPracticeTake();
        loadPracticeReference(item.video || '');
        setPracticeHold('Record the whole sign, then submit.');
        paintStreak();
    }

    function paintStreak() {
        if (!state.practiceStreak) {
            try { state.practiceStreak = Number(localStorage.getItem('sb-streak') || 0); } catch (err) { state.practiceStreak = 0; }
        }
        if ($('practiceStreak')) $('practiceStreak').textContent = 'Streak: ' + (state.practiceStreak || 0);
    }

    function replayPracticeDemo() {
        var item = currentPractice();
        var vocab = vocabById(item.id);
        playText(vocab ? vocab.speak : item.id);
        clearTimeout(replayPracticeDemo._t);
        replayPracticeDemo._t = setTimeout(function () {
            if (!state.practiceDone && boot.mode === 'practice') replayPracticeDemo();
        }, 2800);
    }

    function advancePractice(fromSuccess) {
        state.practiceMatch = 0;
        state.practiceDone = false;
        if (state.practicePick && !fromSuccess) state.practicePick = null;
        if (state.practicePick) {
            updatePracticeHeader();
            return;
        }
        if (state.practiceIndex < PRACTICE_LESSON.length - 1) state.practiceIndex++;
        else {
            state.practiceIndex = 0;
            if (fromSuccess) showFeedback('Lesson complete — looping again!');
        }
        updatePracticeHeader();
        replayPracticeDemo();
    }

    function normLandmarks(lm) {
        var scale = dist(lm[0], lm[9]);
        if (scale < 0.02) scale = 0.02;
        var ox = lm[0].x;
        var oy = lm[0].y;
        var oz = lm[0].z || 0;
        var out = [];
        for (var i = 0; i < lm.length; i++) {
            out.push({
                x: (lm[i].x - ox) / scale,
                y: (lm[i].y - oy) / scale,
                z: ((lm[i].z || 0) - oz) / scale
            });
        }
        return out;
    }

    var FINGER_WEIGHT = [1, 1, 1.4, 2, 3, 1, 1.2, 2, 3, 1, 1.2, 2, 3, 1, 1.2, 2, 3, 1, 1.2, 2, 3];

    function poseError(a, b) {
        var n = Math.min(a.length, b.length);
        if (!n) return 99;
        var sum = 0;
        for (var i = 0; i < n; i++) {
            var dx = a[i].x - b[i].x;
            var dy = a[i].y - b[i].y;
            var dz = (a[i].z - b[i].z) * 0.35;
            sum += dx * dx + dy * dy + dz * dz;
        }
        return Math.sqrt(sum / n);
    }

    function poseErrorFingers(a, b) {
        var n = Math.min(a.length, b.length);
        if (!n) return 99;
        var sum = 0;
        var weight = 0;
        for (var i = 0; i < n; i++) {
            var w = FINGER_WEIGHT[i] || 1;
            var dx = a[i].x - b[i].x;
            var dy = a[i].y - b[i].y;
            var dz = (a[i].z - b[i].z) * 0.2;
            sum += w * (dx * dx + dy * dy + dz * dz);
            weight += w;
        }
        return Math.sqrt(sum / weight);
    }

    function posePercent(err) {
        var t = clamp((err - 0.42) / 0.95, 0, 1);
        return Math.round((1 - t) * 100);
    }

    function captureHands(image) {
        var job = (state.handsChain || Promise.resolve()).catch(function () { /* keep the queue moving */ }).then(function () {
            return createHands().then(function (hands) {
                return new Promise(function (resolve) {
                    var settled = false;
                    function finish(results) {
                        if (settled) return;
                        settled = true;
                        clearTimeout(timer);
                        resolve(results || { multiHandLandmarks: [], multiHandedness: [] });
                    }
                    var timer = setTimeout(function () { finish(null); }, 2500);
                    hands.onResults(finish);
                    hands.send({ image: image }).catch(function () { finish(null); });
                });
            });
        }).catch(function () {
            return { multiHandLandmarks: [], multiHandedness: [] };
        });
        state.handsChain = job.then(function () { /* next send waits for this one */ }, function () { /* ignore */ });
        return job;
    }

    function readHandImage(hands, image) {
        return captureHands(image).then(function (results) {
            return (results && results.multiHandLandmarks) || [];
        });
    }

    function ensureRefHands() {
        return createHands();
    }

    function loadMedia(src, still) {
        return new Promise(function (resolve, reject) {
            if (still) {
                var img = new Image();
                img.onload = function () { resolve(img); };
                img.onerror = function () { reject(new Error('image')); };
                img.src = src;
                return;
            }
            var video = document.createElement('video');
            video.muted = true;
            video.playsInline = true;
            video.preload = 'auto';
            video.onloadeddata = function () { resolve(video); };
            video.onerror = function () { reject(new Error('video')); };
            video.src = src;
        });
    }

    function seekMedia(video, time) {
        return new Promise(function (resolve) {
            if (!video || typeof video.currentTime !== 'number') {
                resolve();
                return;
            }
            var done = false;
            function finish() {
                if (done) return;
                done = true;
                video.removeEventListener('seeked', finish);
                resolve();
            }
            video.addEventListener('seeked', finish);
            setTimeout(finish, 700);
            try { video.currentTime = time; } catch (err) { finish(); }
        });
    }

    async function posesFromSrc(src, maxFrames) {
        var hands = await ensureRefHands();
        var still = isStillSign(src);
        var media = await loadMedia(src, still);
        var frames = [];
        async function capture() {
            var lists = await readHandImage(hands, media);
            var packed = [];
            (lists || []).forEach(function (lm) {
                if (!lm || lm.length < 21) return;
                packed.push({
                    hand: normLandmarks(lm),
                    wrist: { x: lm[0].x, y: lm[0].y },
                    x: lm[0].x
                });
            });
            packed.sort(function (a, b) { return a.x - b.x; });
            if (!packed.length) return;
            frames.push({
                hands: packed.map(function (item) { return item.hand; }),
                wrist: packed[0].wrist,
                wrists: packed.map(function (item) { return item.wrist; })
            });
        }
        if (still) {
            await capture();
        } else {
            var duration = media.duration || 0;
            var count = duration > 1.2 ? 12 : (duration > 0.45 ? 8 : 4);
            if (maxFrames) count = Math.min(count, maxFrames);
            for (var i = 0; i < count; i++) {
                var frac = count === 1 ? 0 : (i + 0.5) / count;
                var at = duration ? Math.min(duration * frac, Math.max(0, duration - 0.05)) : 0;
                await seekMedia(media, at);
                await capture();
            }
            media.removeAttribute('src');
            media.load();
        }
        return frames;
    }

    function loadPracticeReference(src) {
        var token = (state.practiceRefToken = (state.practiceRefToken || 0) + 1);
        state.practicePoses = null;
        state.practiceRefFailed = false;
        if (!src) {
            state.practicePoses = [];
            state.practiceRefFailed = true;
            return;
        }
        posesFromSrc(src).then(function (frames) {
            if (token !== state.practiceRefToken) return;
            state.practicePoses = frames;
            state.practiceRefFailed = !frames.length;
        }).catch(function () {
            if (token !== state.practiceRefToken) return;
            state.practicePoses = [];
            state.practiceRefFailed = true;
        });
    }

    function clearPracticeTake() {
        state.practiceRecording = false;
        state.practiceTake = [];
        state.practiceSubmitted = false;
        state.practiceDone = false;
        state.practiceMatch = 0;
        clearTimeout(state.practiceRecordTimer);
        paintPracticeControls();
    }

    function setPracticeHold(message) {
        var kicker = document.querySelector('#practiceScoreCard .sb-kicker');
        if (kicker) kicker.textContent = 'Accuracy';
        if ($('practiceScoreValue')) $('practiceScoreValue').textContent = '—';
        if ($('practiceScoreBar')) $('practiceScoreBar').style.width = '0%';
        if ($('practiceScoreNote')) $('practiceScoreNote').textContent = message;
        if ($('practiceResult')) $('practiceResult').textContent = message;
        var list = $('practiceTips');
        if (list) list.innerHTML = '';
    }

    function paintPracticeControls() {
        var rec = $('practiceRecord');
        var sub = $('practiceSubmit');
        if (rec) {
            rec.textContent = state.practiceRecording ? 'Stop' : 'Record';
            rec.classList.toggle('is-recording', !!state.practiceRecording);
        }
        if (sub) sub.disabled = !!state.practiceRecording || !(state.practiceTake && state.practiceTake.length);
    }

    function startPracticeRecord() {
        if (!state.stream) {
            showCameraMessage('Turn the camera on, then record.');
            toast('Turn the camera on, then record.');
            return;
        }
        state.practiceTake = [];
        state.practiceRecording = true;
        state.practiceSubmitted = false;
        state.practiceDone = false;
        state.practiceRecordStart = now();
        state.practiceSampleAt = 0;
        setPracticeHold('Recording. Sign the whole word, then press Stop.');
        paintPracticeControls();
        clearTimeout(state.practiceRecordTimer);
        state.practiceRecordTimer = setTimeout(stopPracticeRecord, 12000);
    }

    function stopPracticeRecord() {
        if (!state.practiceRecording) return;
        state.practiceRecording = false;
        clearTimeout(state.practiceRecordTimer);
        paintPracticeControls();
        if (!state.practiceTake.length) {
            setPracticeHold('No hand was recorded. Press Record and sign the word.');
            return;
        }
        setPracticeHold('Recording ready. Press Submit to see the accuracy.');
    }

    function mirrorPose(lm) {
        return lm.map(function (p) { return { x: -p.x, y: p.y, z: p.z }; });
    }

    function storedFrameError(userHands, refHands, mirror, fingers) {
        if (!userHands.length || !refHands.length) return 99;
        var used = {};
        var sum = 0;
        var measure = fingers ? poseErrorFingers : poseError;
        userHands.forEach(function (hand) {
            var mine = mirror ? mirrorPose(hand) : hand;
            var best = 99;
            var bestJ = -1;
            for (var j = 0; j < refHands.length; j++) {
                if (used[j]) continue;
                var err = measure(mine, refHands[j]);
                if (err < best) {
                    best = err;
                    bestJ = j;
                }
            }
            if (bestJ >= 0) used[bestJ] = true;
            sum += best;
        });
        var missing = Math.max(0, refHands.length - userHands.length);
        return (sum + missing * 1.25) / (userHands.length + missing);
    }

    function thinFrames(frames, count) {
        if (frames.length <= count) return frames.slice();
        var out = [];
        for (var i = 0; i < count; i++) {
            var idx = Math.round(i * (frames.length - 1) / (count - 1));
            out.push(frames[idx]);
        }
        return out;
    }

    function dtwMean(userFrames, refFrames, mirror, fingers) {
        var a = thinFrames(userFrames, 12);
        var b = thinFrames(refFrames, 12);
        var n = a.length;
        var m = b.length;
        var inf = 1e9;
        var prev = [];
        var curr = [];
        var j;
        for (j = 0; j <= m; j++) prev[j] = inf;
        prev[0] = 0;
        for (var i = 1; i <= n; i++) {
            curr[0] = inf;
            for (j = 1; j <= m; j++) {
                var cost = storedFrameError(a[i - 1].hands, b[j - 1].hands, mirror, fingers);
                curr[j] = cost + Math.min(prev[j], curr[j - 1], prev[j - 1]);
            }
            prev = curr.slice();
        }
        return prev[m] / (n + m);
    }

    function pathOf(frames) {
        var lanes = 1;
        frames.forEach(function (frame) {
            if (frame.wrists && frame.wrists.length > lanes) lanes = frame.wrists.length;
        });
        var best = null;
        var bestSpan = -1;
        var lane;
        for (lane = 0; lane < lanes; lane++) {
            var pts = [];
            frames.forEach(function (frame) {
                var point = frame.wrists && frame.wrists[lane] ? frame.wrists[lane] : (lane === 0 ? frame.wrist : null);
                if (point) pts.push(point);
            });
            if (pts.length < 2) continue;
            var minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
            pts.forEach(function (p) {
                minX = Math.min(minX, p.x);
                maxX = Math.max(maxX, p.x);
                minY = Math.min(minY, p.y);
                maxY = Math.max(maxY, p.y);
            });
            var span = Math.max(maxX - minX, maxY - minY);
            if (span > bestSpan) {
                bestSpan = span;
                best = span < 0.045 ? null : pts.map(function (p) {
                    return { x: (p.x - minX) / span, y: (p.y - minY) / span };
                });
            }
        }
        return best;
    }

    function pathError(userFrames, refFrames) {
        var a = pathOf(userFrames);
        var b = pathOf(refFrames);
        if (!a || !b) return null;
        a = thinFrames(a.map(function (p) { return { wrist: p, hands: [] }; }), 12).map(function (f) { return f.wrist; });
        b = thinFrames(b.map(function (p) { return { wrist: p, hands: [] }; }), 12).map(function (f) { return f.wrist; });
        var n = a.length;
        var m = b.length;
        var inf = 1e9;
        var prev = [];
        var curr = [];
        var j;
        for (j = 0; j <= m; j++) prev[j] = inf;
        prev[0] = 0;
        for (var i = 1; i <= n; i++) {
            curr[0] = inf;
            for (j = 1; j <= m; j++) {
                var dx = a[i - 1].x - b[j - 1].x;
                var dy = a[i - 1].y - b[j - 1].y;
                curr[j] = Math.sqrt(dx * dx + dy * dy) + Math.min(prev[j], curr[j - 1], prev[j - 1]);
            }
            prev = curr.slice();
        }
        return prev[m] / (n + m);
    }

    function scorePracticeTake(userFrames, refFrames) {
        if (refFrames.length < 2) {
            var best = 99;
            userFrames.forEach(function (frame) {
                best = Math.min(
                    best,
                    storedFrameError(frame.hands, refFrames[0].hands, false),
                    storedFrameError(frame.hands, refFrames[0].hands, true)
                );
            });
            return posePercent(best);
        }
        var shape = Math.min(dtwMean(userFrames, refFrames, false), dtwMean(userFrames, refFrames, true));
        var shapeScore = posePercent(shape);
        var motion = pathError(userFrames, refFrames);
        if (motion === null) return shapeScore;
        var motionScore = Math.round((1 - clamp((motion - 0.08) / 0.55, 0, 1)) * 100);
        return Math.round(shapeScore * 0.65 + motionScore * 0.35);
    }

    function bimShapePercent(err) {
        var t = clamp((err - 0.15) / 0.38, 0, 1);
        return Math.round((1 - t) * 100);
    }

    function fingerBits(hand) {
        if (!hand || hand.length < 21) return 0;
        var tips = [4, 8, 12, 16, 20];
        var pips = [3, 6, 10, 14, 18];
        var bits = 0;
        var i;
        for (i = 0; i < 5; i++) {
            var tip = Math.hypot(hand[tips[i]].x, hand[tips[i]].y);
            var pip = Math.hypot(hand[pips[i]].x, hand[pips[i]].y);
            if (tip > pip * 1.12) bits |= (1 << i);
        }
        return bits;
    }

    function dominantBits(frames) {
        var counts = {};
        var best = 0;
        var bestN = 0;
        frames.forEach(function (frame) {
            (frame.hands || []).forEach(function (hand) {
                var bits = fingerBits(hand);
                counts[bits] = (counts[bits] || 0) + 1;
                if (counts[bits] > bestN) {
                    bestN = counts[bits];
                    best = Number(bits);
                }
            });
        });
        return best;
    }

    function fingerAgree(userFrames, refFrames) {
        var a = dominantBits(userFrames);
        var b = dominantBits(refFrames);
        var mixed = a ^ b;
        var wrong = 0;
        while (mixed) {
            wrong += mixed & 1;
            mixed >>= 1;
        }
        return 1 - wrong / 5;
    }

    function windowFingerError(userFrames, refFrames) {
        var a = thinFrames(userFrames, 5);
        var b = thinFrames(refFrames, Math.max(1, Math.min(5, refFrames.length)));
        var sum = 0;
        var i;
        for (i = 0; i < a.length; i++) {
            var j = b.length === 1 ? 0 : Math.round(i * (b.length - 1) / Math.max(1, a.length - 1));
            sum += Math.min(
                storedFrameError(a[i].hands, b[j].hands, false, true),
                storedFrameError(a[i].hands, b[j].hands, true, true)
            );
        }
        return sum / a.length;
    }

    function typicalHandCount(frames) {
        var counts = {};
        var best = 0;
        var bestN = 0;
        (frames || []).forEach(function (frame) {
            var n = (frame.hands || []).length;
            counts[n] = (counts[n] || 0) + 1;
            if (counts[n] > bestN) {
                bestN = counts[n];
                best = n;
            }
        });
        return best;
    }

    function endPosePercent(userFrames, refFrames) {
        if (!userFrames.length || !refFrames.length) return 0;
        var user = userFrames[userFrames.length - 1];
        var ref = refFrames[refFrames.length - 1];
        var err = Math.min(
            storedFrameError(user.hands, ref.hands, false, true),
            storedFrameError(user.hands, ref.hands, true, true)
        );
        return bimShapePercent(err);
    }

    function scoreBimShape(userFrames, refFrames) {
        if (!refFrames.length) return 0;
        if (refFrames.length < 2) {
            var samples = thinFrames(userFrames, 4);
            var total = 0;
            samples.forEach(function (frame) {
                total += Math.min(
                    storedFrameError(frame.hands, refFrames[0].hands, false, true),
                    storedFrameError(frame.hands, refFrames[0].hands, true, true)
                );
            });
            var stillScore = bimShapePercent(total / samples.length);
            if (pathOf(userFrames)) stillScore = Math.round(stillScore * 0.65);
            var stillAgree = fingerAgree(userFrames, refFrames);
            if (stillAgree < 0.8) stillScore = Math.round(stillScore * (0.35 + stillAgree * 0.45));
            var stillEnd = endPosePercent(userFrames, refFrames);
            stillScore = Math.round(stillScore * 0.55 + stillEnd * 0.45);
            if (stillEnd < 45) stillScore = Math.min(stillScore, 49);
            if (typicalHandCount(userFrames) !== typicalHandCount(refFrames)) stillScore = Math.round(stillScore * 0.6);
            return stillScore;
        }
        var shapeErr = Math.min(
            dtwMean(userFrames, refFrames, false, true),
            dtwMean(userFrames, refFrames, true, true)
        );
        var shape = bimShapePercent(shapeErr);
        var agree = fingerAgree(userFrames, refFrames);
        var motion = pathError(userFrames, refFrames);
        var refMoves = !!pathOf(refFrames);
        var userMoves = !!pathOf(userFrames);
        var score = shape;
        if (motion !== null) {
            var motionScore = Math.round((1 - clamp((motion - 0.05) / 0.42, 0, 1)) * 100);
            score = Math.round(shape * 0.55 + motionScore * 0.45);
            if (motionScore < 42) score = Math.min(score, 49);
        } else if (refMoves && !userMoves) {
            score = Math.round(shape * 0.4);
        }
        if (agree < 0.8) score = Math.round(score * (0.35 + agree * 0.45));
        var endScore = endPosePercent(userFrames, refFrames);
        score = motion !== null
            ? Math.round(score * 0.7 + endScore * 0.3)
            : Math.round(score * 0.55 + endScore * 0.45);
        if (endScore < 45) score = Math.min(score, 49);
        if (typicalHandCount(userFrames) !== typicalHandCount(refFrames)) score = Math.round(score * 0.6);
        return score;
    }

    function rankBimWindow(frames) {
        var rough = [];
        var i;
        for (i = 0; i < BIM_SIGNS.length; i++) {
            var sign = BIM_SIGNS[i];
            var ref = state.bimBank && state.bimBank[sign.id];
            if (!ref || !ref.length) continue;
            rough.push({ sign: sign, ref: ref, err: windowFingerError(frames, ref) });
        }
        rough.sort(function (a, b) { return a.err - b.err; });
        var shortlist = rough.slice(0, 16);
        var scored = shortlist.map(function (item) {
            return {
                sign: item.sign,
                percent: scoreBimShape(frames, item.ref)
            };
        });
        scored.sort(function (a, b) { return b.percent - a.percent; });
        return {
            best: scored[0] || null,
            second: scored[1] ? scored[1].percent : 0,
            loaded: rough.length,
            matches: scored.slice(0, 3).map(function (item) {
                return {
                    id: item.sign.id,
                    sign: item.sign,
                    label: item.sign.label,
                    confidence: item.percent / 100
                };
            })
        };
    }

    function bimMatchIsClear(percent, second, loaded) {
        // Locked translations need a clear lead over the runner-up.
        return loaded >= 8 && percent >= 62 && (percent - second) >= 8;
    }

    function rememberBimBank() {
        try {
            localStorage.setItem('sb-bim-pose-bank-v3', JSON.stringify(state.bimBank || {}));
        } catch (err) { /* storage can be full; matching still works this visit */ }
    }

    function ensureBimBank() {
        if (state.bimBankLoading) return;
        state.bimBankLoading = true;
        state.bimBank = state.bimBank || {};
        try {
            var saved = JSON.parse(localStorage.getItem('sb-bim-pose-bank-v3') || '{}');
            if (saved && typeof saved === 'object') state.bimBank = saved;
        } catch (err) { state.bimBank = {}; }
        var pending = BIM_SIGNS.filter(function (sign) {
            return !state.bimBank[sign.id] || !state.bimBank[sign.id].length;
        });
        var index = 0;
        function next() {
            if (index >= pending.length) {
                state.bimBankReady = true;
                rememberBimBank();
                if (boot.mode === 'translate' && !(state.signBuffer && state.signBuffer.length)) {
                    setAiStatus('ready', 'Ready');
                    setGuess('—', 'Hold a supported BIM sign', 0);
                }
                return;
            }
            if (document.body.getAttribute('data-page') !== 'translate') {
                setTimeout(next, 500);
                return;
            }
            var sign = pending[index];
            index += 1;
            posesFromSrc(sign.src, 12).then(function (frames) {
                if (frames && frames.length) {
                    state.bimBank[sign.id] = frames;
                    if (index % 5 === 0) rememberBimBank();
                }
            }).catch(function () { /* skip a film that cannot be read */ }).then(function () {
                setTimeout(next, 30);
            });
        }
        if (!pending.length) {
            state.bimBankReady = true;
            return;
        }
        next();
    }

    function rememberRecentSigns() {
        try {
            localStorage.setItem('sb-recent-signs', JSON.stringify((state.signBuffer || []).slice(-8)));
        } catch (err) { /* this browser may block storage */ }
    }

    function showSignCorrection(sign, confidence) {
        state.pendingCorrection = { id: sign.id, label: sign.label, confidence: confidence };
        var box = $('signCorrect');
        if (box) box.hidden = false;
        var fix = $('signFix');
        if (fix) fix.hidden = true;
    }

    function clearBimSignLock() {
        state.signLocked = '';
        state.signLockedLabel = '';
        state.signLockedScore = 0;
    }

    function commitBimSign(sign, confidence) {
        // Sign-to-text shows the latest word, not a growing phrase.
        var sameAsLast = state.bimLatched && state.bimLatched.id === sign.id;
        state.signBuffer = [{
            id: sign.id,
            label: sign.label,
            confidence: confidence
        }];
        state.signLocked = sign.id;
        state.signLockedLabel = sign.label;
        state.signLockedScore = confidence;
        state.signCommittedAt = now();
        state.signSequence = [];
        state.signStableId = '';
        state.signStableHits = 0;
        state.liveUnclear = false;
        state.bimStatus = '';
        state.lastRecognition = null;
        state.bimLatched = { id: sign.id, percent: Math.round(confidence * 100) };
        state.liveSentence = bimLine(sign);
        rememberRecentSigns();
        // Feed the same gloss/sentence path used by the live matcher.
        if (!commitBimGloss(sign.id, confidence)) {
            writeTranslateText(state.liveSentence || bimLine(sign), false);
            if (state.ttsOn && !sameAsLast) speak(state.liveSentence || sign.label);
        }
        renderSentence();
        setGuess(sign.label, 'Confidence ' + Math.round(confidence * 100) + '%', confidence);
        paintConfidence(confidence, []);
        setAiStatus('recognised', 'Recognised');
        showSignCorrection(sign, confidence);
    }

    function packLiveHands(landmarksList) {
        var packed = [];
        landmarksList.forEach(function (lm) {
            if (!lm || lm.length < 21) return;
            packed.push({
                hand: normLandmarks(lm),
                wrist: { x: lm[0].x, y: lm[0].y },
                x: lm[0].x
            });
        });
        packed.sort(function (a, b) { return a.x - b.x; });
        return packed;
    }

    function finishGestureAttempt() {
        state.signSequence = [];
        state.gestureMoved = false;
        state.stillSamples = 0;
        state.gestureCooldown = now() + 900;
    }

    function considerBimLive(landmarksList) {
        var packed = packLiveHands(landmarksList);
        if (!packed.length) return;
        var limits = thresholds();
        if (now() - (state.bimSampleAt || 0) < 70) return;
        state.bimSampleAt = now();
        var prev = state.signSequence && state.signSequence.length ? state.signSequence[state.signSequence.length - 1] : null;
        var step = 0;
        if (prev && prev.wrists && prev.wrists.length) {
            packed.forEach(function (item) {
                prev.wrists.forEach(function (before) {
                    var dx = before.x - item.wrist.x;
                    var dy = before.y - item.wrist.y;
                    step = Math.max(step, Math.sqrt(dx * dx + dy * dy));
                });
            });
        } else if (state.history && state.history.length >= 2) {
            var a = state.history[state.history.length - 2];
            var b = state.history[state.history.length - 1];
            var hx = a.x - b.x;
            var hy = a.y - b.y;
            step = Math.sqrt(hx * hx + hy * hy);
        }
        // A clear new movement starts the next word.
        if (state.signLocked && step > 0.014) {
            clearBimSignLock();
            state.signSequence = [];
            state.gestureMoved = true;
            state.stillSamples = 0;
            state.gestureCooldown = 0;
            state.bimStableId = '';
            state.bimStableHits = 0;
            prev = null;
        }
        if (state.signLocked) {
            // Still rank live so a changed handshape can unlock without a big swipe.
            if (state.bimBankReady && state.signSequence && state.signSequence.length >= 6) {
                var peek = rankBimWindow(state.signSequence);
                var peekBest = peek.matches && peek.matches[0];
                if (peekBest && peekBest.id && peekBest.id !== state.signLocked && peekBest.confidence >= 0.48) {
                    clearBimSignLock();
                    paintLiveTranslation(peekBest.sign.id || peekBest.id, peekBest.sign.label || peekBest.label, peekBest.confidence, true);
                    setAiStatus('detecting', 'Looking…');
                    // Fall through and keep collecting the new sign.
                } else {
                    setAiStatus('recognised', 'Recognised. Sign the next word.');
                    setGuess(state.signLockedLabel || '—', 'Move into the next sign', state.signLockedScore || 0);
                    return;
                }
            } else {
                setAiStatus('recognised', 'Recognised. Sign the next word.');
                setGuess(state.signLockedLabel || '—', 'Move into the next sign', state.signLockedScore || 0);
                return;
            }
        }
        if (step > 0.018) state.gestureCooldown = 0;
        if (state.gestureCooldown && now() < state.gestureCooldown && step < 0.018) return;
        state.signSequence = state.signSequence || [];
        state.signSequence.push({
            t: now(),
            hands: packed.map(function (item) { return item.hand; }),
            wrist: packed[0].wrist,
            wrists: packed.map(function (item) { return item.wrist; })
        });
        if (state.signSequence.length > 48) state.signSequence = state.signSequence.slice(-48);
        if (step > 0.015) {
            state.gestureMoved = true;
            state.stillSamples = 0;
        } else {
            state.stillSamples = (state.stillSamples || 0) + 1;
        }
        var finished = (state.gestureMoved && state.stillSamples >= 6 && state.signSequence.length >= 12)
            || (!state.gestureMoved && state.stillSamples >= 10 && state.signSequence.length >= 12)
            || (state.gestureMoved && state.signSequence.length >= 40);
        if (!state.bimBankReady) {
            setAiStatus('processing', 'Reading verified BIM films…');
            ensureBimBank();
            return;
        }
        var rankedLive = rankBimWindow(state.signSequence);
        var liveBest = rankedLive.matches && rankedLive.matches[0];
        var liveSecond = rankedLive.matches && rankedLive.matches[1];
        var liveLead = liveBest && liveSecond ? (liveBest.confidence - liveSecond.confidence) : 1;
        if (!finished) {
            // Soft preview only when the lead over #2 is already clear.
            if (liveBest && liveBest.confidence >= 0.50 && liveLead >= 0.08) {
                paintLiveTranslation(liveBest.sign.id || liveBest.id, liveBest.sign.label || liveBest.label, liveBest.confidence, true);
                setAiStatus('detecting', 'Looking…');
            } else {
                setAiStatus('detecting', state.gestureMoved ? 'Sign the word, then hold still' : 'Detecting');
                setGuess('—', state.gestureMoved ? 'Sign the word, then hold still' : 'Show a supported BIM sign', 0);
            }
            return;
        }
        setAiStatus('processing', 'Processing the sequence');
        var ranked = rankedLive;
        var best = liveBest;
        var second = liveSecond;
        if (!best || !ranked.loaded) {
            setAiStatus('processing', 'Reading verified BIM films…');
            setGuess('—', 'Reference films are still loading', 0);
            return;
        }
        var percent = Math.round(best.confidence * 100);
        var secondPct = second ? Math.round(second.confidence * 100) : 0;
        if (!bimMatchIsClear(percent, secondPct, ranked.loaded) || best.confidence < limits.low) {
            finishGestureAttempt();
            setAiStatus('miss', 'Not sure yet');
            if (best.confidence >= 0.48 && liveLead >= 0.06) {
                paintLiveTranslation(best.sign.id || best.id, best.sign.label || best.label, best.confidence, true);
                setGuess(best.sign.label || best.label || '—', 'Hold still a little longer', best.confidence);
            } else {
                setGuess('—', 'Not clear enough. Sign again, then hold still.', best.confidence);
            }
            paintConfidence(best.confidence, []);
            return;
        }
        finishGestureAttempt();
        commitBimSign(best.sign, best.confidence);
    }

    function submitPracticeRecord() {
        if (state.practiceRecording || !state.practiceTake || !state.practiceTake.length) return;
        var item = currentPractice();
        if (!state.practicePoses) {
            setPracticeHold('Still reading the filmed sign. Submit again in a moment.');
            return;
        }
        if (!state.practicePoses.length) {
            renderPracticeScore(0, ['This filmed sign could not be read.'], true);
            if ($('practiceResult')) $('practiceResult').textContent = 'Accuracy 0%';
            return;
        }
        var percent = scorePracticeTake(state.practiceTake, state.practicePoses);
        var limits = thresholds();
        var ranked = state.bimBankReady ? rankBimWindow(state.practiceTake) : null;
        var top = ranked && ranked.matches && ranked.matches[0];
        var sameSign = !top || top.id === item.id;
        var inaccurate = percent / 100 < limits.low || (top && top.id !== item.id && top.confidence < limits.low);
        state.practiceSubmitted = true;
        var tips = [];
        if (inaccurate) {
            tips.push('This falls on the inaccurate side.');
        } else {
            if (top && top.id !== item.id) tips.push('Closest supported sign: ' + top.label + ' — ' + Math.round(top.confidence * 100) + '%');
            if (ranked && ranked.matches) {
                ranked.matches.forEach(function (match) {
                    tips.push(match.label + ' — ' + Math.round(match.confidence * 100) + '%');
                });
            }
            if (percent / 100 >= limits.high && sameSign) tips.unshift('The recording matches this filmed sign.');
            else tips.unshift('Not confident. Sign the full movement again.');
        }
        renderPracticeScore(percent, tips, true, inaccurate ? 'inaccurate' : '');
        if ($('practiceResult')) {
            if (inaccurate) $('practiceResult').textContent = 'This falls on the inaccurate side.';
            else {
                var verdict = percent / 100 >= limits.high && sameSign ? 'Correct' : 'Not confident';
                var predicted = top ? top.label : item.label;
                $('practiceResult').textContent = 'Prediction: ' + predicted + '. Match to this film: ' + percent + '%. ' + verdict;
            }
        }
        if (percent / 100 >= limits.high && sameSign) {
            state.practiceDone = true;
            markLearned(item.id);
            state.practiceStreak = (state.practiceStreak || 0) + 1;
            try { localStorage.setItem('sb-streak', String(state.practiceStreak)); } catch (err) { /* ignore */ }
            paintStreak();
            var perfect = 'Accuracy ' + percent + '%';
            if ($('practiceScoreNote')) $('practiceScoreNote').textContent = perfect;
            if ($('practiceResult')) $('practiceResult').textContent = perfect;
            showFeedback(perfect);
            speak(item.label || 'Excellent');
        }
    }

    function gradeFilmedPractice(landmarksList) {
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        if (!landmarksList || !landmarksList.length) {
            setHandStatus(state.stream ? 'No hand detected' : 'Camera is off');
            return;
        }
        setHandStatus('Hand detected');
        drawFaceBox(ctx, overlay, landmarksList);
        landmarksList.forEach(function (lm, i) {
            drawHand(ctx, overlay, lm, i === 0 ? 'rgba(94,234,212,0.95)' : 'rgba(45,212,191,0.95)');
        });
        if (!state.practiceRecording) return;
        if (now() - state.practiceRecordStart > 12000) {
            stopPracticeRecord();
            return;
        }
        if (now() - (state.practiceSampleAt || 0) < 90) return;
        state.practiceSampleAt = now();
        var hands = [];
        landmarksList.forEach(function (lm) {
            if (lm && lm.length >= 21) hands.push(normLandmarks(lm));
        });
        if (!hands.length) return;
        var wrist = landmarksList[0][0];
        state.practiceTake.push({
            hands: hands,
            wrist: { x: wrist.x, y: wrist.y }
        });
    }

    function onPracticeHands(landmarksList) {
        var item = currentPractice();
        if (item.video) {
            gradeFilmedPractice(landmarksList);
            return;
        }
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        var target = item.id;
        if (!landmarksList || !landmarksList.length) {
            updatePracticeCues([], null, target);
            setGuess('—', 'No hand detected', 0);
            setHandStatus(state.stream ? 'No hand detected' : 'Camera is off');
            if ($('practiceResult')) $('practiceResult').textContent = 'No hand detected';
            renderPracticeScore(0, practiceTips([], 'hold', vocabById(target)), true);
            return;
        }
        setHandStatus('Hand detected');
        state.lastHandAt = now();
        drawFaceBox(ctx, overlay, landmarksList);
        landmarksList.forEach(function (lm, i) {
            drawHand(ctx, overlay, lm, i === 0 ? 'rgba(94,234,212,0.95)' : 'rgba(45,212,191,0.95)');
        });
        var wrist = landmarksList[0][0];
        state.history.push({ x: wrist.x, y: wrist.y, z: wrist.z || 0, t: now() });
        if (state.history.length > 14) state.history.shift();
        var motion = motionFromHistory(state.history);
        var ranked = classify(landmarksList, motion);
        updatePracticeCues(landmarksList, ranked, target);
        var vocab = vocabById(target);
        if (!vocab) {
            renderPracticeScore(0, ['This sign does not have a camera handshape yet, so there is no accuracy score.'], true);
            setGuess(currentPractice().label || target, 'No accuracy score for this sign', 0);
            if ($('practiceResult')) $('practiceResult').textContent = 'No accuracy score for this sign';
            return;
        }
        var tips = practiceTips(landmarksList, motion, vocab);
        var raw = Math.round(clamp(practiceTargetScore(ranked, target), 0, 1) * 100);
        var matched = !tips.length && raw >= 85;
        var percent = state.practiceDone || matched ? 100 : Math.min(raw, 99);
        if (!tips.length && !matched) tips = ['Make the handshape clearer and hold it for a moment.'];
        var liveBand = percent < 50 && !state.practiceDone ? 'inaccurate' : '';
        renderPracticeScore(percent, percent === 100 ? ['Hold that shape. Nothing else to change.'] : tips, true, liveBand);
        if (!ranked.length) return;
        setGuess(vocab ? titleCase(vocab.label) : target, liveBand ? 'This falls on the inaccurate side.' : ('Match score ' + percent + '%'), percent / 100);
        if ($('practiceResult')) {
            $('practiceResult').textContent = state.practiceDone || percent === 100
                ? 'Perfect! You got it!'
                : (liveBand ? 'This falls on the inaccurate side.' : ('Accuracy ' + percent + '%'));
        }
        if (state.practiceDone) return;
        if (percent >= 92) state.practiceMatch++;
        else state.practiceMatch = Math.max(0, state.practiceMatch - 1);
        if (state.practiceMatch >= 8) {
            state.practiceDone = true;
            markLearned(target);
            state.practiceStreak = (state.practiceStreak || 0) + 1;
            try { localStorage.setItem('sb-streak', String(state.practiceStreak)); } catch (err) { /* ignore */ }
            renderPracticeScore(100, ['Hold that shape. This one matches the practice model.'], true);
            if ($('practiceResult')) $('practiceResult').textContent = 'Perfect! You got it!';
            showFeedback('Perfect! You got it!');
            speak(vocab ? vocab.speak : 'Excellent');
            if (!state.practicePick) setTimeout(function () { advancePractice(true); }, 2200);
        }
    }

    async function createHands() {
        if (state.hands) return state.hands;
        if (typeof Hands === 'undefined') {
            throw new Error('Hand tracking library failed to load.');
        }
        var hands = new Hands({
            locateFile: function (file) {
                return 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/' + file;
            }
        });
        hands.setOptions({
            maxNumHands: 2,
            modelComplexity: 1,
            minDetectionConfidence: 0.65,
            minTrackingConfidence: 0.55
        });
        if (typeof hands.initialize === 'function') {
            await hands.initialize();
        }
        state.hands = hands;
        return hands;
    }

    function cameraErrorMessage(err) {
        var name = err && err.name;
        if (!window.isSecureContext) {
            return 'Open http://127.0.0.1:8080 in Chrome or Safari. This address cannot use the camera.';
        }
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            return 'Camera access was denied. Please allow camera access in your browser settings.';
        }
        if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            return 'No camera was found. Connect a camera, then start it again.';
        }
        if (name === 'NotReadableError' || name === 'TrackStartError') {
            return 'The camera is already in use by another app. Close that app and press the button again.';
        }
        return (err && err.message) || 'Could not open the camera.';
    }

    function requestCameraNow() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            return Promise.reject(new Error('This browser cannot open a camera. Try Chrome or Safari.'));
        }
        if (!window.isSecureContext) {
            return Promise.reject(new Error('Open http://127.0.0.1:8080 in Chrome or Safari. This address cannot use the camera.'));
        }
        var attempts = [
            { video: { facingMode: state.facingMode || 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
            { video: { facingMode: state.facingMode || 'user' }, audio: false },
            { video: true, audio: false }
        ];
        function tryAt(index) {
            return navigator.mediaDevices.getUserMedia(attempts[index]).catch(function (err) {
                var blocked = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
                if (!blocked && index + 1 < attempts.length) return tryAt(index + 1);
                throw err;
            });
        }
        return tryAt(0);
    }

    function showCameraMessage(text) {
        var off = $('cameraOff');
        if (!off) return;
        off.textContent = text;
        off.classList.add('show');
    }

    function hideCameraMessage() {
        var off = $('cameraOff');
        if (off) off.classList.remove('show');
    }

    async function startCamera(videoEl, overlayEl, idleEl, liveEl, onLandmarks, streamPromise) {
        if (!videoEl) throw new Error('Camera view is missing.');
        if (!streamPromise) streamPromise = requestCameraNow();
        var stream;
        try {
            stream = await streamPromise;
        } catch (err) {
            throw new Error(cameraErrorMessage(err));
        }
        if (!state.userWantsCamera) {
            stream.getTracks().forEach(function (track) { track.stop(); });
            return false;
        }
        if (state.stream && state.stream !== stream) {
            state.stream.getTracks().forEach(function (track) { track.stop(); });
        }
        state.stream = stream;
        state.cameraStarting = false;
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.srcObject = stream;
        try { await videoEl.play(); } catch (playErr) { /* preview can still attach */ }
        if (idleEl) idleEl.classList.add('hidden');
        if (liveEl) liveEl.classList.add('on');
        hideCameraMessage();
        if ($('liveDot')) $('liveDot').classList.add('on');
        setCamIcon(true);
        var stage = $('cameraStage');
        if (stage) {
            stage.classList.add('is-starting');
            setTimeout(function () { stage.classList.remove('is-starting'); }, 500);
        }

        try {
            var hands = await createHands();
            if (!state.userWantsCamera || state.stream !== stream) return true;
            state.running = true;
            var loop = async function () {
                if (!state.running || state.stream !== stream) return;
                if (videoEl.readyState >= 2) {
                    try {
                        var results = await captureHands(videoEl);
                        var labels = ((results && results.multiHandedness) || []).map(function (item) {
                            if (item && item.label) return item.label;
                            var row = item && item.classification && item.classification[0];
                            return row && row.label ? row.label : '';
                        });
                        if (onLandmarks && state.running && state.stream === stream) {
                            onLandmarks((results && results.multiHandLandmarks) || [], labels);
                        }
                    } catch (e) { /* ignore frame errors */ }
                }
                if (state.running && state.stream === stream) state.raf = requestAnimationFrame(loop);
            };
            loop();
        } catch (trackErr) {
            toast((trackErr && trackErr.message) || 'The camera is on, but hand tracking did not start.');
        }
        return true;
    }

    function cancelUnclear() {
        clearTimeout(state.unclearTimer);
        state.unclearTimer = null;
    }

    function showUnclearMessage() {
        state.liveUnclear = true;
        state.liveSentence = "Can't detect sign language.";
        renderSentence();
        setGuess('—', "Can't detect sign language.", 0);
        paintConfidence(null, null);
    }

    function noteUnclearSign() {
        if (state.liveSentence && !state.liveUnclear) return;
        if (state.liveUnclear || state.unclearTimer) return;
        state.unclearTimer = setTimeout(function () {
            state.unclearTimer = null;
            if (now() - state.lastHandAt > 800) return;
            if (state.liveSentence && !state.liveUnclear) return;
            showUnclearMessage();
        }, 1200);
    }

    function showLiveSentence(text) {
        state.liveUnclear = false;
        state.liveSentence = text;
        state.lastCaption = text;
        renderSentence();
        setGuess(text, 'Live translation', 0);
        scheduleHistory(text);
    }

    function historyItems() {
        try { return JSON.parse(localStorage.getItem('sb-history') || '[]'); }
        catch (err) { return []; }
    }

    function rememberHistory(item) {
        var items = historyItems().filter(function (row) { return row.translation !== item.translation; });
        items.unshift(item);
        localStorage.setItem('sb-history', JSON.stringify(items.slice(0, 20)));
    }

    function scheduleHistory(text) {
        if (!text || state.liveUnclear || text === "Can't detect sign language.") return;
        clearTimeout(state.historyTimer);
        state.historyTimer = setTimeout(function () { saveHistoryItem(text); }, 1200);
    }

    function saveHistoryItem(text) {
        if (!text) return;
        var existing = historyItems()[0];
        if (existing && existing.translation === text) return;
        var guess = $('liveGuess') ? $('liveGuess').textContent : 'Sign';
        var item = {
            userId: dbUser(),
            signs: guess && guess !== '—' ? [guess] : [],
            translation: text,
            language: outputLangId(),
            confidence: typeof state.lastConf === 'number' ? state.lastConf : null,
            createdAt: Date.now()
        };
        rememberHistory(item);
        renderHistory(historyItems());
        dbRequest('/api/history', 'POST', item).then(function () { loadHistory(); }).catch(function () {});
    }

    function renderHistory(items) {
        var list = $('historyList');
        var empty = $('historyEmpty');
        if (!list) return;
        list.innerHTML = '';
        if (!items.length) {
            if (empty) empty.hidden = false;
            return;
        }
        if (empty) empty.hidden = true;
        items.slice(0, 8).forEach(function (item) {
            var li = document.createElement('li');
            var title = document.createElement('strong');
            title.textContent = (item.signs && item.signs[0]) || 'Sign';
            var line = document.createElement('p');
            var lang = outputLang();
            line.textContent = (item.language || 'en').toUpperCase() + ' · ' + item.translation;
            void lang;
            var row = document.createElement('div');
            row.className = 'sb-tool-row';
            [['Copy', function () { copyText(item.translation); }], ['Listen', function () { speakNow(item.translation); }], ['Delete', function () { deleteHistory(item); }]].forEach(function (pair) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'sb-tool';
                btn.textContent = pair[0];
                btn.addEventListener('click', pair[1]);
                row.appendChild(btn);
            });
            li.appendChild(title);
            li.appendChild(line);
            li.appendChild(row);
            list.appendChild(li);
        });
    }

    function loadHistory() {
        dbRequest('/api/history?user=' + encodeURIComponent(dbUser())).then(function (data) {
            var items = (data && data.items) || [];
            items.forEach(function (item) {
                if (typeof item.signs === 'string') {
                    try { item.signs = JSON.parse(item.signs); } catch (err) { item.signs = []; }
                }
            });
            if (items.length) localStorage.setItem('sb-history', JSON.stringify(items.slice(0, 20)));
            renderHistory(items.length ? items : historyItems());
        }).catch(function () { renderHistory(historyItems()); });
    }

    function deleteHistory(item) {
        var items = historyItems().filter(function (row) { return row.createdAt !== item.createdAt; });
        localStorage.setItem('sb-history', JSON.stringify(items));
        renderHistory(items);
        if (item.id) dbRequest('/api/history/' + item.id, 'DELETE').catch(function () {});
    }

    function copyText(text) {
        if (!text) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast('Copied'); }).catch(function () { toast(text); });
            return;
        }
        toast(text);
    }

    function speakNow(text) {
        if (!text || !window.speechSynthesis) return;
        if (!soundAllowed()) {
            toast('The microphone is off. Turn it on to hear the translation.');
            return;
        }
        speak(text);
    }

    function pauseSpeaking() {
        if (window.speechSynthesis && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            window.speechSynthesis.pause();
        }
    }

    function resumeSpeaking() {
        if (window.speechSynthesis && window.speechSynthesis.paused) window.speechSynthesis.resume();
    }

    function stopSpeaking() {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
    }

    function currentLine() {
        var edit = $('sentenceEdit');
        if (edit && edit.getAttribute('data-dirty') === 'true') return edit.value.trim();
        if (state.liveUnclear) return "Can't detect sign language.";
        var live = state.liveSentence ? glossLive(state.liveSentence) : '';
        return live || recognizedText() || expandSentence(state.committed) || '';
    }

    function paintConfidence(value, alternatives) {
        var note = $('confNote');
        var list = $('altList');
        var band = confidenceBand(value);
        state.lastConf = typeof value === 'number' ? value : null;
        if (note) {
            note.hidden = band.level === 'none';
            note.textContent = band.label;
            note.setAttribute('data-level', band.level);
        }
        if ($('confBar')) $('confBar').setAttribute('data-level', band.level || 'none');
        if (!list) return;
        list.innerHTML = '';
        if (!alternatives || !alternatives.length) {
            list.hidden = true;
            return;
        }
        list.hidden = false;
        alternatives.forEach(function (alt) {
            var li = document.createElement('li');
            var pct = typeof alt.confidence === 'number' ? Math.round(alt.confidence * 100) + '%' : '';
            li.textContent = (alt.label || alt.id) + (pct ? ' — ' + pct : '');
            list.appendChild(li);
        });
    }

    function stopLiveSign() {
        stopAllBimLive();
        cancelUnclear();
        state.liveUnclear = false;
        state.liveSentence = '';
        renderSentence();
        var recorder = state.liveRecorder;
        state.liveRecorder = null;
        state.liveStream = null;
        if (recorder && recorder.state !== 'inactive') {
            try { recorder.stop(); } catch (err) { /* recorder already ended */ }
        }
        var socket = state.liveSocket;
        state.liveSocket = null;
        if (socket) {
            try {
                if (socket.readyState === 1) socket.send('DONE');
                socket.close();
            } catch (err) { /* socket already closed */ }
        }
    }

    function bimCloudEnabled() {
        var status = state.recognitionStatus;
        // Roboflow hosted classify is the reliable live engine right now.
        // (Local LSTM stays available but is not required to enable cloud.)
        return !!(status && ((status.model && status.version && status.engine !== 'local') || status.configured || status.demoMode));
    }

    function stopBimCloudLive() {
        if (state.bimCloudTimer) {
            clearInterval(state.bimCloudTimer);
            state.bimCloudTimer = 0;
        }
        state.cloudFallback = false;
        state.liveFrameDirty = false;
        state.liveRecognizeBusy = false;
        if (state.liveRecognizeAbort) {
            try { state.liveRecognizeAbort.abort(); } catch (err) { /* ignore */ }
            state.liveRecognizeAbort = null;
        }
    }

    function stopAllBimLive() {
        stopYoloLive();
        stopBimLstmLive();
        stopBimCloudLive();
        stopBimMatchLive();
        stopHandFuseLive();
        stopRfHandLive();
        stopCnnHandLive();
    }

    function handFuseEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.handFuse && status.handFuse.loaded);
    }

    function stopHandFuseLive() {
        if (state.handFuseTimer) {
            clearInterval(state.handFuseTimer);
            state.handFuseTimer = 0;
        }
        state.handFuseBusy = false;
        var ws = state.handFuseSocket;
        state.handFuseSocket = null;
        if (ws) {
            try { ws.close(); } catch (err) { /* already closed */ }
        }
    }

    function startHandFuseLive() {
        // Fused RF + CNN with confidence + majority vote for stable letters.
        if (!handFuseEnabled() || !state.stream || boot.mode !== 'translate') return;
        var existing = state.handFuseSocket;
        if (existing && (existing.readyState === 0 || existing.readyState === 1)) return;

        stopBimMatchLive();
        stopBimCloudLive();
        stopBimLstmLive();
        stopRfHandLive();
        stopCnnHandLive();
        if ($('camHelp')) {
            $('camHelp').textContent =
                'ASL A–Z fingerspelling: hold a letter still (draw J and Z in the air). Text locks when the vote is stable.';
        }

        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/hand-detect');
        state.handFuseSocket = ws;
        state.handFuseBusy = false;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var sentAt = 0;

        function pump() {
            if (ws.readyState !== 1) return;
            var t = now();
            if (state.handFuseBusy && t - sentAt < 1800) return;
            if (t - sentAt < 45) return;
            var video = $('sbVideo');
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (!video || video.readyState < 2 || !video.videoWidth) return;
            var w = 640;
            var h = Math.round(w * video.videoHeight / video.videoWidth);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            state.rfFrameWidth = w;
            state.rfFrameHeight = h;
            ctx.drawImage(video, 0, 0, w, h);
            var data = canvas.toDataURL('image/jpeg', 0.9).split(',')[1] || '';
            if (!data) return;
            sentAt = t;
            state.handFuseBusy = true;
            try {
                ws.send(JSON.stringify({ type: 'frame', data: data, t: Math.round(t) }));
            } catch (err) {
                state.handFuseBusy = false;
            }
        }

        ws.onopen = function () {
            state.handFuseTimer = setInterval(pump, 40);
            pump();
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'error') {
                state.handFuseBusy = false;
                if (state.recognitionStatus && state.recognitionStatus.handFuse) {
                    state.recognitionStatus.handFuse.loaded = false;
                }
                stopHandFuseLive();
                if (rfHandEnabled()) startRfHandLive();
                else if (cnnHandEnabled()) startCnnHandLive();
                return;
            }
            if (msg.type !== 'prediction') return;
            state.handFuseBusy = false;
            if (msg.no_hands || !msg.smoothed || !msg.smoothed.sign) {
                drawRfTutorialOverlay(msg.no_hands ? null : msg.box, '');
                return;
            }
            var letter = String(msg.smoothed.sign || '').trim().toUpperCase();
            var conf = typeof msg.smoothed.confidence === 'number' ? msg.smoothed.confidence : 1;
            if (!letter) return;
            drawRfTutorialOverlay(msg.box, letter);
            paintLiveTranslation(letter, letter, conf, false);
            setMatchHelp(letter);
            setAiStatus('recognised', letter);
            setGuess(letter, Math.round(conf * 100) + '%', conf);
        };
        ws.onclose = function () {
            if (state.handFuseTimer) {
                clearInterval(state.handFuseTimer);
                state.handFuseTimer = 0;
            }
            if (state.handFuseSocket !== ws) return;
            state.handFuseSocket = null;
            state.handFuseBusy = false;
            if (state.stream && boot.mode === 'translate' && handFuseEnabled()) {
                setTimeout(function () {
                    if (state.stream && !state.handFuseSocket && handFuseEnabled()) startHandFuseLive();
                }, 1200);
            }
        };
    }

    function cnnHandEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.cnnHand && status.cnnHand.loaded);
    }

    function stopCnnHandLive() {
        if (state.cnnHandTimer) {
            clearInterval(state.cnnHandTimer);
            state.cnnHandTimer = 0;
        }
        state.cnnHandBusy = false;
        var ws = state.cnnHandSocket;
        state.cnnHandSocket = null;
        if (ws) {
            try { ws.close(); } catch (err) { /* already closed */ }
        }
    }

    function startCnnHandLive() {
        // Video path: MediaPipe crop hand → Keras CNN → letter every frame.
        // https://youtu.be/ccNBdV9ppuA
        if (!cnnHandEnabled() || !state.stream || boot.mode !== 'translate') return;
        var existing = state.cnnHandSocket;
        if (existing && (existing.readyState === 0 || existing.readyState === 1)) return;

        stopBimMatchLive();
        stopBimCloudLive();
        stopBimLstmLive();
        stopHandFuseLive();
        stopRfHandLive();
        if ($('camHelp')) {
            $('camHelp').textContent =
                'CNN detector on: show one hand. Hold still until the letter locks in.';
        }

        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/cnn-detect');
        state.cnnHandSocket = ws;
        state.cnnHandBusy = false;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var sentAt = 0;

        function pump() {
            if (ws.readyState !== 1) return;
            var t = now();
            if (state.cnnHandBusy && t - sentAt < 1800) return;
            if (t - sentAt < 50) return;
            var video = $('sbVideo');
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (!video || video.readyState < 2 || !video.videoWidth) return;
            var w = 640;
            var h = Math.round(w * video.videoHeight / video.videoWidth);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            state.rfFrameWidth = w;
            state.rfFrameHeight = h;
            ctx.drawImage(video, 0, 0, w, h);
            var data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1] || '';
            if (!data) return;
            sentAt = t;
            state.cnnHandBusy = true;
            try {
                ws.send(JSON.stringify({ type: 'frame', data: data, t: Math.round(t) }));
            } catch (err) {
                state.cnnHandBusy = false;
            }
        }

        ws.onopen = function () {
            state.cnnHandTimer = setInterval(pump, 45);
            pump();
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'error') {
                state.cnnHandBusy = false;
                if (state.recognitionStatus && state.recognitionStatus.cnnHand) {
                    state.recognitionStatus.cnnHand.loaded = false;
                }
                stopCnnHandLive();
                if (rfHandEnabled()) startRfHandLive();
                return;
            }
            if (msg.type !== 'prediction') return;
            state.cnnHandBusy = false;
            if (msg.no_hands || !msg.smoothed || !msg.smoothed.sign) {
                drawRfTutorialOverlay(null, '');
                return;
            }
            var letter = String(msg.smoothed.sign || '').trim().toUpperCase();
            var conf = typeof msg.smoothed.confidence === 'number' ? msg.smoothed.confidence : 1;
            if (!letter) return;
            drawRfTutorialOverlay(msg.box, letter);
            paintLiveTranslation(letter, letter, conf, false);
            setMatchHelp(letter);
            setAiStatus('recognised', letter);
            setGuess(letter, Math.round(conf * 100) + '%', conf);
        };
        ws.onclose = function () {
            if (state.cnnHandTimer) {
                clearInterval(state.cnnHandTimer);
                state.cnnHandTimer = 0;
            }
            if (state.cnnHandSocket !== ws) return;
            state.cnnHandSocket = null;
            state.cnnHandBusy = false;
            if (state.stream && boot.mode === 'translate' && cnnHandEnabled()) {
                setTimeout(function () {
                    if (state.stream && !state.cnnHandSocket && cnnHandEnabled()) startCnnHandLive();
                }, 1200);
            }
        };
    }

    function rfHandEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.rfHand && status.rfHand.loaded);
    }

    function stopRfHandLive() {
        if (state.rfHandTimer) {
            clearInterval(state.rfHandTimer);
            state.rfHandTimer = 0;
        }
        state.rfHandBusy = false;
        state.rfHandStreak = null;
        var ws = state.rfHandSocket;
        state.rfHandSocket = null;
        if (ws) {
            try { ws.close(); } catch (err) { /* already closed */ }
        }
    }

    function drawRfTutorialOverlay(box, label) {
        var overlay = $('sbOverlay');
        var video = $('sbVideo');
        if (!overlay || !video) return;
        var width = overlay.clientWidth || video.clientWidth || 640;
        var height = overlay.clientHeight || video.clientHeight || 480;
        overlay.width = width;
        overlay.height = height;
        var ctx = overlay.getContext('2d');
        ctx.clearRect(0, 0, width, height);
        if (!box) return;
        // Server box is in the sent JPEG pixel space; map into the on-screen overlay.
        var srcW = state.rfFrameWidth || width;
        var srcH = state.rfFrameHeight || height;
        var x1 = Math.round((box.x1 / srcW) * width);
        var y1 = Math.round((box.y1 / srcH) * height);
        var x2 = Math.round((box.x2 / srcW) * width);
        var y2 = Math.round((box.y2 / srcH) * height);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.strokeRect(x1, y1, Math.max(8, x2 - x1), Math.max(8, y2 - y1));
        if (label) {
            ctx.fillStyle = '#000';
            ctx.font = '700 28px Figtree, sans-serif';
            ctx.fillText(String(label), x1, Math.max(28, y1 - 10));
        }
    }

    function startRfHandLive() {
        // Exact YouTube tutorial live path: MediaPipe landmarks → Random Forest → label every frame.
        if (!rfHandEnabled() || !state.stream || boot.mode !== 'translate') return;
        var existing = state.rfHandSocket;
        if (existing && (existing.readyState === 0 || existing.readyState === 1)) return;

        stopBimMatchLive();
        stopBimCloudLive();
        stopBimLstmLive();
        stopHandFuseLive();
        stopCnnHandLive();
        if ($('camHelp')) {
            $('camHelp').textContent =
                'Tutorial detector on: show one hand. Hold still until the letter locks in.';
        }

        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/rf-detect');
        state.rfHandSocket = ws;
        state.rfHandBusy = false;
        state.rfHandStreak = null;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var sentAt = 0;

        function pump() {
            if (ws.readyState !== 1) return;
            var t = now();
            // Tutorial loops every frame; keep this near real-time.
            if (state.rfHandBusy && t - sentAt < 1500) return;
            if (t - sentAt < 40) return;
            var video = $('sbVideo');
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (!video || video.readyState < 2 || !video.videoWidth) return;
            var w = 640;
            var h = Math.round(w * video.videoHeight / video.videoWidth);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            state.rfFrameWidth = w;
            state.rfFrameHeight = h;
            ctx.drawImage(video, 0, 0, w, h);
            var data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1] || '';
            if (!data) return;
            sentAt = t;
            state.rfHandBusy = true;
            try {
                ws.send(JSON.stringify({ type: 'frame', data: data, t: Math.round(t) }));
            } catch (err) {
                state.rfHandBusy = false;
            }
        }

        ws.onopen = function () {
            state.rfHandTimer = setInterval(pump, 35);
            pump();
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'error') {
                state.rfHandBusy = false;
                if (state.recognitionStatus && state.recognitionStatus.rfHand) {
                    state.recognitionStatus.rfHand.loaded = false;
                }
                stopRfHandLive();
                return;
            }
            if (msg.type !== 'prediction') return;
            state.rfHandBusy = false;
            if (msg.no_hands || !msg.smoothed || !msg.smoothed.sign) {
                drawRfTutorialOverlay(null, '');
                return;
            }
            // Tutorial: model.predict(...) → putText(predicted_character) every frame.
            var letter = String(msg.smoothed.sign || '').trim().toUpperCase();
            var conf = typeof msg.smoothed.confidence === 'number' ? msg.smoothed.confidence : 1;
            if (!letter) return;
            drawRfTutorialOverlay(msg.box, letter);
            paintLiveTranslation(letter, letter, conf, false);
            setMatchHelp(letter);
            setAiStatus('recognised', letter);
            setGuess(letter, Math.round(conf * 100) + '%', conf);
        };
        ws.onclose = function () {
            if (state.rfHandTimer) {
                clearInterval(state.rfHandTimer);
                state.rfHandTimer = 0;
            }
            if (state.rfHandSocket !== ws) return;
            state.rfHandSocket = null;
            state.rfHandBusy = false;
            if (state.stream && boot.mode === 'translate' && rfHandEnabled()) {
                setTimeout(function () {
                    if (state.stream && !state.rfHandSocket && rfHandEnabled()) startRfHandLive();
                }, 1200);
            }
        };
    }

    function yoloEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.yoloV5 && status.yoloV5.loaded);
    }

    function stopYoloLive() {
        if (state.yoloTimer) {
            clearInterval(state.yoloTimer);
            state.yoloTimer = 0;
        }
        state.yoloBusy = false;
        var ws = state.yoloSocket;
        state.yoloSocket = null;
        if (ws) {
            try { ws.close(); } catch (err) { /* already closed */ }
        }
        clearYoloBoxes();
    }

    function clearYoloBoxes() {
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
    }

    function drawYoloBoxes(boxes) {
        var overlay = $('sbOverlay');
        if (!overlay) return;
        var ctx = overlay.getContext('2d');
        overlay.width = overlay.clientWidth;
        overlay.height = overlay.clientHeight;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        if (!boxes || !boxes.length) return;
        boxes.forEach(function (box) {
            var w = Math.max(8, (box.w || 0) * overlay.width);
            var h = Math.max(8, (box.h || 0) * overlay.height);
            var x = (1 - (box.x || 0) - (box.w || 0)) * overlay.width;
            var y = (box.y || 0) * overlay.height;
            ctx.strokeStyle = 'rgba(45, 212, 191, 0.95)';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, w, h);
            var title = (box.label || box.sign || '') +
                (box.confidence ? ('  ' + Math.round(box.confidence * 100) + '%') : '');
            ctx.font = '700 15px Figtree, sans-serif';
            var tw = ctx.measureText(title).width + 16;
            ctx.fillStyle = 'rgba(2, 8, 12, 0.82)';
            ctx.fillRect(x, Math.max(0, y - 26), tw, 24);
            ctx.fillStyle = '#99f6e4';
            ctx.fillText(title, x + 8, Math.max(16, y - 8));
        });
    }

    function startYoloLive() {
        var existing = state.yoloSocket;
        if (existing && (existing.readyState === 0 || existing.readyState === 1)) return;
        stopBimMatchLive();
        stopBimCloudLive();
        stopBimLstmLive();
        state.bimGlossSequence = [];
        state.bimSentence = '';
        if ($('bimGlossChips')) {
            $('bimGlossChips').textContent = 'Waiting for signs…';
            $('bimGlossChips').classList.add('is-empty');
        }
        if ($('camHelp')) {
            $('camHelp').textContent = 'Hold the sign in frame. YOLOv5 draws a box when it recognises it.';
        }
        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/yolo-detect');
        state.yoloSocket = ws;
        state.yoloBusy = false;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var sentAt = 0;

        function pump() {
            if (ws.readyState !== 1) return;
            var t = now();
            if (state.yoloBusy && t - sentAt < 4000) return;
            if (t - sentAt < 110) return;
            var video = $('sbVideo');
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (!video || video.readyState < 2 || !video.videoWidth) return;
            var w = 640;
            var h = Math.round(w * video.videoHeight / video.videoWidth);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            ctx.drawImage(video, 0, 0, w, h);
            var data = canvas.toDataURL('image/jpeg', 0.72).split(',')[1] || '';
            if (!data) return;
            sentAt = t;
            state.yoloBusy = true;
            try {
                ws.send(JSON.stringify({ type: 'frame', data: data, t: Math.round(t) }));
            } catch (err) {
                state.yoloBusy = false;
            }
        }

        ws.onopen = function () {
            state.yoloTimer = setInterval(pump, 40);
            pump();
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'error') {
                state.yoloBusy = false;
                if (state.recognitionStatus && state.recognitionStatus.yoloV5) {
                    state.recognitionStatus.yoloV5.loaded = false;
                }
                stopYoloLive();
                if (state.stream) startLiveSign(state.stream);
                return;
            }
            if (msg.type !== 'prediction') return;
            state.yoloBusy = false;
            drawYoloBoxes(msg.boxes || []);
            if (msg.smoothed && msg.smoothed.sign) {
                commitBimMatch(msg.smoothed);
                return;
            }
            if (msg.no_hands) {
                if ($('camHelp') && !state.liveSentence) {
                    $('camHelp').textContent = 'Show the sign clearly in the camera.';
                }
            } else if (msg.boxes && msg.boxes[0] && $('camHelp')) {
                $('camHelp').textContent = 'Looking: ' + (msg.boxes[0].label || msg.boxes[0].sign) +
                    ' — hold still until it locks.';
            }
        };
        ws.onclose = function () {
            if (state.yoloTimer) {
                clearInterval(state.yoloTimer);
                state.yoloTimer = 0;
            }
            if (state.yoloSocket !== ws) return;
            state.yoloSocket = null;
            state.yoloBusy = false;
            if (state.stream && boot.mode === 'translate') {
                setTimeout(function () {
                    if (state.stream && !state.yoloSocket && yoloEnabled()) startYoloLive();
                }, 1500);
            }
        };
    }

    function bimMatchEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.bimMatch && status.bimMatch.loaded);
    }

    function stopBimMatchLive() {
        if (state.bimMatchTimer) {
            clearInterval(state.bimMatchTimer);
            state.bimMatchTimer = 0;
        }
        state.bimMatchBusy = false;
        var ws = state.bimMatchSocket;
        state.bimMatchSocket = null;
        state.bimLook = [];
        state.bimLookNoHands = true;
        if (ws) {
            try { ws.close(); } catch (err) { /* already closed */ }
        }
    }

    function setMatchHelp(text) {
        var help = $('camHelp');
        if (help && boot.mode === 'translate' && help.textContent !== text) help.textContent = text;
    }

    function paintLiveTranslation(prediction, label, confidence, soft) {
        var key = glossSnake(prediction || label || '');
        var safeLabel = label || CLOUD_LABELS[key] || key || '—';
        var conf = typeof confidence === 'number' ? confidence : 0.4;
        var glossId = glossIdFromPrediction(key);
        var line = localizePrediction(key, outputLangId()) ||
            glossOf(glossId, outputLangId()) ||
            glossLive(safeLabel) ||
            safeLabel;
        if (!line || line === '—') return '';
        var prevKey = state.lastRecognition && glossSnake(state.lastRecognition.prediction);
        var switched = !!(key && prevKey && key !== prevKey);
        state.lastConfirmAt = now();
        state.liveUnclear = !!soft;
        // When the handshape changes, replace the old locked word immediately.
        if (switched || !(state.bimGlossSequence && state.bimGlossSequence.length)) {
            if (glossId) {
                state.bimGlossSequence = [glossId];
                state.bimSentence = line;
                state.bimGlossLastAt = now();
            }
            state.signLocked = glossId || '';
            state.signLockedLabel = safeLabel;
            state.signLockedScore = conf;
            state.bimLatched = glossId ? { id: glossId, percent: Math.round(conf * 100) } : null;
        }
        state.lastRecognition = {
            success: true,
            prediction: key,
            label: safeLabel,
            confidence: conf,
            translatedText: line,
            language: outputLangId(),
            knownVocabulary: true,
            soft: !!soft
        };
        writeTranslateText(line, !!soft);
        if ($('bimGlossChips')) {
            $('bimGlossChips').textContent = safeLabel;
            $('bimGlossChips').classList.remove('is-empty');
        }
        if ($('resultCard')) $('resultCard').hidden = false;
        if ($('resultKicker')) $('resultKicker').textContent = soft ? (switched ? 'Sign changed' : 'Possible sign') : 'Sign recognized';
        if ($('resultWord')) $('resultWord').textContent = String(safeLabel).toUpperCase();
        if ($('resultTranslation')) $('resultTranslation').textContent = '"' + line + '"';
        if ($('resultConf')) $('resultConf').textContent = 'Confidence: ' + Math.round(conf * 100) + '%';
        setGuess(safeLabel, (soft ? (switched ? 'Changed · ' : 'Looking… ') : '') + Math.round(conf * 100) + '%', conf);
        setMatchHelp((soft ? (switched ? 'Changed: ' : 'Looking: ') : 'Live: ') + line +
            (soft ? ' — hold still to lock.' : ''));
        return line;
    }

    function commitBimMatch(hit) {
        var key = glossSnake(hit.sign);
        var label = hit.label || CLOUD_LABELS[key] || hit.sign;
        var conf = typeof hit.confidence === 'number' ? hit.confidence : 0.5;
        var prev = state.lastRecognition && glossSnake(state.lastRecognition.prediction);
        // A changed sign replaces the previous word instead of keeping the old text.
        if (prev && prev !== key) {
            state.bimGlossSequence = [];
            state.bimSentence = '';
        }
        paintLiveTranslation(key, label, conf, false);
        applyRecognition({
            success: true,
            prediction: key,
            label: label,
            confidence: conf,
            knownVocabulary: true
        }, { silent: true, matcher: true });
        commitBimGloss(key, hit.confidence);
    }

    var CLOUD_FALLBACK_QUIET_MS = 3500;
    var CLOUD_FALLBACK_MIN_CONF = 0.68;
    var CLOUD_LIVE_MIN_CONF = 0.62;
    var CLOUD_STREAK_NEEDED = 3;
    var MATCH_CONFIRM_MAX_DIST = 2.0;
    var STALE_TRANSLATION_MS = 8000;

    function watchStaleTranslation() {
        if (state.staleTimer) return;
        state.staleTimer = setInterval(function () {
            if (!state.lastConfirmAt || !state.stream) return;
            if (now() - state.lastConfirmAt < STALE_TRANSLATION_MS) return;
            state.lastConfirmAt = 0;
            state.cloudStreak = null;
            state.bimGlossSequence = [];
            state.bimSentence = '';
            state.bimLatched = null;
            writeTranslateText('', false);
            clearRecognition();
            if ($('bimGlossChips')) {
                $('bimGlossChips').textContent = 'Waiting for signs…';
                $('bimGlossChips').classList.add('is-empty');
            }
            if ($('camHelp')) $('camHelp').textContent = 'Show the next sign. The translation appears once it is clear.';
        }, 500);
    }


    function matcherAgreesWithCloud(prediction) {
        var want = glossIdFromPrediction(prediction);
        var look = state.bimLook || [];
        if (!want || state.bimLookNoHands || !look.length) return false;
        var i;
        for (i = 0; i < Math.min(2, look.length); i++) {
            var dist = typeof look[i].distance === 'number' ? look[i].distance : 99;
            if (dist <= MATCH_CONFIRM_MAX_DIST && glossIdFromPrediction(look[i].sign) === want) {
                return true;
            }
        }
        return false;
    }

    function startBimCloudFallback() {
        if (state.bimCloudTimer || !bimCloudEnabled() || !state.stream || boot.mode !== 'translate') return;
        state.cloudFallback = true;
        state.bimCloudTimer = setInterval(function () {
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (now() - (state.bimGlossLastAt || 0) < CLOUD_FALLBACK_QUIET_MS) return;
            if (state.bimLookNoHands || !(state.bimLook && state.bimLook.length)) return;
            state.liveFrameDirty = true;
            pumpLiveRecognize();
        }, 700);
    }

    function startBimMatchLive() {
        var existing = state.bimMatchSocket;
        if (existing && (existing.readyState === 0 || existing.readyState === 1)) return;
        stopBimLstmLive();
        startBimCloudFallback();
        // Keep any already-shown translation across socket reconnects.
        if (!state.bimGlossSequence) state.bimGlossSequence = [];
        if (!state.liveSentence) {
            if ($('bimGlossChips') && !(state.bimGlossSequence && state.bimGlossSequence.length)) {
                $('bimGlossChips').textContent = 'Waiting for signs…';
                $('bimGlossChips').classList.add('is-empty');
            }
        }
        setMatchHelp('Show both hands and your shoulders, then sign. The translation appears once the sign is clear.');

        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/bim-match');
        state.bimMatchSocket = ws;
        state.bimMatchBusy = false;
        var canvas = document.createElement('canvas');
        var ctx = canvas.getContext('2d');
        var sentAt = 0;

        function pump() {
            if (ws.readyState !== 1) return;
            var t = now();
            if (state.bimMatchBusy && t - sentAt < 4000) return;
            if (t - sentAt < 90) return;
            var video = $('sbVideo');
            if (document.body.getAttribute('data-page') !== 'translate' || !state.stream) return;
            if (!video || video.readyState < 2 || !video.videoWidth) return;
            var w = 480;
            var h = Math.round(w * video.videoHeight / video.videoWidth);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            ctx.drawImage(video, 0, 0, w, h);
            var data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1] || '';
            if (!data) return;
            sentAt = t;
            state.bimMatchBusy = true;
            try {
                ws.send(JSON.stringify({ type: 'frame', data: data, t: Math.round(t) }));
            } catch (err) {
                state.bimMatchBusy = false;
            }
        }

        ws.onopen = function () {
            state.bimMatchTimer = setInterval(pump, 30);
            pump();
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'error') {
                state.bimMatchBusy = false;
                if (state.recognitionStatus && state.recognitionStatus.bimMatch) {
                    state.recognitionStatus.bimMatch.loaded = false;
                }
                stopBimMatchLive();
                if (state.stream) startLiveSign(state.stream);
                return;
            }
            if (msg.type !== 'prediction') return;
            state.bimMatchBusy = false;
            state.bimLookNoHands = !!msg.no_hands;
            state.bimLook = Array.isArray(msg.top) ? msg.top : [];
            if (!msg.no_hands) state.lastHandAt = now();
            else state.cloudStreak = null;
            if (msg.smoothed && msg.smoothed.sign) {
                state.bimSoftStreak = null;
                commitBimMatch(msg.smoothed);
                return;
            }
            if (msg.no_hands) {
                state.bimSoftStreak = null;
                setMatchHelp('Show both hands and your shoulders, then sign.');
                return;
            }
            var top = (msg.top && msg.top[0]) || null;
            var runner = (msg.top && msg.top[1]) || null;
            if (top && top.sign) {
                var dist = typeof top.distance === 'number' ? top.distance : 99;
                var secondDist = runner && typeof runner.distance === 'number' ? runner.distance : dist * 2;
                var margin = secondDist / Math.max(dist, 1e-6);
                var softKey = glossSnake(top.sign);
                var softConf = Math.max(0.18, Math.min(0.95, 1 - (dist / 3.0)));
                var softLabel = top.label || CLOUD_LABELS[softKey] || top.sign;
                var shownKey = state.lastRecognition && glossSnake(state.lastRecognition.prediction);
                var switched = !!(softKey && shownKey && softKey !== shownKey);
                // Changed signs use a looser gate so the UI follows the hand quickly.
                var distLimit = switched ? 3.4 : 2.6;
                var marginLimit = switched ? 1.04 : 1.08;
                if (dist <= distLimit && margin >= marginLimit) {
                    var softStreak = state.bimSoftStreak;
                    state.bimSoftStreak = softStreak && softStreak.sign === softKey
                        ? { sign: softKey, n: softStreak.n + 1, label: softLabel, conf: softConf }
                        : { sign: softKey, n: 1, label: softLabel, conf: softConf };
                    // Always refresh when the top sign changed; same sign confirms once.
                    if (switched || !shownKey || state.bimSoftStreak.n >= 1) {
                        paintLiveTranslation(softKey, softLabel, softConf, true);
                        setAiStatus('detecting', switched ? 'Sign changed' : 'Looking…');
                        return;
                    }
                }
                state.bimSoftStreak = null;
            }
            setMatchHelp('Watching… sign clearly and finish the sign. Keep your hands and shoulders in view.');
        };
        ws.onclose = function () {
            if (state.bimMatchTimer) {
                clearInterval(state.bimMatchTimer);
                state.bimMatchTimer = 0;
            }
            if (state.bimMatchSocket !== ws) return;
            state.bimMatchSocket = null;
            state.bimMatchBusy = false;
            if (state.stream && boot.mode === 'translate') {
                setTimeout(function () {
                    if (state.stream && !state.bimMatchSocket && bimMatchEnabled()) startBimMatchLive();
                }, 1500);
            }
        };
    }

    function paintCloudHelp() {
        if (!$('camHelp') || boot.mode !== 'translate') return;
        var status = state.recognitionStatus;
        if (status && status.demoMode) {
            $('camHelp').textContent = 'Demo Mode. Sample BIM predictions are labelled. They are not live model output.';
            return;
        }
        if (status && status.yoloV5 && status.yoloV5.loaded) {
            $('camHelp').textContent = 'YOLO detector on. Keep the hand in frame for live letter boxes.';
            return;
        }
        if (status && status.handFuse && status.handFuse.loaded) {
            $('camHelp').textContent =
                'ASL A–Z fingerspelling: hold a letter still (draw J and Z in the air). Text locks when the vote is stable.';
            return;
        }
        if (status && status.rfHand && status.rfHand.loaded) {
            $('camHelp').textContent =
                'Tutorial detector on: show one hand. Hold still until the letter locks in.';
            return;
        }
        if (status && status.cnnHand && status.cnnHand.loaded) {
            $('camHelp').textContent =
                'CNN detector on: show one hand. Hold still until the letter locks in.';
            return;
        }
        if (status && status.configured) {
            $('camHelp').textContent = 'Live BIM recognition is on. Show your hands, hold a trained sign still — text updates from the newest clear frame.';
            return;
        }
        if (status && status.bimMatch && status.bimMatch.loaded) {
            $('camHelp').textContent = 'Local BIM matching is on. Show both hands and your shoulders, sign clearly, then hold still until the translation appears.';
            return;
        }
        $('camHelp').textContent = 'Hold a supported BIM sign still. Add a Roboflow BIM model key in .env for cloud recognition.';
    }

    function paintInterpreterLine() {
        // Legacy stacked-interpreter UI. Do not overwrite the live Translate readout.
        // Cloud / local recognition owns sentenceBox + sentenceBoxSide via writeTranslateText.
        return;
    }

    function renderInterpreterLog() {
        var root = $('interpLog');
        if (!root) return;
        root.innerHTML = '';
        if (!(state.interpreterLog || []).length) {
            var empty = document.createElement('li');
            empty.className = 'is-empty';
            empty.textContent = 'Conversation turns appear here.';
            root.appendChild(empty);
            return;
        }
        state.interpreterLog.slice(-40).forEach(function (turn) {
            var li = document.createElement('li');
            li.className = turn.role === 'hearing' ? 'is-hearing' : 'is-deaf';
            li.innerHTML = '<span class="sb-interp-role">' + (turn.role === 'hearing' ? 'Hearing' : 'Deaf') +
                '</span> <span class="sb-interp-text">' + escapeHtml(turn.text) + '</span>';
            root.appendChild(li);
        });
        root.scrollTop = root.scrollHeight;
    }

    function pushInterpreterTurn(role, text) {
        var clean = String(text || '').trim();
        if (!clean) return;
        var last = state.interpreterLog[state.interpreterLog.length - 1];
        if (last && last.role === role && last.text === clean && now() - (last.at || 0) < 1200) return;
        state.interpreterLog.push({ role: role, text: clean, at: now() });
        renderInterpreterLog();
    }

    function undoInterpreterSign() {
        if (!(state.interpreterLine || []).length) return;
        state.interpreterLine.pop();
        paintInterpreterLine();
    }

    function clearInterpreterLine() {
        state.interpreterLine = [];
        paintInterpreterLine();
    }

    function playHearingReply(text) {
        var clean = String(text || '').trim();
        if (!clean) return;
        pushInterpreterTurn('hearing', clean);
        playText(clean);
    }

    async function startInterpListen() {
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        var btn = $('interpSpeakBtn');
        if (!SR) {
            toast('Speech recognition needs Chrome. Type the reply instead.');
            return;
        }
        if (state.interpListening) {
            state.interpListening = false;
            if (state.interpListenRec) {
                try { state.interpListenRec.stop(); } catch (e) {}
            }
            if (btn) btn.textContent = 'Speak';
            return;
        }
        try {
            var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(function (t) { t.stop(); });
        } catch (err) {
            toast('Allow the microphone to speak a reply.');
            return;
        }
        var rec = new SR();
        rec.lang = (outputLangId() === 'ms') ? 'ms-MY' : 'en-US';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        var draft = '';
        rec.onresult = function (ev) {
            draft = '';
            for (var i = 0; i < ev.results.length; i++) draft += ev.results[i][0].transcript;
            draft = draft.trim();
            if ($('interpReplyInput')) $('interpReplyInput').value = draft;
            if (ev.results[ev.results.length - 1].isFinal) playHearingReply(draft);
        };
        rec.onend = function () {
            state.interpListening = false;
            if (btn) btn.textContent = 'Speak';
            if (draft && !state.typeSignPlaying) playHearingReply(draft);
        };
        rec.onerror = function () {
            state.interpListening = false;
            if (btn) btn.textContent = 'Speak';
            toast('Could not hear that. Try again or type the reply.');
        };
        state.interpListenRec = rec;
        state.interpListening = true;
        if (btn) btn.textContent = 'Listening…';
        rec.start();
    }

    function bimLstmEnabled() {
        var status = state.recognitionStatus;
        return !!(status && status.bimLstm && status.bimLstm.modelLoaded);
    }

    var SENTENCE_GAP_MS = 6000;
    var SAME_SIGN_GAP_MS = 500;

    function sequenceGlossIds(sequence) {
        return (sequence || []).map(function (sign) { return glossIdFromPrediction(sign); }).filter(Boolean);
    }

    function glossSentenceFromSequence(sequence) {
        var ids = sequenceGlossIds(sequence);
        if (!ids.length) return '';
        var lang = outputLangId();
        if (window.SB_GRAMMAR) return window.SB_GRAMMAR.compose(ids, lang, glossOf);
        return ids.map(function (id) { return glossOf(id, lang); }).join(' ') + '.';
    }

    function sequenceLabels(sequence) {
        return sequenceGlossIds(sequence).map(function (id) {
            var sign = bimSignById(id);
            return sign ? sign.label : glossOf(id, 'en') || id;
        });
    }

    function paintBimGlossSequence() {
        var sequence = state.bimGlossSequence || [];
        var labels = sequenceLabels(sequence);
        var chips = $('bimGlossChips');
        if (chips) {
            if (!sequence.length) {
                chips.textContent = 'Waiting for signs…';
                chips.classList.add('is-empty');
            } else {
                chips.textContent = labels.join(' → ');
                chips.classList.remove('is-empty');
            }
        }
        var sentence = sequence.length ? (state.bimSentence || glossSentenceFromSequence(sequence)) : '';
        if (sequence.length) {
            writeTranslateText(sentence, false);
            if ($('resultCard')) $('resultCard').hidden = false;
            if ($('resultKicker')) {
                $('resultKicker').textContent = sequence.length > 1 ? 'Sentence' : 'Sign recognized';
            }
            if ($('resultWord')) $('resultWord').textContent = labels.join(' → ').toUpperCase();
            if ($('resultTranslation')) $('resultTranslation').textContent = '"' + sentence + '"';
            if ($('resultConf')) {
                $('resultConf').textContent = sequence.length + (sequence.length === 1 ? ' sign' : ' signs');
            }
        }
        if ($('liveGuess')) {
            $('liveGuess').textContent = sequence.length ? labels.join(' → ') : '—';
            $('liveGuess').classList.toggle('is-idle', !sequence.length);
        }
        if ($('liveGuessMeta')) {
            $('liveGuessMeta').textContent = sequence.length ? 'Sign the next word, or pause to finish' : 'Waiting for signs…';
        }
        return sentence;
    }

    function commitBimGloss(sign, confidence) {
        var id = glossIdFromPrediction(sign);
        if (!id || id === 'IDLE') return false;
        var at = now();
        var sequence = state.bimGlossSequence || [];
        if (sequence.length && at - (state.bimGlossLastAt || 0) > SENTENCE_GAP_MS) sequence = [];
        var last = sequence[sequence.length - 1];
        if (last === id && at - (state.bimGlossLastAt || 0) < SAME_SIGN_GAP_MS) return false;
        sequence.push(id);
        state.bimGlossSequence = sequence;
        state.bimGlossLastAt = at;
        state.lastConfirmAt = at;
        state.bimSentence = glossSentenceFromSequence(sequence);
        paintBimGlossSequence();
        if ($('camHelp')) {
            $('camHelp').textContent = '"' + state.bimSentence + '"' +
                (confidence ? (' · ' + Math.round(confidence * 100) + '%') : '');
        }
        if (state.ttsOn) speak(state.bimSentence);
        return true;
    }

    function startBimLstmLive() {
        if (!bimLstmEnabled()) {
            stopBimLstmLive();
            if (bimCloudEnabled()) {
                if (!state.bimCloudTimer) startBimCloudLive();
            } else if ($('camHelp')) {
                $('camHelp').textContent = 'Hold a supported BIM sign in front of the camera.';
            }
            return;
        }
        if (state.bimLstmSocket &&
            (state.bimLstmSocket.readyState === 0 || state.bimLstmSocket.readyState === 1)) {
            return;
        }
        stopBimCloudLive();
        if (state.bimLstmTimer) {
            clearInterval(state.bimLstmTimer);
            state.bimLstmTimer = 0;
        }
        if (!state.bimGlossSequence) state.bimGlossSequence = [];
        if (!state.bimGlossSequence.length) {
            state.bimSentence = '';
            paintBimGlossSequence();
        }
        if ($('camHelp')) {
            $('camHelp').textContent = 'Show your hands and sign. The translation appears once the sign is clear.';
        }

        var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/bim-detect');
        state.bimLstmSocket = ws;
        var canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        var ctx = canvas.getContext('2d');
        ws.onopen = function () {
            state.bimLstmTimer = setInterval(function () {
                var page = document.body.getAttribute('data-page');
                var video = $('sbVideo');
                if (page !== 'translate' || !state.stream || !video) return;
                if (ws.readyState !== 1 || video.readyState < 2) return;
                ctx.drawImage(video, 0, 0, 640, 480);
                var base64 = (canvas.toDataURL('image/jpeg', 0.85).split(',')[1] || '');
                if (!base64) return;
                try {
                    ws.send(JSON.stringify({ type: 'frame', data: base64 }));
                } catch (err) { /* closing */ }
            }, 80);
        };
        ws.onmessage = function (event) {
            var msg;
            try { msg = JSON.parse(event.data); } catch (err) { return; }
            if (!msg) return;
            if (msg.type === 'prediction') {
                if (msg.raw && !msg.no_hands && msg.raw.sign && msg.raw.sign !== 'Idle') {
                    setGuess(msg.raw.sign, 'Live · ' + Math.round((msg.raw.confidence || 0) * 100) + '%', msg.raw.confidence || 0);
                }
                if (msg.smoothed && msg.smoothed.sign && msg.smoothed.sign !== 'Idle') {
                    commitBimGloss(msg.smoothed.sign, (msg.raw && msg.raw.confidence) || 0);
                }
            }
            if (msg.type === 'error' && $('camHelp')) {
                $('camHelp').textContent = msg.message || 'BIM LSTM is not ready.';
            }
        };
        ws.onclose = function () {
            if (state.bimLstmSocket === ws) state.bimLstmSocket = null;
            if (state.bimLstmTimer) { clearInterval(state.bimLstmTimer); state.bimLstmTimer = 0; }
        };
    }

    function stopBimLstmLive() {
        if (state.bimLstmTimer) {
            clearInterval(state.bimLstmTimer);
            state.bimLstmTimer = 0;
        }
        if (state.bimLstmHandsPoll) {
            clearInterval(state.bimLstmHandsPoll);
            state.bimLstmHandsPoll = 0;
        }
        if (state.bimLstmSocket) {
            try { state.bimLstmSocket.close(); } catch (err) { /* ignore */ }
            state.bimLstmSocket = null;
        }
        state.bimLstmHandsSeen = false;
    }

    function startBimCloudLive() {
        stopBimCloudLive();
        paintCloudHelp();
        if (!bimCloudEnabled() || !state.stream || boot.mode !== 'translate') return;
        state.bimGlossSequence = [];
        state.bimSentence = '';
        if ($('bimGlossChips')) {
            $('bimGlossChips').textContent = 'Waiting for signs…';
            $('bimGlossChips').classList.add('is-empty');
        }
        state.bimCloudTimer = setInterval(function () {
            var page = document.body.getAttribute('data-page');
            if (page !== 'translate' || boot.mode !== 'translate' || !state.stream) return;
            state.liveFrameDirty = true;
            pumpLiveRecognize();
        }, 280);
        state.liveFrameDirty = true;
        pumpLiveRecognize();
    }

    function startLiveSign(stream) {
        if (boot.mode !== 'translate' || !stream) return;
        if ((boot.dialect || 'BIM') !== 'ASL') {
            watchStaleTranslation();
            ensureBimBank();
            if (yoloEnabled()) {
                startYoloLive();
                return;
            }
            // Fused RF + CNN with voting (more stable/accurate than either alone).
            if (handFuseEnabled()) {
                startHandFuseLive();
                return;
            }
            // Follow https://youtu.be/MJCSjXepaAM when only RF is ready.
            if (rfHandEnabled()) {
                startRfHandLive();
                return;
            }
            // Follow https://youtu.be/ccNBdV9ppuA when only CNN is ready.
            if (cnnHandEnabled()) {
                startCnnHandLive();
                return;
            }
            if (bimMatchEnabled()) {
                startBimMatchLive();
                return;
            }
            // Prefer the trained Roboflow BIM classifier (full vocabulary) when configured.
            // The LSTM Hai→Encik demo path only runs when cloud recognition is unavailable.
            if (bimCloudEnabled()) {
                stopBimLstmLive();
                startBimCloudLive();
                if ($('camHelp')) {
                    $('camHelp').textContent =
                        'Hold a trained BIM sign still. Cloud recognition updates the translation when confident.';
                }
                return;
            }
            startBimLstmLive();
            return;
        }
        if (state.liveStream === stream && state.liveSocket) return;
        var status = state.recognitionStatus;
        if (status && !status.signSpeak) {
            if ($('camHelp')) {
                $('camHelp').textContent = 'Live ASL sentences need SIGN_SPEAK_API_KEY in the server .env. Restart the server after you add it.';
            }
            return;
        }
        stopLiveSign();
        var mime = '';
        if (window.MediaRecorder && MediaRecorder.isTypeSupported) {
            if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) mime = 'video/webm;codecs=vp9';
            else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) mime = 'video/webm;codecs=vp8';
            else if (MediaRecorder.isTypeSupported('video/mp4')) mime = 'video/mp4';
        }
        if (!window.MediaRecorder) return;
        var options = { bitsPerSecond: 1000000 };
        if (mime) options.mimeType = mime;
        var recorder;
        try {
            recorder = new MediaRecorder(stream, options);
        } catch (err) {
            return;
        }
        var socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/live-translate');
        state.liveSocket = socket;
        state.liveRecorder = recorder;
        state.liveStream = stream;
        socket.onmessage = function (event) {
            var data;
            try { data = JSON.parse(event.data); } catch (err) { return; }
            if (data && data.text) {
                cancelUnclear();
                showLiveSentence(data.text);
            } else if (data && data.unclear) {
                noteUnclearSign();
            } else if (data && data.error && $('camHelp')) $('camHelp').textContent = data.error;
        };
        socket.onerror = function () {
            if ($('camHelp')) $('camHelp').textContent = 'Live translation is not connected. Check the Sign-Speak key and restart the server.';
        };
        recorder.ondataavailable = function (event) {
            if (!event.data || !event.data.size || socket.readyState !== 1) return;
            event.data.arrayBuffer().then(function (buffer) {
                if (socket.readyState === 1) socket.send(buffer);
            }).catch(function () { /* skip a dropped slice */ });
        };
        socket.onopen = function () {
            if (state.liveRecorder === recorder && recorder.state === 'inactive') recorder.start(700);
        };
    }

    function stopCamera() {
        stopLiveSign();
        state.running = false;
        state.latchedSign = null;
        state.pending = null;
        state.pendingCount = 0;
        state.handAbsentSince = 0;
        var landmarkSocket = state.landmarkSocket;
        state.landmarkSocket = null;
        if (landmarkSocket) {
            try { landmarkSocket.close(); } catch (err) { /* socket already closed */ }
        }
        cancelAnimationFrame(state.raf);
        if (state.stream) {
            state.stream.getTracks().forEach(function (t) { t.stop(); });
            state.stream = null;
        }
        ['sbVideo', 'sbCalVideo'].forEach(function (id) {
            var v = $(id);
            if (v) v.srcObject = null;
        });
        var live = $('liveChip');
        if (live) live.classList.remove('on');
        var idle = $('cameraIdle');
        if (idle) idle.classList.remove('hidden');
        var calIdle = $('calIdle');
        if (calIdle) calIdle.classList.remove('hidden');
    }

    /* ── Avatar ── */

    function handShapeFingers(shape) {
        var map = {
            open: [1, 1, 1, 1, 1],
            fist: [0, 0, 0, 0, 0],
            point: [0, 1, 0, 0, 0],
            thumb_up: [1, 0, 0, 0, 0],
            thumb_down: [1, 0, 0, 0, 0],
            v: [0, 1, 1, 0, 0],
            w: [0, 1, 1, 1, 0],
            l: [1, 1, 0, 0, 0],
            c: [1, 1, 0, 0, 0],
            ily: [1, 1, 0, 0, 1],
            y: [1, 0, 0, 0, 1],
            pinch: [1, 1, 0, 0, 0],
            pinky: [0, 0, 0, 0, 1]
        };
        return map[shape] || map.open;
    }

    var SIGN_ANIM = {
        // BIM Hello / Hi: open dominant hand at the forehead near the ear, then move outward away from the body.
        HELLO: { ms: 1500, frames: [
            { t: 0, rh: { x: 0.58, y: 0.16, shape: 'open', rot: -0.15 } },
            { t: 0.35, rh: { x: 0.66, y: 0.15, shape: 'open', rot: 0.05 } },
            { t: 0.7, rh: { x: 0.78, y: 0.18, shape: 'open', rot: 0.2 } },
            { t: 1, rh: { x: 0.86, y: 0.22, shape: 'open', rot: 0.28 } }
        ]},
        // Friendly open-hand wave used for goodbye when no filmed clip exists.
        GOODBYE: { ms: 1500, frames: [
            { t: 0, rh: { x: 0.72, y: 0.22, shape: 'open', rot: -0.25 } },
            { t: 0.33, rh: { x: 0.84, y: 0.20, shape: 'open', rot: 0.28 } },
            { t: 0.66, rh: { x: 0.70, y: 0.23, shape: 'open', rot: -0.22 } },
            { t: 1, rh: { x: 0.82, y: 0.21, shape: 'open', rot: 0.25 } }
        ]},
        YES: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'fist' } },
            { t: 0.45, rh: { x: 0.70, y: 0.46, shape: 'fist' } },
            { t: 1, rh: { x: 0.70, y: 0.32, shape: 'fist' } }
        ]},
        NO: { ms: 900, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'open' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'pinch' } }
        ]},
        THANK_YOU: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.56, y: 0.22, shape: 'open' } },
            { t: 1, rh: { x: 0.78, y: 0.36, shape: 'open' } }
        ]},
        PLEASE: { ms: 1400, frames: [
            { t: 0, rh: { x: 0.56, y: 0.42, shape: 'open' } },
            { t: 0.33, rh: { x: 0.64, y: 0.36, shape: 'open' } },
            { t: 0.66, rh: { x: 0.56, y: 0.48, shape: 'open' } },
            { t: 1, rh: { x: 0.56, y: 0.42, shape: 'open' } }
        ]},
        GOOD: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.42, y: 0.52, shape: 'open' }, rh: { x: 0.56, y: 0.24, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.52, shape: 'open' }, rh: { x: 0.46, y: 0.48, shape: 'open' } }
        ]},
        // Bad: fingertips near the chin, then flip the open hand sharply outward/down.
        BAD: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.54, y: 0.20, shape: 'open', rot: -0.35 } },
            { t: 0.35, rh: { x: 0.56, y: 0.22, shape: 'open', rot: -0.1 } },
            { t: 1, rh: { x: 0.70, y: 0.48, shape: 'open', rot: 1.1 } }
        ]},
        YOU: { ms: 800, frames: [{ t: 0, rh: { x: 0.78, y: 0.38, shape: 'point' } }, { t: 1, rh: { x: 0.82, y: 0.38, shape: 'point' } }] },
        I: { ms: 900, frames: [
            { t: 0, rh: { x: 0.62, y: 0.36, shape: 'point' } },
            { t: 1, rh: { x: 0.52, y: 0.44, shape: 'point' } }
        ]},
        WANT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.34, y: 0.48, shape: 'pinch' }, rh: { x: 0.66, y: 0.48, shape: 'pinch' } },
            { t: 1, lh: { x: 0.40, y: 0.50, shape: 'pinch' }, rh: { x: 0.60, y: 0.50, shape: 'pinch' } }
        ]},
        WHERE: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.66, y: 0.28, shape: 'point' } },
            { t: 0.5, rh: { x: 0.78, y: 0.28, shape: 'point' } },
            { t: 1, rh: { x: 0.66, y: 0.28, shape: 'point' } }
        ]},
        WHAT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.34, y: 0.46, shape: 'open' }, rh: { x: 0.66, y: 0.46, shape: 'open' } },
            { t: 0.5, lh: { x: 0.30, y: 0.48, shape: 'open' }, rh: { x: 0.70, y: 0.48, shape: 'open' } },
            { t: 1, lh: { x: 0.34, y: 0.46, shape: 'open' }, rh: { x: 0.66, y: 0.46, shape: 'open' } }
        ]},
        HELP: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.52, shape: 'open' }, rh: { x: 0.44, y: 0.42, shape: 'fist' } },
            { t: 1, lh: { x: 0.40, y: 0.42, shape: 'open' }, rh: { x: 0.44, y: 0.32, shape: 'fist' } }
        ]},
        WATER: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.24, shape: 'w' } },
            { t: 0.5, rh: { x: 0.56, y: 0.22, shape: 'w' } },
            { t: 1, rh: { x: 0.56, y: 0.24, shape: 'w' } }
        ]},
        FOOD: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.30, shape: 'pinch' } },
            { t: 1, rh: { x: 0.54, y: 0.24, shape: 'pinch' } }
        ]},
        LIBRARY: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'l' } },
            { t: 0.5, rh: { x: 0.76, y: 0.28, shape: 'l' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'l' } }
        ]},
        // Toilet / bathroom: closed hand shaken sideways at mid-chest (common everyday form).
        BATHROOM: { ms: 1400, frames: [
            { t: 0, rh: { x: 0.62, y: 0.34, shape: 'fist', rot: -0.2 } },
            { t: 0.25, rh: { x: 0.74, y: 0.34, shape: 'fist', rot: 0.2 } },
            { t: 0.5, rh: { x: 0.62, y: 0.34, shape: 'fist', rot: -0.2 } },
            { t: 0.75, rh: { x: 0.74, y: 0.34, shape: 'fist', rot: 0.2 } },
            { t: 1, rh: { x: 0.66, y: 0.34, shape: 'fist', rot: 0 } }
        ]},
        DRINK: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'c', rot: 0.1 } },
            { t: 1, rh: { x: 0.54, y: 0.18, shape: 'c', rot: -0.15 } }
        ]},
        MONEY: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.62, y: 0.40, shape: 'pinch' } },
            { t: 0.5, rh: { x: 0.70, y: 0.36, shape: 'pinch' } },
            { t: 1, rh: { x: 0.62, y: 0.40, shape: 'pinch' } }
        ]},
        SLEEP: { ms: 1300, frames: [
            { t: 0, rh: { x: 0.56, y: 0.18, shape: 'open', rot: 0.4 } },
            { t: 1, rh: { x: 0.52, y: 0.22, shape: 'open', rot: 0.9 } }
        ]},
        WAIT: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.38, y: 0.40, shape: 'open' }, rh: { x: 0.62, y: 0.40, shape: 'open' } },
            { t: 0.5, lh: { x: 0.38, y: 0.36, shape: 'open' }, rh: { x: 0.62, y: 0.36, shape: 'open' } },
            { t: 1, lh: { x: 0.38, y: 0.40, shape: 'open' }, rh: { x: 0.62, y: 0.40, shape: 'open' } }
        ]},
        // Come: beckon toward the body with the index finger (not an open-hand sweep).
        COME: { ms: 1300, frames: [
            { t: 0, rh: { x: 0.78, y: 0.34, shape: 'point', rot: 0.15 } },
            { t: 0.35, rh: { x: 0.58, y: 0.40, shape: 'point', rot: -0.05 } },
            { t: 0.55, rh: { x: 0.76, y: 0.34, shape: 'point', rot: 0.15 } },
            { t: 1, rh: { x: 0.56, y: 0.40, shape: 'point', rot: -0.05 } }
        ]},
        GO: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.54, y: 0.36, shape: 'open', rot: -0.1 } },
            { t: 1, rh: { x: 0.82, y: 0.30, shape: 'open', rot: 0.25 } }
        ]},
        HOW: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.42, shape: 'open' }, rh: { x: 0.60, y: 0.42, shape: 'open' } },
            { t: 0.5, lh: { x: 0.36, y: 0.40, shape: 'open' }, rh: { x: 0.64, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.40, y: 0.42, shape: 'open' }, rh: { x: 0.60, y: 0.42, shape: 'open' } }
        ]},
        HOW_MUCH: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.66, y: 0.34, shape: 'open', rot: 0.1 } },
            { t: 0.5, rh: { x: 0.74, y: 0.30, shape: 'open', rot: 0.25 } },
            { t: 1, rh: { x: 0.66, y: 0.34, shape: 'open', rot: 0.1 } }
        ]},
        HOT: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.56, y: 0.28, shape: 'open', rot: 0 } },
            { t: 1, rh: { x: 0.70, y: 0.24, shape: 'open', rot: 0.35 } }
        ]},
        COLD: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.40, shape: 'fist' }, rh: { x: 0.60, y: 0.40, shape: 'fist' } },
            { t: 0.5, lh: { x: 0.36, y: 0.40, shape: 'fist' }, rh: { x: 0.64, y: 0.40, shape: 'fist' } },
            { t: 1, lh: { x: 0.40, y: 0.40, shape: 'fist' }, rh: { x: 0.60, y: 0.40, shape: 'fist' } }
        ]},
        RAIN: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.22, shape: 'open' }, rh: { x: 0.60, y: 0.22, shape: 'open' } },
            { t: 1, lh: { x: 0.40, y: 0.40, shape: 'open' }, rh: { x: 0.60, y: 0.40, shape: 'open' } }
        ]},
        DOCTOR: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.30, shape: 'point' } },
            { t: 0.5, rh: { x: 0.62, y: 0.34, shape: 'point' } },
            { t: 1, rh: { x: 0.58, y: 0.30, shape: 'point' } }
        ]},
        POLICE: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.24, shape: 'c' } },
            { t: 1, rh: { x: 0.62, y: 0.28, shape: 'c' } }
        ]},
        STOP: { ms: 900, frames: [
            { t: 0, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.58, y: 0.30, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.46, y: 0.46, shape: 'open' } }
        ]},
        OK: { ms: 900, frames: [{ t: 0, rh: { x: 0.72, y: 0.34, shape: 'pinch' } }, { t: 1, rh: { x: 0.72, y: 0.32, shape: 'pinch' } }] },
        LOVE: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.40, y: 0.36, shape: 'fist' }, rh: { x: 0.60, y: 0.36, shape: 'fist' } },
            { t: 1, lh: { x: 0.44, y: 0.42, shape: 'fist' }, rh: { x: 0.56, y: 0.42, shape: 'fist' } }
        ]},
        ILY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.70, y: 0.32, shape: 'ily' } },
            { t: 1, rh: { x: 0.72, y: 0.28, shape: 'ily' } }
        ]},
        PHONE: { ms: 1100, frames: [{ t: 0, rh: { x: 0.60, y: 0.22, shape: 'y' } }, { t: 1, rh: { x: 0.58, y: 0.20, shape: 'y' } }] },
        SORRY: { ms: 1300, frames: [
            { t: 0, rh: { x: 0.54, y: 0.42, shape: 'fist' } },
            { t: 0.5, rh: { x: 0.62, y: 0.38, shape: 'fist' } },
            { t: 1, rh: { x: 0.54, y: 0.46, shape: 'fist' } }
        ]},
        REPEAT: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.58, y: 0.36, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'open' }, rh: { x: 0.46, y: 0.46, shape: 'open' } }
        ]},
        UNDERSTAND: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'point' } },
            { t: 1, rh: { x: 0.60, y: 0.14, shape: 'point' } }
        ]},
        NAME: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.44, y: 0.40, shape: 'v' }, rh: { x: 0.56, y: 0.36, shape: 'v' } },
            { t: 1, lh: { x: 0.46, y: 0.40, shape: 'v' }, rh: { x: 0.52, y: 0.40, shape: 'v' } }
        ]},
        COMMUNITY: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.38, y: 0.40, shape: 'c' }, rh: { x: 0.62, y: 0.40, shape: 'c' } },
            { t: 1, lh: { x: 0.44, y: 0.40, shape: 'c' }, rh: { x: 0.56, y: 0.40, shape: 'c' } }
        ]},
        EMERGENCY: { ms: 1300, frames: [
            { t: 0, lh: { x: 0.28, y: 0.30, shape: 'open' }, rh: { x: 0.72, y: 0.30, shape: 'open' } },
            { t: 0.5, lh: { x: 0.22, y: 0.24, shape: 'open' }, rh: { x: 0.78, y: 0.24, shape: 'open' } },
            { t: 1, lh: { x: 0.28, y: 0.32, shape: 'open' }, rh: { x: 0.72, y: 0.32, shape: 'open' } }
        ]},
        TIME: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.40, y: 0.46, shape: 'fist' }, rh: { x: 0.48, y: 0.40, shape: 'point' } },
            { t: 1, lh: { x: 0.40, y: 0.46, shape: 'fist' }, rh: { x: 0.42, y: 0.44, shape: 'point' } }
        ]},
        COAT: { ms: 1600, frames: [
            { t: 0, lh: { x: 0.38, y: 0.26, shape: 'fist' }, rh: { x: 0.62, y: 0.26, shape: 'fist' } },
            { t: 0.55, lh: { x: 0.40, y: 0.40, shape: 'fist' }, rh: { x: 0.60, y: 0.40, shape: 'fist' } },
            { t: 1, lh: { x: 0.42, y: 0.50, shape: 'fist' }, rh: { x: 0.58, y: 0.50, shape: 'fist' } }
        ]},
        FRIEND: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.44, y: 0.40, shape: 'point' }, rh: { x: 0.56, y: 0.40, shape: 'point' } },
            { t: 1, lh: { x: 0.48, y: 0.40, shape: 'point' }, rh: { x: 0.52, y: 0.40, shape: 'point' } }
        ]},
        SICK: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.56, y: 0.22, shape: 'open' } },
            { t: 0.5, rh: { x: 0.58, y: 0.28, shape: 'open' } },
            { t: 1, rh: { x: 0.56, y: 0.22, shape: 'open' } }
        ]},
        TODAY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.62, y: 0.34, shape: 'y' } },
            { t: 1, rh: { x: 0.62, y: 0.44, shape: 'y' } }
        ]},
        TOMORROW: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'thumb_up' } },
            { t: 1, rh: { x: 0.72, y: 0.30, shape: 'thumb_up' } }
        ]},
        YESTERDAY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.62, y: 0.28, shape: 'thumb_up' } },
            { t: 1, rh: { x: 0.48, y: 0.30, shape: 'thumb_up' } }
        ]},
        WORK: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.42, y: 0.42, shape: 'fist' }, rh: { x: 0.58, y: 0.36, shape: 'fist' } },
            { t: 0.5, lh: { x: 0.42, y: 0.42, shape: 'fist' }, rh: { x: 0.52, y: 0.42, shape: 'fist' } },
            { t: 1, lh: { x: 0.42, y: 0.42, shape: 'fist' }, rh: { x: 0.58, y: 0.36, shape: 'fist' } }
        ]},
        SHOP: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.60, y: 0.34, shape: 'pinch' } },
            { t: 0.5, rh: { x: 0.68, y: 0.30, shape: 'pinch' } },
            { t: 1, rh: { x: 0.60, y: 0.34, shape: 'pinch' } }
        ]},
        WELCOME: { ms: 1300, frames: [
            { t: 0, lh: { x: 0.34, y: 0.34, shape: 'open' }, rh: { x: 0.66, y: 0.34, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.48, shape: 'open' }, rh: { x: 0.58, y: 0.48, shape: 'open' } }
        ]},
        AFTERNOON: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } },
            { t: 1, rh: { x: 0.72, y: 0.34, shape: 'open' } }
        ]},
        NIGHT: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.62, y: 0.22, shape: 'open', rot: 0.2 } },
            { t: 1, rh: { x: 0.54, y: 0.34, shape: 'open', rot: 0.8 } }
        ]},
        LATER: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'thumb_up' } },
            { t: 1, rh: { x: 0.74, y: 0.34, shape: 'thumb_up' } }
        ]},
        NOW: { ms: 900, frames: [
            { t: 0, rh: { x: 0.62, y: 0.30, shape: 'point' } },
            { t: 1, rh: { x: 0.62, y: 0.42, shape: 'point' } }
        ]},
        HAPPY: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.56, y: 0.30, shape: 'open' } },
            { t: 0.5, rh: { x: 0.62, y: 0.24, shape: 'open' } },
            { t: 1, rh: { x: 0.56, y: 0.30, shape: 'open' } }
        ]},
        SAD: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } },
            { t: 1, rh: { x: 0.58, y: 0.40, shape: 'open' } }
        ]},
        ANGRY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.26, shape: 'claw' } },
            { t: 1, rh: { x: 0.64, y: 0.34, shape: 'claw' } }
        ]},
        SCARED: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.36, y: 0.28, shape: 'open' }, rh: { x: 0.64, y: 0.28, shape: 'open' } },
            { t: 1, lh: { x: 0.40, y: 0.36, shape: 'open' }, rh: { x: 0.60, y: 0.36, shape: 'open' } }
        ]},
        TIRED: { ms: 1200, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } },
            { t: 1, rh: { x: 0.54, y: 0.36, shape: 'open', rot: 0.5 } }
        ]},
        HUNGRY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.56, y: 0.34, shape: 'c' } },
            { t: 1, rh: { x: 0.56, y: 0.46, shape: 'c' } }
        ]},
        THIRSTY: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.56, y: 0.24, shape: 'c' } },
            { t: 1, rh: { x: 0.54, y: 0.18, shape: 'c' } }
        ]},
        BROTHER: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.24, shape: 'l' } },
            { t: 1, rh: { x: 0.70, y: 0.28, shape: 'l' } }
        ]},
        SISTER: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.24, shape: 'l' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'l' } }
        ]},
        CHILD: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.62, y: 0.42, shape: 'open' } },
            { t: 1, rh: { x: 0.62, y: 0.50, shape: 'open' } }
        ]},
        BABY: { ms: 1200, frames: [
            { t: 0, lh: { x: 0.42, y: 0.44, shape: 'open' }, rh: { x: 0.58, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.44, y: 0.48, shape: 'open' }, rh: { x: 0.56, y: 0.44, shape: 'open' } }
        ]},
        MAN: { ms: 1000, frames: [{ t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } }, { t: 1, rh: { x: 0.58, y: 0.30, shape: 'open' } }] },
        WOMAN: { ms: 1000, frames: [{ t: 0, rh: { x: 0.58, y: 0.24, shape: 'open' } }, { t: 1, rh: { x: 0.62, y: 0.34, shape: 'open' } }] },
        TEACHER: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.24, shape: 'open' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'open' } }
        ]},
        STUDENT: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'open' } },
            { t: 1, rh: { x: 0.54, y: 0.24, shape: 'open' } }
        ]},
        COFFEE: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'c' } },
            { t: 1, rh: { x: 0.54, y: 0.20, shape: 'c' } }
        ]},
        TEA: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'pinch' } },
            { t: 1, rh: { x: 0.54, y: 0.20, shape: 'pinch' } }
        ]},
        RICE: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.36, shape: 'pinch' } },
            { t: 1, rh: { x: 0.54, y: 0.28, shape: 'pinch' } }
        ]},
        BREAD: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.42, y: 0.42, shape: 'open' }, rh: { x: 0.58, y: 0.36, shape: 'open' } },
            { t: 1, lh: { x: 0.42, y: 0.42, shape: 'open' }, rh: { x: 0.50, y: 0.42, shape: 'open' } }
        ]},
        LEFT: { ms: 900, frames: [
            { t: 0, rh: { x: 0.62, y: 0.34, shape: 'point' } },
            { t: 1, rh: { x: 0.42, y: 0.34, shape: 'point' } }
        ]},
        RIGHT: { ms: 900, frames: [
            { t: 0, rh: { x: 0.50, y: 0.34, shape: 'point' } },
            { t: 1, rh: { x: 0.74, y: 0.34, shape: 'point' } }
        ]},
        NEAR: { ms: 900, frames: [
            { t: 0, lh: { x: 0.44, y: 0.40, shape: 'open' }, rh: { x: 0.60, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.48, y: 0.40, shape: 'open' }, rh: { x: 0.54, y: 0.40, shape: 'open' } }
        ]},
        FAR: { ms: 900, frames: [
            { t: 0, lh: { x: 0.46, y: 0.40, shape: 'open' }, rh: { x: 0.54, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.34, y: 0.40, shape: 'open' }, rh: { x: 0.70, y: 0.40, shape: 'open' } }
        ]},
        HERE: { ms: 900, frames: [
            { t: 0, rh: { x: 0.58, y: 0.42, shape: 'point' } },
            { t: 1, rh: { x: 0.58, y: 0.50, shape: 'point' } }
        ]},
        THERE: { ms: 900, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'point' } },
            { t: 1, rh: { x: 0.78, y: 0.30, shape: 'point' } }
        ]},
        OPEN: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.46, y: 0.40, shape: 'open' }, rh: { x: 0.54, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.34, y: 0.40, shape: 'open' }, rh: { x: 0.66, y: 0.40, shape: 'open' } }
        ]},
        CLOSE: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.34, y: 0.40, shape: 'open' }, rh: { x: 0.66, y: 0.40, shape: 'open' } },
            { t: 1, lh: { x: 0.46, y: 0.40, shape: 'open' }, rh: { x: 0.54, y: 0.40, shape: 'open' } }
        ]},
        START: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.54, y: 0.40, shape: 'open' } },
            { t: 1, rh: { x: 0.74, y: 0.30, shape: 'open' } }
        ]},
        FINISHED: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.40, y: 0.36, shape: 'open' }, rh: { x: 0.60, y: 0.36, shape: 'open' } },
            { t: 1, lh: { x: 0.34, y: 0.48, shape: 'open' }, rh: { x: 0.66, y: 0.48, shape: 'open' } }
        ]},
        KNOW: { ms: 900, frames: [
            { t: 0, rh: { x: 0.58, y: 0.22, shape: 'point' } },
            { t: 1, rh: { x: 0.58, y: 0.16, shape: 'point' } }
        ]},
        ASK: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'point' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'point' } }
        ]},
        ANSWER: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.70, y: 0.34, shape: 'point' } },
            { t: 1, rh: { x: 0.56, y: 0.28, shape: 'point' } }
        ]},
        SPEAK: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.28, shape: 'open' } },
            { t: 1, rh: { x: 0.62, y: 0.28, shape: 'open' } }
        ]},
        LISTEN: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.68, y: 0.24, shape: 'c' } },
            { t: 1, rh: { x: 0.72, y: 0.24, shape: 'c' } }
        ]},
        READ: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.44, y: 0.42, shape: 'open' }, rh: { x: 0.58, y: 0.30, shape: 'v' } },
            { t: 1, lh: { x: 0.44, y: 0.42, shape: 'open' }, rh: { x: 0.62, y: 0.34, shape: 'v' } }
        ]},
        WRITE: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.44, y: 0.42, shape: 'open' }, rh: { x: 0.56, y: 0.34, shape: 'point' } },
            { t: 1, lh: { x: 0.44, y: 0.42, shape: 'open' }, rh: { x: 0.64, y: 0.34, shape: 'point' } }
        ]},
        WEEK: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.34, shape: 'open' } },
            { t: 1, rh: { x: 0.72, y: 0.34, shape: 'open' } }
        ]},
        MONTH: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'l' } },
            { t: 1, rh: { x: 0.58, y: 0.40, shape: 'l' } }
        ]},
        HOUR: { ms: 1000, frames: [
            { t: 0, lh: { x: 0.42, y: 0.42, shape: 'fist' }, rh: { x: 0.50, y: 0.34, shape: 'point' } },
            { t: 1, lh: { x: 0.42, y: 0.42, shape: 'fist' }, rh: { x: 0.56, y: 0.34, shape: 'point' } }
        ]},
        CAREFUL: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'open' } },
            { t: 0.5, rh: { x: 0.64, y: 0.28, shape: 'open' } },
            { t: 1, rh: { x: 0.58, y: 0.28, shape: 'open' } }
        ]},
        DANGEROUS: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'claw' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'claw' } }
        ]},
        MOSQUE: { ms: 1100, frames: [
            { t: 0, lh: { x: 0.40, y: 0.34, shape: 'open' }, rh: { x: 0.60, y: 0.34, shape: 'open' } },
            { t: 1, lh: { x: 0.44, y: 0.28, shape: 'open' }, rh: { x: 0.56, y: 0.28, shape: 'open' } }
        ]},
        MARKET: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'pinch' } },
            { t: 1, rh: { x: 0.70, y: 0.34, shape: 'pinch' } }
        ]},
        BANK: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.34, shape: 'fist' } },
            { t: 1, rh: { x: 0.66, y: 0.30, shape: 'fist' } }
        ]},
        STATION: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.56, y: 0.34, shape: 'open' } },
            { t: 1, rh: { x: 0.74, y: 0.30, shape: 'open' } }
        ]},
        AIRPORT: { ms: 1100, frames: [
            { t: 0, rh: { x: 0.50, y: 0.40, shape: 'open', rot: -0.2 } },
            { t: 1, rh: { x: 0.78, y: 0.24, shape: 'open', rot: 0.3 } }
        ]},
        HOTEL: { ms: 1000, frames: [
            { t: 0, rh: { x: 0.58, y: 0.28, shape: 'h' } },
            { t: 1, rh: { x: 0.58, y: 0.36, shape: 'h' } }
        ]},
        ONE: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'point' } }, { t: 1, rh: { x: 0.70, y: 0.30, shape: 'point' } }] },
        TWO: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'v' } }, { t: 1, rh: { x: 0.70, y: 0.30, shape: 'v' } }] },
        THREE: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'w' } }, { t: 1, rh: { x: 0.70, y: 0.30, shape: 'w' } }] },
        FOUR: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'open' } }, { t: 1, rh: { x: 0.70, y: 0.30, shape: 'open' } }] },
        FIVE: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'open' } }, { t: 1, rh: { x: 0.72, y: 0.30, shape: 'open' } }] },
        SIX: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'pinch' } }, { t: 1, rh: { x: 0.70, y: 0.30, shape: 'pinch' } }] },
        SEVEN: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'pinch' } }, { t: 1, rh: { x: 0.72, y: 0.30, shape: 'pinch' } }] },
        EIGHT: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'pinch' } }, { t: 1, rh: { x: 0.68, y: 0.30, shape: 'pinch' } }] },
        NINE: { ms: 800, frames: [{ t: 0, rh: { x: 0.70, y: 0.32, shape: 'pinch' } }, { t: 1, rh: { x: 0.70, y: 0.28, shape: 'pinch' } }] },
        TEN: { ms: 900, frames: [
            { t: 0, rh: { x: 0.68, y: 0.30, shape: 'thumb_up' } },
            { t: 1, rh: { x: 0.72, y: 0.28, shape: 'thumb_up' } }
        ]}
    };

    var LETTER_SHAPE = {
        A: 'fist', B: 'open', C: 'c', D: 'point', E: 'fist', F: 'pinch', G: 'l', H: 'v',
        I: 'pinky', J: 'pinky', K: 'v', L: 'l', M: 'fist', N: 'fist', O: 'pinch', P: 'v', Q: 'l',
        R: 'v', S: 'fist', T: 'fist', U: 'v', V: 'v', W: 'w', X: 'point', Y: 'y', Z: 'point'
    };

    function restPose() {
        return {
            lh: { x: 0.30, y: 0.62, shape: 'open', rot: -0.42 },
            rh: { x: 0.70, y: 0.36, shape: 'open', rot: 0.28 }
        };
    }

    function lerp(a, b, t) { return a + (b - a) * t; }

    function interpHand(a, b, t) {
        a = a || restPose().rh;
        b = b || a;
        return {
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            rot: lerp(a.rot || 0, b.rot || 0, t),
            shape: t < 0.5 ? a.shape : b.shape
        };
    }

    function poseAt(anim, t) {
        var frames = anim.frames;
        if (t <= 0) return { lh: frames[0].lh || restPose().lh, rh: frames[0].rh || restPose().rh };
        if (t >= 1) {
            var last = frames[frames.length - 1];
            return { lh: last.lh || restPose().lh, rh: last.rh || restPose().rh };
        }
        for (var i = 0; i < frames.length - 1; i++) {
            if (t >= frames[i].t && t <= frames[i + 1].t) {
                var u = (t - frames[i].t) / (frames[i + 1].t - frames[i].t || 1);
                return {
                    lh: interpHand(frames[i].lh || restPose().lh, frames[i + 1].lh || restPose().lh, u),
                    rh: interpHand(frames[i].rh, frames[i + 1].rh, u)
                };
            }
        }
        var f = frames[frames.length - 1];
        return { lh: f.lh || restPose().lh, rh: f.rh || restPose().rh };
    }

    function drawSigner(ctx, w, h, pose) {
        ctx.clearRect(0, 0, w, h);
        var cx = w * 0.5;
        var cy = h * 0.55;
        var s = Math.min(w, h) / 380;
        var ambience = ctx.createRadialGradient(cx, cy, 10 * s, cx, cy + 20 * s, Math.max(w, h) * 0.48);
        ambience.addColorStop(0, 'rgba(94, 234, 212, 0.28)');
        ambience.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ambience;
        ctx.fillRect(0, 0, w, h);
        var skin = ctx.createLinearGradient(cx, cy - 100 * s, cx, cy + 150 * s);
        skin.addColorStop(0, '#ccfbf1');
        skin.addColorStop(0.45, '#5eead4');
        skin.addColorStop(1, '#14b8a6');
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.moveTo(cx - 62 * s, cy - 28 * s);
        ctx.bezierCurveTo(cx - 88 * s, cy + 20 * s, cx - 82 * s, cy + 90 * s, cx - 74 * s, cy + 148 * s);
        ctx.lineTo(cx + 74 * s, cy + 148 * s);
        ctx.bezierCurveTo(cx + 82 * s, cy + 90 * s, cx + 88 * s, cy + 20 * s, cx + 62 * s, cy - 28 * s);
        ctx.bezierCurveTo(cx + 20 * s, cy - 58 * s, cx - 20 * s, cy - 58 * s, cx - 62 * s, cy - 28 * s);
        ctx.fill();
        drawJointGlow(ctx, cx, cy + 8 * s, 78 * s, 'rgba(255, 255, 255, 0.55)');
        ctx.fillStyle = '#5eead4';
        roundRect(ctx, cx - 16 * s, cy - 88 * s, 32 * s, 42 * s, 12 * s);
        ctx.fill();
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 118 * s, 46 * s, 52 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        drawMannequinArm(ctx, cx - 56 * s, cy - 12 * s, pose.lh, -1, s);
        drawMannequinArm(ctx, cx + 56 * s, cy - 12 * s, pose.rh, 1, s);
        drawJointGlow(ctx, pose.lh.x * w, pose.lh.y * h, 36 * s, 'rgba(94, 234, 212, 0.55)');
        drawJointGlow(ctx, pose.rh.x * w, pose.rh.y * h, 36 * s, 'rgba(94, 234, 212, 0.5)');
        drawMannequinHand(ctx, pose.lh.x * w, pose.lh.y * h, pose.lh.shape, -1, s, pose.lh.rot || -0.15);
        drawMannequinHand(ctx, pose.rh.x * w, pose.rh.y * h, pose.rh.shape, 1, s, pose.rh.rot || 0.15);
    }

    function drawJointGlow(ctx, x, y, r, color) {
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawMannequinArm(ctx, sx, sy, hand, dir, s) {
        var hx = hand.x * ctx.canvas.width;
        var hy = hand.y * ctx.canvas.height;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 30 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + hx) / 2 + dir * 22 * s, (sy + hy) / 2 + 14 * s, hx, hy);
        ctx.stroke();
    }

    function drawMannequinHand(ctx, x, y, shape, dir, scale, rot) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot || 0);
        ctx.scale(dir, 1);
        var s = scale;
        ctx.fillStyle = '#99f6e4';
        ctx.beginPath();
        ctx.ellipse(2 * s, -2 * s, 24 * s, 20 * s, 0.1, 0, Math.PI * 2);
        ctx.fill();
        [
            { x: -20 * s, y: -2 * s, a: -1.05, w: 7 * s, len: 28 * s },
            { x: -9 * s, y: -18 * s, a: -0.18, w: 7.2 * s, len: 34 * s },
            { x: 2 * s, y: -20 * s, a: 0, w: 7.5 * s, len: 36 * s },
            { x: 13 * s, y: -18 * s, a: 0.16, w: 7 * s, len: 32 * s },
            { x: 20 * s, y: -10 * s, a: 0.4, w: 6.2 * s, len: 26 * s }
        ].forEach(function (f, i) {
            var curl = fingerCurlFor(shape, i);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.a + curl * 1.1);
            ctx.strokeStyle = '#9ec9e8';
            ctx.lineCap = 'round';
            ctx.lineWidth = f.w;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(curl * f.w, -f.len * 0.55, 0, -f.len * (1 - curl * 0.4));
            ctx.stroke();
            ctx.restore();
        });
        ctx.restore();
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function fingerCurlFor(shape, i) {
        var ext = handShapeFingers(shape)[i];
        if (shape === 'c' && (i === 0 || i === 1)) return 0.38;
        if (shape === 'pinch' && (i === 0 || i === 1)) return 0.62;
        if (shape === 'thumb_down' && i === 0) return 0;
        return ext ? 0.08 : 0.88;
    }

    function isStillSign(src) {
        return /\.(jpe?g|png|webp)$/i.test(src || '');
    }

    function signerStill(video) {
        return video && video.parentElement ? video.parentElement.querySelector('.sb-signer-still') : null;
    }

    function hideSignerStill(video) {
        var still = signerStill(video);
        if (!still) return;
        still.hidden = true;
        still.removeAttribute('src');
    }

    function showSignerStill(video, src, caption) {
        var still = signerStill(video);
        if (!still) return false;
        video.pause();
        video.hidden = true;
        video.removeAttribute('src');
        still.hidden = false;
        if (still.getAttribute('src') !== src) still.src = src;
        still.alt = caption || '';
        return true;
    }

    function showClip(video, canvas, note, src, caption) {
        if (canvas) canvas.hidden = true;
        if (!video) return;
        if (src) {
            if (isStillSign(src)) {
                showSignerStill(video, src, caption || '');
            } else {
                hideSignerStill(video);
                var current = video.getAttribute('src') || '';
                if (current !== src) video.src = src;
                video.hidden = false;
                video.loop = true;
                video.muted = true;
                var play = video.play();
                if (play && play.catch) play.catch(function () { /* the browser may wait for a click */ });
            }
            if (note) {
                note.hidden = !caption;
                if (caption) note.textContent = caption;
            }
            return;
        }
        hideSignerStill(video);
        video.pause();
        video.hidden = true;
        video.removeAttribute('src');
        video.load();
        if (note) {
            note.hidden = !caption;
            if (caption) note.textContent = caption;
        }
    }

    function playTranslateSigner() {
        var video = $('typeSigner');
        if (!video || !video.getAttribute('src')) return;
        video.hidden = false;
        video.muted = true;
        var play = video.play();
        if (play && play.catch) play.catch(function () {});
    }

    function signById(id) {
        for (var i = 0; i < BIM_SIGNS.length; i++) {
            if (BIM_SIGNS[i].id === id) return BIM_SIGNS[i];
        }
        return null;
    }

    function normalizeTypeText(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/[’‘]/g, "'")
            .replace(/&/g, ' and ')
            .replace(/[^a-z0-9\s']/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function editDistance(a, b) {
        a = String(a || '');
        b = String(b || '');
        if (a === b) return 0;
        if (!a.length) return b.length;
        if (!b.length) return a.length;
        if (Math.abs(a.length - b.length) > 2) return 99;
        var prev = [];
        var cur = [];
        var i;
        var j;
        for (j = 0; j <= b.length; j++) prev[j] = j;
        for (i = 1; i <= a.length; i++) {
            cur[0] = i;
            for (j = 1; j <= b.length; j++) {
                var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
                cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            }
            prev = cur.slice();
        }
        return prev[b.length];
    }

    function typeSignKeys() {
        var keys = [];
        var phrases = (window.SB_VOCAB && window.SB_VOCAB.typePhrases) || [];
        phrases.forEach(function (phrase) {
            (phrase.keys || []).forEach(function (key) {
                var clean = normalizeTypeText(key);
                if (!clean) return;
                keys.push({
                    key: clean,
                    kind: 'phrase',
                    rank: 3,
                    id: phrase.label,
                    label: phrase.label,
                    sequence: phrase.sequence || [],
                    src: ''
                });
            });
        });
        BIM_SIGNS.forEach(function (sign) {
            var bag = (sign.keys || []).slice();
            var letterSign = /^LETTER_[A-Z]$/.test(sign.id || '');
            [sign.label, sign.ms, sign.id.replace(/_/g, ' ')].forEach(function (extra) {
                var clean = normalizeTypeText(extra);
                if (!clean) return;
                /* Keep bare A–Z labels for Learn chips, but do not match them as text→sign keys. */
                if (letterSign && clean.length <= 1) return;
                if (bag.indexOf(clean) < 0) bag.push(clean);
            });
            bag.forEach(function (key) {
                var clean = normalizeTypeText(key);
                if (!clean) return;
                if (letterSign && clean.length <= 1) return;
                keys.push({
                    key: clean,
                    kind: 'film',
                    rank: 2,
                    id: sign.id,
                    label: sign.label,
                    src: sign.src
                });
            });
        });
        // Daily words with no filmed BIM clip yet (illustrated motion).
        ((window.SB_VOCAB && window.SB_VOCAB.illustrated) || []).forEach(function (item) {
            (item.keys || []).forEach(function (key) {
                var clean = normalizeTypeText(key);
                if (!clean) return;
                keys.push({
                    key: clean,
                    kind: 'illustrated',
                    rank: 1,
                    id: item.id,
                    label: item.label,
                    src: ''
                });
            });
        });
        // Longer keys first; for ties prefer phrase > film > illustrated.
        keys.sort(function (a, b) {
            if (b.key.length !== a.key.length) return b.key.length - a.key.length;
            return (b.rank || 0) - (a.rank || 0);
        });
        return keys;
    }

    function pushFilmStep(steps, clips, sign) {
        if (!sign || !sign.src) return;
        steps.push({
            kind: 'film',
            id: sign.id,
            label: sign.label,
            src: sign.src
        });
        clips.push({ src: sign.src, label: sign.label });
    }

    function appendHitSteps(hit, steps, clips) {
        if (!hit) return;
        if (hit.kind === 'phrase') {
            (hit.sequence || []).forEach(function (signId) {
                var filmed = signById(signId);
                if (filmed && filmed.src) {
                    pushFilmStep(steps, clips, filmed);
                    return;
                }
                var dailyList = (window.SB_VOCAB && window.SB_VOCAB.illustrated) || [];
                var daily = null;
                for (var d = 0; d < dailyList.length; d++) {
                    if (dailyList[d].id === signId) {
                        daily = dailyList[d];
                        break;
                    }
                }
                if (daily) {
                    steps.push({
                        kind: 'illustrated',
                        id: daily.id,
                        label: daily.label,
                        src: ''
                    });
                }
            });
            return;
        }
        if (hit.kind === 'film') {
            pushFilmStep(steps, clips, { id: hit.id, label: hit.label, src: hit.src });
            return;
        }
        if (hit.kind === 'illustrated') {
            steps.push({
                kind: 'illustrated',
                id: hit.id,
                label: hit.label,
                src: ''
            });
        }
    }

    function matchTypeKeyAt(cleaned, index, keys) {
        var rest = cleaned.slice(index);
        var hit = null;
        for (var k = 0; k < keys.length; k++) {
            var key = keys[k].key;
            if (rest === key || rest.indexOf(key + ' ') === 0) {
                hit = keys[k];
                break;
            }
        }
        return hit;
    }

    function fuzzyTypeKey(word, keys) {
        if (!word || word.length < 3) return null;
        var best = null;
        var bestDist = 2;
        for (var k = 0; k < keys.length; k++) {
            var key = keys[k].key;
            if (key.indexOf(' ') >= 0) continue;
            if (Math.abs(key.length - word.length) > 1) continue;
            var dist = editDistance(word, key);
            if (dist < bestDist || (dist === bestDist && best && (keys[k].rank || 0) > (best.rank || 0))) {
                bestDist = dist;
                best = keys[k];
            }
        }
        return bestDist <= 1 ? best : null;
    }

    function fingerspellWord(word, steps, clips) {
        if (!word || !/^[a-z]+$/.test(word) || word.length < 2) return false;
        var letters = [];
        var i;
        for (i = 0; i < word.length; i++) {
            var sign = bimSignById('LETTER_' + word.charAt(i).toUpperCase());
            if (!sign || !sign.src) return false;
            letters.push(sign);
        }
        letters.forEach(function (sign) {
            pushFilmStep(steps, clips, {
                id: sign.id,
                label: sign.label,
                src: sign.src
            });
        });
        return true;
    }

    function filmedSigns(text) {
        var cleaned = normalizeTypeText(text);
        var keys = typeSignKeys();
        var clips = [];
        var steps = [];
        var skipped = [];
        var index = 0;
        while (index < cleaned.length) {
            if (cleaned.charAt(index) === ' ') {
                index += 1;
                continue;
            }
            var hit = matchTypeKeyAt(cleaned, index, keys);
            if (!hit) {
                var space = cleaned.indexOf(' ', index);
                var word = cleaned.slice(index, space === -1 ? cleaned.length : space);
                hit = fuzzyTypeKey(word, keys);
                if (hit) {
                    appendHitSteps(hit, steps, clips);
                    index = space === -1 ? cleaned.length : space;
                    continue;
                }
                // Unknown words are fingerspelled with filmed A–Z letters when possible.
                if (fingerspellWord(word, steps, clips)) {
                    index = space === -1 ? cleaned.length : space;
                    continue;
                }
                if (word && !STOPWORDS[word]) skipped.push(word);
                index = space === -1 ? cleaned.length : space;
                continue;
            }
            appendHitSteps(hit, steps, clips);
            index += hit.key.length;
        }
        return { clips: clips, steps: steps, skipped: skipped };
    }

    function playExactSign(sign) {
        if (!sign || !sign.src) return false;
        if ($('typeSignInput')) $('typeSignInput').value = sign.label;
        playTypeSteps([{ kind: 'film', id: sign.id, label: sign.label, src: sign.src }], []);
        return true;
    }

    function assertTypeSignCoverage() {
        /* Dev self-check: every filmed label must resolve to itself (100% catalog). */
        var misses = [];
        BIM_SIGNS.forEach(function (sign) {
            var probe = sign.label;
            if (/^LETTER_[A-Z]$/.test(sign.id || '')) {
                probe = (sign.keys && sign.keys[0]) || ('letter ' + sign.label);
            }
            var found = filmedSigns(probe);
            var ok = found.steps.some(function (step) {
                return step.kind === 'film' && step.id === sign.id;
            });
            if (!ok) misses.push(sign.label);
        });
        if (misses.length && typeof console !== 'undefined' && console.warn) {
            console.warn('Text→sign catalog misses:', misses.slice(0, 12));
        }
        return misses.length === 0;
    }

    function typeSignCatalog() {
        var filmed = BIM_SIGNS.filter(function (sign) {
            return !/^LETTER_/.test(sign.id || '') && !/^[A-Z]$/.test(sign.label || '');
        }).slice().sort(function (a, b) {
            return String(a.label).localeCompare(String(b.label));
        });
        var phrases = ((window.SB_VOCAB && window.SB_VOCAB.typePhrases) || []).slice().sort(function (a, b) {
            return String(a.label).localeCompare(String(b.label));
        });
        var daily = ((window.SB_VOCAB && window.SB_VOCAB.illustrated) || []).slice().sort(function (a, b) {
            return String(a.label).localeCompare(String(b.label));
        });
        return {
            filmed: filmed,
            phrases: phrases,
            daily: daily,
            total: filmed.length + phrases.length + daily.length
        };
    }

    function helpfulTypeSignLabels() {
        return 'Hello, Help, Toilet, Food, Thank you, Water, Coffee, Friend';
    }

    function renderTypeSignVocab() {
        var root = $('typeSignVocab');
        var count = $('typeSignCount');
        if (!root) return;
        var catalog = typeSignCatalog();
        if (count) {
            count.textContent = catalog.total + ' available · ' +
                catalog.filmed.length + ' filmed · ' +
                catalog.phrases.length + ' phrases · ' +
                catalog.daily.length + ' everyday · A–Z fingerspell for other words.';
        }
        root.innerHTML = '';
        function addChip(label, typed, kind, sign) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-type-chip' +
                (kind === 'phrase' ? ' is-phrase' : '') +
                (kind === 'daily' ? ' is-illustrated' : '');
            btn.textContent = label;
            btn.setAttribute('role', 'listitem');
            btn.title = label;
            btn.addEventListener('click', function () {
                if (kind === 'film' && sign && playExactSign(sign)) return;
                if ($('typeSignInput')) $('typeSignInput').value = typed;
                playText(typed);
            });
            root.appendChild(btn);
        }
        (catalog.daily || []).forEach(function (item) {
            addChip(item.label, (item.keys && item.keys[0]) || item.label, 'daily');
        });
        catalog.phrases.forEach(function (phrase) {
            addChip(phrase.label, (phrase.keys && phrase.keys[0]) || phrase.label, 'phrase');
        });
        catalog.filmed.forEach(function (sign) {
            addChip(sign.label, sign.label, 'film', sign);
        });
    }

    function playSignerQueue(clips, skipped, onDone) {
        var video = $('typeSigner');
        var note = $('typeSignerNote');
        if (!video) return;
        hideTypeSignCanvas();
        state.avatarAnim = null;
        playSignerQueue.token = (playSignerQueue.token || 0) + 1;
        var token = playSignerQueue.token;
        var missing = skipped && skipped.length ? ' No film yet for ' + skipped.join(', ') + '.' : '';
        var panel = document.querySelector('.sb-translate-signer');
        var dirBtn = document.querySelector('.sb-dir-btn.is-on');
        var onSignTab = !dirBtn || dirBtn.getAttribute('data-dir') !== 'type';
        function finishQueue() {
            if (note) note.textContent = 'That sentence has been signed.' + missing;
            if (typeof onDone === 'function') onDone();
        }
        if (!clips.length) {
            clearTimeout(playSignerQueue._stillTimer);
            video.pause();
            video.hidden = true;
            video.removeAttribute('src');
            video.load();
            hideSignerStill(video);
            if (onSignTab) {
                if (note) note.hidden = true;
                if (panel) panel.hidden = true;
                if (typeof onDone === 'function') onDone();
                return;
            }
            if (panel) panel.hidden = false;
            if (note) {
                note.hidden = false;
                var related = helpfulTypeSignLabels();
                note.textContent = skipped && skipped.length
                    ? 'Sorry, this phrase is not currently supported. Try: ' + related + '.'
                    : 'Type or tap a supported sign from the full list below.';
            }
            if (typeof onDone === 'function') onDone();
            return;
        }
        var index = 0;
        function showCurrent() {
            if (token !== playSignerQueue.token) return;
            var clip = clips[index];
            if (panel) panel.hidden = false;
            clearTimeout(playSignerQueue._stillTimer);
            if (note) {
                note.textContent = 'Signing ' + clip.label + (clips.length > 1 ? ', ' + (index + 1) + ' of ' + clips.length : '') + '.' + missing;
            }
            if ($('typeSignNow')) {
                $('typeSignNow').textContent = clip.label;
                $('typeSignNow').classList.remove('is-empty');
            }
            if (isStillSign(clip.src)) {
                showSignerStill(video, clip.src, clip.label);
                playSignerQueue._stillTimer = setTimeout(function () {
                    if (token !== playSignerQueue.token) return;
                    index += 1;
                    if (index >= clips.length) {
                        finishQueue();
                        return;
                    }
                    showCurrent();
                }, 2800);
                return;
            }
            hideSignerStill(video);
            video.hidden = false;
            video.muted = true;
            video.loop = clips.length === 1 && !onDone;
            if (video.getAttribute('src') !== clip.src) video.src = clip.src;
            else video.currentTime = 0;
            var play = video.play();
            if (play && play.catch) play.catch(function () {});
        }
        video.onended = function () {
            if (token !== playSignerQueue.token) return;
            if (clips.length === 1) {
                if (onDone) finishQueue();
                return;
            }
            index += 1;
            if (index >= clips.length) {
                finishQueue();
                return;
            }
            showCurrent();
        };
        showCurrent();
    }

    function showTypeClip(anim) {
        var src = anim && anim.src ? anim.src : '';
        if (!src) return;
        if (showTypeClip.last === src) return;
        showTypeClip.last = src;
        showClip($('typeSigner'), $('typeSignCanvas'), $('typeSignerNote'), src, '');
    }

    function startAvatarLoop() {
        if (startAvatarLoop.started) return;
        if (!$('sbAvatar') && !$('typeSignCanvas') && !$('learnCanvas')) return;
        startAvatarLoop.started = true;
        var idle = restPose();
        var tick = function (ts) {
            var pose = idle;
            if (state.avatarAnim) {
                var a = state.avatarAnim;
                var t = (ts - a.start) / a.ms;
                if (t >= 1) {
                    if (a.learnLoop) {
                        a.start = ts;
                        t = 0;
                    } else if (a.queue && a.queue.length) {
                        playNextInQueue(a.queue, ts);
                        a = state.avatarAnim;
                        t = 0;
                    } else {
                        var finishedId = a.id;
                        state.avatarAnim = null;
                        setFlowStep(1);
                        if (state.typeSignPlaying) {
                            paintTypeSign(0, true);
                            var note = $('typeSignerNote');
                            var doneCopy = {
                                HELLO: 'Done. That was BIM Hello: forehead to outward.',
                                BATHROOM: 'Done. That was Toilet: closed hand shaken sideways.',
                                HELP: 'Done. That was Help.',
                                FOOD: 'Done. That was Food.',
                                DRINK: 'Done. That was Drink.'
                            };
                            if (note && document.body.getAttribute('data-page') === 'translate') {
                                note.textContent = doneCopy[finishedId] ||
                                    ('Done. Daily word animation finished' +
                                        (finishedId ? ' (' + finishedId.replace(/_/g, ' ').toLowerCase() + ')' : '') + '.');
                            }
                            var after = state.typeSignOnDone;
                            state.typeSignOnDone = null;
                            state.typeSignPlaying = false;
                            if (typeof after === 'function') after();
                        }
                    }
                }
                if (state.avatarAnim) {
                    pose = poseAt(state.avatarAnim.def, clamp(t, 0, 1));
                    if ($('typeSignerNote') && state.avatarAnim.label && !state.avatarAnim.learnLoop) {
                        var liveCopy = {
                            HELLO: 'Hello (BIM): open hand from the forehead outward…',
                            BATHROOM: 'Toilet: shaking closed hand sideways…'
                        };
                        $('typeSignerNote').textContent = liveCopy[state.avatarAnim.id] ||
                            ('Signing ' + state.avatarAnim.label + '…');
                    }
                    if ($('typeSignNow') && !state.avatarAnim.learnLoop) {
                        $('typeSignNow').textContent = state.avatarAnim.label || $('typeSignNow').textContent;
                        $('typeSignNow').classList.remove('is-empty');
                    }
                }
            }
            [$('sbAvatar'), $('typeSignCanvas'), $('learnCanvas')].forEach(function (canvas) {
                if (!canvas || canvas.hidden || canvas.clientWidth < 2) return;
                var ctx = canvas.getContext('2d');
                if (!ctx) return;
                drawSigner(ctx, canvas.width, canvas.height, pose);
            });
            showTypeClip(state.avatarAnim);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    function playNextInQueue(queue, ts) {
        var next = queue.shift();
        state.avatarAnim = {
            def: next.def,
            ms: next.ms,
            start: ts || performance.now(),
            queue: queue,
            label: next.label,
            id: next.id,
            src: next.src || ''
        };
        if (state.typeSignPlaying) paintTypeSign(state.typeTokenTotal - queue.length - 1, false);
        if (boot.mode !== 'practice' && $('nowSigning')) {
            $('nowSigning').textContent = next.label;
        }
    }

    function setFlowStep(step) {
        document.querySelectorAll('.sb-progress-step').forEach(function (el) {
            var n = Number(el.getAttribute('data-step'));
            el.classList.toggle('is-active', n === step);
            el.classList.toggle('is-done', n < step);
        });
    }

    function paintTypeSign(index, done) {
        var now = $('typeSignNow');
        var how = $('typeSignHow');
        var list = $('typeSignList');
        var groups = state.typeGroups || [];
        var current = null;
        groups.forEach(function (group) {
            if (index >= group.from && index <= group.until) current = group;
        });
        if (list) {
            list.querySelectorAll('li').forEach(function (item) {
                var from = Number(item.getAttribute('data-from'));
                var until = Number(item.getAttribute('data-until'));
                item.classList.toggle('is-on', !done && index >= from && index <= until);
            });
        }
        if (done) {
            state.typeSignPlaying = false;
            if (now) {
                now.textContent = 'Done';
                now.classList.remove('is-empty');
            }
            if (how) how.textContent = 'That is the sentence in sign.';
            return;
        }
        if (!current) return;
        if (now) {
            now.textContent = current.label;
            now.classList.remove('is-empty');
        }
        if (how) {
            how.textContent = current.kind === 'spell'
                ? 'Spelling ' + current.label + '. Each letter is shown on its own.'
                : current.how;
        }
    }

    function hideTypeSignCanvas() {
        var canvas = $('typeSignCanvas');
        if (canvas) canvas.hidden = true;
    }

    function showTypeSignCanvas() {
        var canvas = $('typeSignCanvas');
        var video = $('typeSigner');
        var still = video ? video.parentElement.querySelector('.sb-signer-still') : null;
        if (video) {
            video.pause();
            video.hidden = true;
            video.removeAttribute('src');
            video.load();
        }
        if (still) {
            still.hidden = true;
            still.removeAttribute('src');
        }
        if (canvas) {
            canvas.hidden = false;
            var box = canvas.parentElement.getBoundingClientRect();
            var w = Math.max(280, Math.round(box.width || 320));
            var h = Math.max(180, Math.round(w * 0.66));
            canvas.width = w * 2;
            canvas.height = h * 2;
            canvas.style.width = w + 'px';
            canvas.style.height = h + 'px';
        }
        startAvatarLoop();
    }

    function playIllustratedSteps(steps, skipped, onDone) {
        var panel = document.querySelector('.sb-translate-signer');
        var note = $('typeSignerNote');
        var missing = skipped && skipped.length ? ' No film yet for ' + skipped.join(', ') + '.' : '';
        if (!steps.length) {
            hideTypeSignCanvas();
            playSignerQueue([], skipped, onDone);
            return;
        }
        playSignerQueue.token = (playSignerQueue.token || 0) + 1;
        if (panel) panel.hidden = false;
        showTypeSignCanvas();
        var queue = steps.map(function (step) {
            var anim = SIGN_ANIM[step.id] || {
                ms: 1200,
                frames: [
                    { t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } },
                    { t: 1, rh: { x: 0.78, y: 0.30, shape: 'open' } }
                ]
            };
            return {
                def: anim,
                ms: anim.ms || 1200,
                label: step.label,
                id: step.id,
                src: ''
            };
        });
        state.typeSignPlaying = true;
        state.typeSignOnDone = typeof onDone === 'function' ? onDone : null;
        var howFor = {
            HELLO: 'BIM Hello: open hand at the forehead near the ear, then move it outward.',
            BATHROOM: 'Toilet: shake a closed hand sideways at chest height.',
            DRINK: 'Drink: C-hand moves up to the mouth.',
            FOOD: 'Food: pinch hand moves toward the mouth.',
            HELP: 'Help: fist rises on an open palm.',
            PLEASE: 'Please: open hand circles on the chest.'
        };
        state.typeGroups = steps.map(function (step, index) {
            return {
                kind: 'sign',
                label: step.label,
                how: howFor[step.id] || ('Daily word animation for ' + step.label + '. A verified BIM film is not available yet.'),
                from: index,
                until: index
            };
        });
        if (note) {
            note.hidden = false;
            note.textContent = (howFor[steps[0].id] || (steps[0].label + ' — daily word animation.'));
            if (missing) note.textContent += missing;
        }
        if ($('typeSignNow')) {
            $('typeSignNow').textContent = steps[0].label;
            $('typeSignNow').classList.remove('is-empty');
        }
        if ($('typeSignHow')) {
            $('typeSignHow').textContent = howFor[steps[0].id] ||
                'Daily word animation. Filmed BIM clips are preferred when available.';
        }
        playNextInQueue(queue, performance.now());
    }

    function playTypeSteps(steps, skipped) {
        var usable = (steps || []).filter(function (step) {
            return (step.kind === 'film' && step.src) || step.kind === 'illustrated';
        });
        if (!usable.length) {
            hideTypeSignCanvas();
            playSignerQueue([], skipped);
            return;
        }
        var onlyFilms = usable.every(function (step) { return step.kind === 'film'; });
        var onlyIllustrated = usable.every(function (step) { return step.kind === 'illustrated'; });
        if (onlyFilms) {
            hideTypeSignCanvas();
            playSignerQueue(usable.map(function (step) {
                return { src: step.src, label: step.label };
            }), skipped);
            return;
        }
        if (onlyIllustrated) {
            playIllustratedSteps(usable, skipped);
            return;
        }
        // Mixed filmed + daily words: play in typed order (films and animations).
        var cursor = 0;
        function playNextBatch() {
            if (cursor >= usable.length) return;
            var kind = usable[cursor].kind;
            var batch = [];
            while (cursor < usable.length && usable[cursor].kind === kind) {
                batch.push(usable[cursor]);
                cursor += 1;
            }
            if (kind === 'film') {
                hideTypeSignCanvas();
                playSignerQueue(batch.map(function (step) {
                    return { src: step.src, label: step.label };
                }), skipped, playNextBatch);
                return;
            }
            playIllustratedSteps(batch, skipped, playNextBatch);
        }
        playNextBatch();
    }

    function emergencyCallRequest(text) {
        var raw = String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!raw) return false;
        if (/^(911|999|112|000|110)$/.test(raw)) return true;
        if (/\b(call|dial|phone)\s+(911|999|112|000|110)\b/.test(raw)) return true;
        if (/\b(911|999|112)\s*(emergency|now)?\b/.test(raw) && raw.length <= 24) return true;
        return false;
    }

    function playEmergencyCallNotice(text) {
        var hospital = signById('HOSPITAL');
        var phone = signById('PHONE');
        var steps = [];
        if (hospital && hospital.src) {
            steps.push({ kind: 'film', id: hospital.id, label: hospital.label, src: hospital.src });
        }
        if (phone && phone.src) {
            steps.push({ kind: 'film', id: phone.id, label: phone.label, src: phone.src });
        }
        var notice = '2Sign cannot call emergency services. Use your phone to dial the real emergency number (for example 999 in Malaysia). Showing filmed Hospital and Phone signs instead.';
        if ($('typeSignNow')) {
            $('typeSignNow').textContent = 'This app does not call ' + String(text || '').trim();
            $('typeSignNow').classList.remove('is-empty');
        }
        if ($('typeSignHow')) $('typeSignHow').textContent = notice;
        toast('2Sign cannot call emergency services');
        if (!steps.length) {
            hideTypeSignCanvas();
            playSignerQueue([], ['emergency call']);
            return;
        }
        playTypeSteps(steps, []);
        pushLog('speechLog', 'Emergency notice', text);
    }

    function playText(text) {
        state.avatarAnim = null;
        if (emergencyCallRequest(text)) {
            playEmergencyCallNotice(text);
            return;
        }
        var filmed = filmedSigns(text);
        if (!filmed.steps.length && !String(text || '').trim()) {
            hideTypeSignCanvas();
            playSignerQueue([], []);
            return;
        }
        if ($('typeSignNow') && filmed.steps && filmed.steps.length) {
            var labels = filmed.steps.map(function (s) { return s.label; }).join(' → ');
            $('typeSignNow').textContent = labels;
            $('typeSignNow').classList.remove('is-empty');
        }
        if ($('typeSignHow') && filmed.steps && filmed.steps.length && !(filmed.skipped || []).length) {
            $('typeSignHow').textContent = 'Matched ' + filmed.steps.length +
                ' sign' + (filmed.steps.length === 1 ? '' : 's') + ' at 100% from the BIM catalog.';
        }
        playTypeSteps(filmed.steps || [], filmed.skipped || []);
        if (filmed.steps && filmed.steps.length) pushLog('speechLog', 'Signed', text);
    }

    function switchTab(name) {
        document.querySelectorAll('.sb-tab').forEach(function (btn) {
            var on = btn.getAttribute('data-tab') === name;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.querySelectorAll('.sb-panel').forEach(function (panel) {
            panel.classList.toggle('active', panel.getAttribute('data-panel') === name);
        });
        if (name === 'speech') startAvatarLoop();
    }

    function updateCalSummary() {
        var n = Object.keys(state.profile.templates).length;
        var el = $('calSummary');
        if (el) el.textContent = n ? n + ' personalised sign' + (n === 1 ? '' : 's') + ' saved on this device.' : 'No personalised signs saved yet.';
        var bar = $('calBar');
        if (bar) bar.style.width = Math.round((state.calIndex / CAL_SIGNS.length) * 100) + '%';
        var item = vocabById(CAL_SIGNS[state.calIndex]);
        if ($('calSignName')) $('calSignName').textContent = item ? item.label : '';
        if ($('calHint')) $('calHint').textContent = item ? item.how + ' Then press Capture.' : '';
    }

    function renderGuide() {
        var grid = $('guideGrid');
        if (!grid) return;
        grid.innerHTML = '';
        VOCAB.forEach(function (item) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-guide-card';
            btn.innerHTML = '<h3>' + escapeHtml(item.label) + '</h3><p>' + escapeHtml(item.how) + '</p>';
            btn.addEventListener('click', function () {
                playText(item.speak);
            });
            grid.appendChild(btn);
        });
    }

    function renderQuickPhrases() {
        var box = $('quickPhrases');
        if (!box) return;
        QUICK_PHRASES.forEach(function (p) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sb-chip';
            btn.textContent = p;
            btn.addEventListener('click', function () {
                $('speechText').value = p;
                playText(p);
            });
            box.appendChild(btn);
        });
    }

    function startCallTimer() {
        var el = $('callTimer');
        if (!el || startCallTimer.started) return;
        startCallTimer.started = true;
        var t0 = Date.now();
        var tick = function () {
            var s = Math.floor((Date.now() - t0) / 1000);
            var hh = String(Math.floor(s / 3600)).padStart(2, '0');
            var mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
            var ss = String(s % 60).padStart(2, '0');
            el.textContent = hh + ':' + mm + ':' + ss;
        };
        tick();
        setInterval(tick, 1000);
    }

    function setHeard(text, live) {
        var box = $('heardBox');
        var line = $('heardText');
        var label = $('heardLabel');
        if (line) line.textContent = text || 'Tap the mic and speak';
        if (box) box.classList.toggle('live', !!live);
        if (label) label.textContent = live ? 'Listening' : 'Your words';
        if (live) setFlowStep(1);
        else if (text && text !== 'Tap the mic and speak') setFlowStep(2);
    }

    function setMicUi(on) {
        var btn = $('btnListen');
        var hint = $('micHint');
        if (btn) {
            btn.classList.toggle('listening', on);
            btn.innerHTML = on ? '<i class="bi bi-stop-fill"></i>' : '<i class="bi bi-mic-fill"></i>';
            btn.setAttribute('aria-label', on ? 'Stop listening' : 'Tap to speak');
        }
        if (hint) hint.textContent = on ? 'Listening…' : 'Speak';
    }

    async function startListen() {
        var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            toast('Speech recognition is not supported in this browser. Please use Chrome or enter text manually.');
            return;
        }
        if (state.listening) {
            state.listening = false;
            if (state.listenRec) {
                try { state.listenRec.stop(); } catch (e) {}
            }
            setMicUi(false);
            return;
        }

        try {
            var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(function (t) { t.stop(); });
        } catch (err) {
            toast('Microphone access is required for speech recognition.');
            setHeard('Microphone was blocked. Tap the mic again.', false);
            return;
        }

        var rec = new SR();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        state.listenDraft = '';
        rec.onresult = function (ev) {
            var text = '';
            for (var i = 0; i < ev.results.length; i++) text += ev.results[i][0].transcript;
            text = text.trim();
            state.listenDraft = text;
            $('speechText').value = text;
            setHeard(text, !ev.results[ev.results.length - 1].isFinal);
            if (ev.results[ev.results.length - 1].isFinal) {
                setHeard(text, false);
                playText(text);
            }
        };
        rec.onend = function () {
            var leftover = (state.listenDraft || '').trim();
            state.listening = false;
            setMicUi(false);
            if (leftover && !state.avatarAnim) playText(leftover);
        };
        rec.onerror = function (ev) {
            state.listening = false;
            setMicUi(false);
            var msg = (ev && ev.error === 'not-allowed')
                ? 'Microphone was blocked. Allow it, then tap the mic again.'
                : 'I did not catch that. Tap the mic and try again.';
            toast(msg);
            setHeard(msg, false);
        };
        state.listenRec = rec;
        state.listening = true;
        setMicUi(true);
        setHeard('Listening…', true);
        rec.start();
    }

    var MIC_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';
    var MIC_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 10 0"/><path d="M12 18v3"/><path d="M4 4l16 16"/></svg>';
    var CAM_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 10l4.5-3v10L15 14"/><rect x="3" y="7" width="12" height="10" rx="2"/></svg>';
    var CAM_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M15 10l4.5-3v7"/><rect x="3" y="7" width="12" height="10" rx="2"/><path d="M3 3l18 18"/></svg>';

    function setMicIcon(on) {
        [ $('btnMuteTts'), $('btnSpeak') ].forEach(function (btn) {
            if (!btn) return;
            btn.innerHTML = on ? MIC_ON : MIC_OFF;
            btn.classList.toggle('is-muted', !on);
            btn.setAttribute('aria-label', on ? 'Turn microphone off' : 'Turn microphone on');
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            btn.title = on ? 'Turn microphone off' : 'Turn microphone on';
        });
    }

    function setCamIcon(on) {
        var btn = $('btnCamToggle');
        if (!btn) return;
        btn.innerHTML = on ? CAM_ON : CAM_OFF;
        btn.setAttribute('aria-label', on ? 'Turn camera off' : 'Turn camera on');
    }

    function setRecognitionStatus(label, kind) {
        var el = $('rfStatus');
        if (!el) return;
        el.textContent = 'Status: ' + label;
        el.classList.toggle('is-busy', kind === 'busy');
        el.classList.toggle('is-error', kind === 'error');
    }

    function showProcessingCard(show) {
        var card = $('resultCard');
        var spinner = $('resultSpinner');
        var stage = $('cameraStage');
        if (stage) stage.classList.toggle('is-scanning', !!show);
        if (!card) return;
        if (show) {
            card.hidden = false;
            card.classList.remove('is-switching');
            if ($('resultKicker')) $('resultKicker').textContent = 'Processing';
            if ($('resultWord')) $('resultWord').textContent = '…';
            if ($('resultConf')) $('resultConf').textContent = 'Confidence: —';
            if ($('resultTranslation')) $('resultTranslation').textContent = 'Looking at this frame…';
        }
        if (spinner) spinner.hidden = !show;
    }

    function writeTranslateText(text, unclear) {
        var value = String(text || '').trim();
        var empty = !value;
        var display = value || 'Waiting for a sign';
        ['sentenceBox', 'sentenceBoxSide'].forEach(function (id) {
            var el = $(id);
            if (!el) return;
            el.textContent = display;
            el.classList.toggle('is-empty', empty);
            el.classList.toggle('is-unclear', !!unclear && !empty);
            if (!empty) {
                el.classList.remove('is-flash');
                // Force reflow so the flash animation restarts on every update.
                void el.offsetWidth;
                el.classList.add('is-flash');
            }
        });
        var caption = $('captionBar');
        if (caption) {
            caption.hidden = false;
            caption.classList.toggle('has-text', !empty);
            caption.style.display = '';
        }
        state.liveSentence = value;
        state.lastCaption = value;
    }

    function paintRecognition(data, options) {
        var silent = !!(options && options.silent);
        var soft = !!(options && options.soft) || !!(data && data.soft);
        var card = $('resultCard');
        if (!data || (!data.success && !soft && !(data.prediction || data.label || data.translatedText))) {
            if (card && !silent) card.hidden = true;
            return;
        }
        var cloudConf = typeof data.confidence === 'number' ? data.confidence : 0;
        var glossId = glossIdFromPrediction(data.prediction);
        var label = data.label || CLOUD_LABELS[data.prediction] || data.prediction || '—';
        var percent = typeof data.confidence === 'number' ? Math.round(data.confidence * 100) + '%' : '—';
        if (!data.prediction && !data.label && !data.translatedText) return;
        // Live webcam scores are often 8–25%. Still paint every guess so the UI moves.
        if (silent && cloudConf > 0 && cloudConf < 0.05) return;
        state.lastRecognition = {
            success: true,
            prediction: data.prediction,
            label: data.label,
            confidence: data.confidence,
            translatedText: data.translatedText,
            translations: data.translations || (BIM_OUTPUT[predictionKey(data.prediction)] || null),
            language: outputLangId(),
            knownVocabulary: data.knownVocabulary,
            demo: data.demo
        };
        // Always localize with the language selected in the UI (not a stale English server string).
        var translated = recognizedText() ||
            localizePrediction(data.prediction, outputLangId()) ||
            glossLive(label) ||
            data.translatedText ||
            label;
        if (!translated || translated === '—') return;
        state.liveUnclear = !!soft || cloudConf < 0.45;
        state.bimStatus = '';
        if (silent) state.lastConfirmAt = now();
        if (glossId) {
            state.bimLatched = {
                id: glossId,
                percent: typeof data.confidence === 'number' ? Math.round(data.confidence * 100) : 0
            };
            state.signBuffer = [{
                id: glossId,
                label: label,
                confidence: data.confidence || 0
            }];
            state.signLocked = glossId;
            state.signLockedLabel = label;
            state.signLockedScore = data.confidence || 0;
            state.signCommittedAt = now();
        }
        // Always paint the latest translation so a new sign replaces the previous one.
        writeTranslateText(translated, state.liveUnclear);
        if ($('bimGlossChips')) {
            $('bimGlossChips').textContent = label;
            $('bimGlossChips').classList.remove('is-empty');
        }
        if ($('camHelp') && boot.mode === 'translate') {
            $('camHelp').textContent = (soft ? 'Looking: ' : 'Live: ') + translated +
                (cloudConf ? (' · ' + Math.round(cloudConf * 100) + '%') : '') +
                ' — hold still for a clearer read';
        }
        if (card) {
            card.hidden = false;
            if ($('resultKicker')) {
                $('resultKicker').textContent = soft
                    ? 'Possible sign'
                    : (data.demo ? 'Demo prediction' : 'Sign recognized');
            }
            if ($('resultWord')) $('resultWord').textContent = String(label).toUpperCase();
            if ($('resultConf')) $('resultConf').textContent = 'Confidence: ' + percent;
            if ($('resultTranslation')) $('resultTranslation').textContent = '"' + translated + '"';
        }
        var detect = document.querySelector('.sb-detect');
        if (detect) detect.hidden = false;
        setGuess(label, (soft ? 'Possible · ' : '') + 'Confidence: ' + percent, data.confidence || 0);
        paintConfidence(typeof data.confidence === 'number' ? data.confidence : null, data.alternatives || null);
    }

    function clearRecognition() {
        state.lastRecognition = null;
        var card = $('resultCard');
        if (card) card.hidden = true;
        var spinner = $('resultSpinner');
        if (spinner) spinner.hidden = true;
        if ($('cameraStage')) $('cameraStage').classList.remove('is-scanning');
        setGuess('—', 'Confidence: —', 0);
    }

    function applyRecognition(data, options) {
        var silent = !!(options && options.silent);
        showProcessingCard(false);
        if (!data) {
            if (!silent) {
                setRecognitionStatus('Error', 'error');
                toast('The recognition service had a problem. Please try again.');
            }
            return;
        }
        var conf = typeof data.confidence === 'number' ? data.confidence : 0;
        var hasGuess = !!(data.prediction || data.label || data.translatedText);
        // Matcher / soft live guesses paint immediately. Only cloud fallback
        // needs the high-confidence streak gate.
        if (silent && !(options && options.matcher) && !(options && options.soft) && !data.soft) {
            var matcherRecent = now() - (state.bimGlossLastAt || 0) < CLOUD_FALLBACK_QUIET_MS;
            var minConf = state.cloudFallback ? CLOUD_FALLBACK_MIN_CONF : CLOUD_LIVE_MIN_CONF;
            var cloudBlocked = matcherRecent || data.success !== true || !data.prediction || conf < minConf;
            if (!cloudBlocked && state.cloudFallback && !matcherAgreesWithCloud(data.prediction)) {
                cloudBlocked = true;
            }
            if (cloudBlocked) {
                state.cloudStreak = null;
                if (state.cloudFallback && !matcherRecent && $('camHelp') && !state.liveSentence) {
                    $('camHelp').textContent = 'Watching… hold the sign steady so it can be read clearly.';
                }
                return;
            }
            var streak = state.cloudStreak;
            state.cloudStreak = streak && streak.id === data.prediction
                ? { id: data.prediction, n: streak.n + 1 }
                : { id: data.prediction, n: 1 };
            if (state.cloudStreak.n < CLOUD_STREAK_NEEDED) return;
        }
        var prevPrediction = state.lastRecognition && state.lastRecognition.prediction;
        // Any cloud guess with a class label updates Translate immediately.
        if (hasGuess && (data.success === true || data.soft || conf >= 0.12 || !!data.prediction)) {
            setRecognitionStatus(data.success ? (data.demo ? 'Demo' : 'Ready') : 'Checking', '');
            // Prefer replacing the caption when the class changes, even at mid confidence.
            var isSoft = !(data.success === true) || conf < 0.45;
            if (data.success === true && data.prediction && data.prediction !== prevPrediction && conf >= 0.25) {
                isSoft = false;
            }
            paintRecognition(data, {
                silent: silent,
                soft: isSoft
            });
            var spoken = state.liveSentence || data.translatedText || data.label || '';
            if (spoken && state.liveSentence) {
                if (data.success === true || conf >= 0.22) {
                    scheduleHistory(spoken);
                }
                if (boot.mode === 'translate' && state.ttsOn &&
                    (data.success === true || conf >= 0.30) &&
                    spoken !== state.bimCloudLastSpoken && now() - (state.bimCloudLastAt || 0) > 1400) {
                    state.bimCloudLastSpoken = spoken;
                    state.bimCloudLastAt = now();
                    speak(spoken);
                }
            }
            return;
        }
        if (data.code === 'low_confidence' || data.code === 'no_sign') {
            if (!silent) {
                if ($('resultCard')) $('resultCard').hidden = true;
                showUnclearMessage();
                setRecognitionStatus("Can't detect sign language", 'error');
            } else if ($('camHelp')) {
                $('camHelp').textContent = 'Looking for a clear BIM sign… Hold still in good light.';
            }
            return;
        }
        if (silent) return;
        var message = data.message || 'The recognition service had a problem. Please try again.';
        setRecognitionStatus('Error', 'error');
        clearRecognition();
        toast(message);
        if ($('liveGuessMeta')) $('liveGuessMeta').textContent = message;
    }

    function captureFrameBlob(options) {
        var video = $('sbVideo');
        var canvas = $('sbCapture');
        if (!video || !canvas || !state.stream) return Promise.resolve(null);
        if (video.readyState < 2 || !video.videoWidth) return Promise.resolve(null);
        var maxW = (options && options.maxWidth) || (options && options.fast ? 720 : 960);
        var quality = (options && options.quality) || (options && options.fast ? 0.84 : 0.9);
        var vw = video.videoWidth;
        var vh = video.videoHeight;
        // Crop tightly around detected hands so the classify model sees a training-like frame.
        var sx = 0;
        var sy = 0;
        var sw = vw;
        var sh = vh;
        var hands = state.lastLandmarks;
        if (hands && hands.length) {
            var minX = 1;
            var minY = 1;
            var maxX = 0;
            var maxY = 0;
            hands.forEach(function (lm) {
                (lm || []).forEach(function (p) {
                    if (!p) return;
                    if (p.x < minX) minX = p.x;
                    if (p.y < minY) minY = p.y;
                    if (p.x > maxX) maxX = p.x;
                    if (p.y > maxY) maxY = p.y;
                });
            });
            if (maxX > minX && maxY > minY) {
                var padX = Math.max(0.12, (maxX - minX) * 0.55);
                var padY = Math.max(0.14, (maxY - minY) * 0.55);
                minX = Math.max(0, minX - padX);
                minY = Math.max(0, minY - padY);
                maxX = Math.min(1, maxX + padX);
                maxY = Math.min(1, maxY + padY);
                // Keep a roughly square crop like the Roboflow training images.
                var cx = (minX + maxX) / 2;
                var cy = (minY + maxY) / 2;
                var side = Math.max(maxX - minX, maxY - minY, 0.28);
                minX = Math.max(0, cx - side / 2);
                maxX = Math.min(1, cx + side / 2);
                minY = Math.max(0, cy - side / 2);
                maxY = Math.min(1, cy + side / 2);
                sx = Math.round(minX * vw);
                sy = Math.round(minY * vh);
                sw = Math.max(64, Math.round((maxX - minX) * vw));
                sh = Math.max(64, Math.round((maxY - minY) * vh));
                if (sx + sw > vw) sw = vw - sx;
                if (sy + sh > vh) sh = vh - sy;
            }
        }
        var scale = Math.min(1, maxW / Math.max(sw, 1));
        canvas.width = Math.max(224, Math.round(sw * scale));
        canvas.height = Math.max(224, Math.round(sh * scale));
        var ctx = canvas.getContext('2d');
        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        return new Promise(function (resolve) {
            canvas.toBlob(function (blob) { resolve(blob); }, 'image/jpeg', quality);
        });
    }

    function recognizeFrame(statusLabel, options) {
        var silent = !!(options && options.silent);
        var label = typeof statusLabel === 'string' ? statusLabel : 'Translating…';
        if (state.recognizing) return;
        if (!state.stream) {
            if (!silent) {
                setRecognitionStatus('Error', 'error');
                toast('Start the camera before recognizing a sign.');
            }
            return;
        }
        state.recognizing = true;
        setCamIcon(true);
        if (!silent) {
            setRecognitionStatus(label, 'busy');
            showProcessingCard(true);
        }
        captureFrameBlob({ fast: silent }).then(function (blob) {
            if (!blob) {
                state.recognizing = false;
                setCamIcon(!!state.stream);
                if (!silent) {
                    showProcessingCard(false);
                    setRecognitionStatus('Error', 'error');
                    toast('The captured image could not be read. Try again.');
                } else {
                    state.liveRecognizeBusy = false;
                    if (state.liveFrameDirty) pumpLiveRecognize();
                }
                return;
            }
            if (!silent) setRecognitionStatus(label === 'Capturing…' ? 'Processing…' : 'Translating…', 'busy');
            var body = new FormData();
            body.append('image', blob, 'frame.jpg');
            body.append('language', outputLangId());
            var controller = new AbortController();
            if (silent) state.liveRecognizeAbort = controller;
            var timer = setTimeout(function () { controller.abort(); }, silent ? 6000 : 25000);
            fetch('/api/recognize', { method: 'POST', body: body, signal: controller.signal })
                .then(function (res) {
                    return res.json().catch(function () { return null; }).then(function (data) {
                        if (!data) {
                            return {
                                success: false,
                                message: 'The recognition service had a problem. Please try again.'
                            };
                        }
                        return data;
                    });
                })
                .then(function (data) { applyRecognition(data, { silent: silent }); })
                .catch(function (err) {
                    showProcessingCard(false);
                    if (silent) return;
                    clearRecognition();
                    var message = err && err.name === 'AbortError'
                        ? 'The recognition service took too long to respond. Please try again.'
                        : 'Unable to connect to the recognition service.';
                    setRecognitionStatus('Error', 'error');
                    toast(message);
                    if ($('liveGuessMeta')) $('liveGuessMeta').textContent = message;
                })
                .then(function () {
                    clearTimeout(timer);
                    if (silent && state.liveRecognizeAbort === controller) state.liveRecognizeAbort = null;
                    state.recognizing = false;
                    setCamIcon(!!state.stream);
                    if (silent) {
                        state.liveRecognizeBusy = false;
                        if (state.liveFrameDirty) pumpLiveRecognize();
                    }
                });
        });
    }

    function pumpLiveRecognize() {
        if (!bimCloudEnabled() || !state.stream || boot.mode !== 'translate') return;
        if (state.liveRecognizeBusy || state.recognizing) return;
        if (!state.liveFrameDirty) return;
        var handFresh = state.lastHandAt && (now() - state.lastHandAt < 1400);
        if (!handFresh) {
            state.liveFrameDirty = false;
            if ($('camHelp') && boot.mode === 'translate' && !state.liveSentence) {
                $('camHelp').textContent = 'Show your hands clearly, then hold a trained BIM sign still.';
            }
            return;
        }
        state.liveFrameDirty = false;
        state.liveRecognizeBusy = true;
        recognizeFrame('Translating…', { silent: true });
    }

    function loadRecognitionStatus() {
        fetch('/api/recognition/status')
            .then(function (res) { return res.json(); })
            .then(function (data) {
                state.recognitionStatus = data;
                paintCloudHelp();
                if (boot.mode !== 'translate' || !state.stream) return;
                // Avoid tearing down a healthy bim-match socket on every status poll.
                var matchOpen = state.bimMatchSocket &&
                    (state.bimMatchSocket.readyState === 0 || state.bimMatchSocket.readyState === 1);
                if (!matchOpen) startLiveSign(state.stream);
            })
            .catch(function () { /* status line stays Ready until a request is made */ });
    }

    function wireUi() {
        document.querySelectorAll('.sb-tab').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchTab(btn.getAttribute('data-tab'));
            });
        });

        $('btnStartCam').addEventListener('click', async function () {
            try {
                await startCamera($('sbVideo'), $('sbOverlay'), $('cameraIdle'), $('liveChip'), onHands);
                $('btnStartCam').disabled = true;
                $('btnStopCam').disabled = false;
            } catch (err) {
                toast(err.message || 'Could not start the camera.');
            }
        });
        $('btnStopCam').addEventListener('click', function () {
            stopCamera();
            $('btnStartCam').disabled = false;
            $('btnStopCam').disabled = true;
        });
        var muteBtn = $('btnMuteTts');
        if (muteBtn) {
            muteBtn.addEventListener('click', function () {
                state.ttsOn = !state.ttsOn;
                setMicIcon(state.ttsOn);
                toast(state.ttsOn ? 'Microphone on' : 'Microphone muted');
            });
        }
        $('btnSpeak').addEventListener('click', function () {
            var next = !state.ttsOn;
            setSound(next);
            if (next) {
                var line = state.liveSentence || expandSentence(state.committed);
                if (line) speak(line);
                toast('Microphone on');
            } else {
                toast('Microphone off');
            }
        });

        $('btnSignText').addEventListener('click', function () {
            playText($('speechText').value.trim());
        });
        $('speechText').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                playText($('speechText').value.trim());
            }
        });
        $('btnListen').addEventListener('click', startListen);
        $('btnStopSign').addEventListener('click', function () {
            state.avatarAnim = null;
            $('nowSigning').textContent = 'Camera';
            setFlowStep(1);
        });

        $('btnCalStart').addEventListener('click', async function () {
            try {
                await startCamera($('sbCalVideo'), $('sbCalOverlay'), $('calIdle'), null, function (lms) {
                    var overlay = $('sbCalOverlay');
                    var ctx = overlay.getContext('2d');
                    overlay.width = overlay.clientWidth;
                    overlay.height = overlay.clientHeight;
                    ctx.clearRect(0, 0, overlay.width, overlay.height);
                    if (!lms.length) return;
                    lms.forEach(function (lm) { drawHand(ctx, overlay, lm); });
                    state.calLast = extractFeatures(lms[0]);
                });
                $('btnCalCapture').disabled = false;
            } catch (err) {
                toast(err.message || 'Could not start the camera.');
            }
        });
        $('btnCalCapture').addEventListener('click', function () {
            if (!state.calLast) {
                toast('Show the sign in the camera first.');
                return;
            }
            var id = CAL_SIGNS[state.calIndex];
            state.profile.templates[id] = { vector: state.calLast.vector.slice(), savedAt: Date.now() };
            saveProfile();
            toast('Saved ' + (vocabById(id) || {}).label);
            if (state.calIndex < CAL_SIGNS.length - 1) {
                state.calIndex++;
                updateCalSummary();
            }
        });
        $('btnCalPrev').addEventListener('click', function () {
            state.calIndex = Math.max(0, state.calIndex - 1);
            updateCalSummary();
        });
        $('btnCalNext').addEventListener('click', function () {
            state.calIndex = Math.min(CAL_SIGNS.length - 1, state.calIndex + 1);
            updateCalSummary();
        });
        $('btnCalReset').addEventListener('click', function () {
            state.profile = { templates: {} };
            saveProfile();
            toast('Calibration profile cleared.');
        });

        renderGuide();
        renderQuickPhrases();
        function placeTypeSigner(dir) {
            var block = document.querySelector('.sb-translate-signer');
            if (!block) return;
            var video = $('typeSigner');
            var still = video ? video.parentElement.querySelector('.sb-signer-still') : null;
            var canvas = $('typeSignCanvas');
            var showing = video && !video.hidden && !!video.getAttribute('src');
            if (!showing && still && !still.hidden && still.getAttribute('src')) showing = true;
            if (!showing && canvas && !canvas.hidden) showing = true;
            if (dir === 'type') {
                var anchor = $('typeSignerAnchor');
                if (anchor) anchor.appendChild(block);
                block.hidden = !showing;
                if ($('typeSignerNote') && !showing) $('typeSignerNote').hidden = true;
                renderTypeSignVocab();
            } else {
                var signAnchor = $('signSignerAnchor');
                if (signAnchor) signAnchor.appendChild(block);
                block.hidden = !showing;
                if ($('typeSignerNote') && !showing) $('typeSignerNote').hidden = true;
            }
        }
        document.querySelectorAll('.sb-dir-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var dir = btn.getAttribute('data-dir');
                document.querySelectorAll('.sb-dir-btn').forEach(function (item) {
                    var on = item === btn;
                    item.classList.toggle('is-on', on);
                    item.setAttribute('aria-selected', on ? 'true' : 'false');
                });
                document.querySelectorAll('[data-dir-panel]').forEach(function (panel) {
                    var show = panel.getAttribute('data-dir-panel') === dir;
                    var wasHidden = panel.hidden;
                    panel.hidden = !show;
                    if (show && wasHidden) playReveal(panel);
                });
                placeTypeSigner(dir);
                playTranslateSigner();
            });
        });
        var typeForm = $('typeSignForm');
        if (typeForm) {
            if ($('typeSignInput')) {
                $('typeSignInput').addEventListener('input', function () {
                    clearTimeout(playText._typeTimer);
                    var typed = $('typeSignInput').value;
                    playText._typeTimer = setTimeout(function () { playText(typed); }, 450);
                });
            }
            typeForm.addEventListener('submit', function (event) {
                event.preventDefault();
                var text = $('typeSignInput') ? $('typeSignInput').value.trim() : '';
                clearTimeout(playText._typeTimer);
                playText(text);
            });
            renderTypeSignVocab();
        }
        if ($('interpUndo')) $('interpUndo').addEventListener('click', undoInterpreterSign);
        if ($('interpClear')) $('interpClear').addEventListener('click', clearInterpreterLine);
        if ($('interpLogClear')) {
            $('interpLogClear').addEventListener('click', function () {
                state.interpreterLog = [];
                renderInterpreterLog();
            });
        }
        var replyForm = $('interpReplyForm');
        if (replyForm) {
            replyForm.addEventListener('submit', function (event) {
                event.preventDefault();
                var text = $('interpReplyInput') ? $('interpReplyInput').value.trim() : '';
                playHearingReply(text);
            });
        }
        if ($('interpSpeakBtn')) $('interpSpeakBtn').addEventListener('click', startInterpListen);
        paintInterpreterLine();
        renderInterpreterLog();
        updateCalSummary();
        startAvatarLoop();
        renderSentence();

        document.querySelectorAll('.sb-mode-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setAppMode(btn.getAttribute('data-mode'));
            });
        });

        async function startLiveCam(streamPromise) {
            try {
                var opened = await startCamera(
                    $('sbVideo'),
                    $('sbOverlay'),
                    $('cameraIdle'),
                    $('liveChip'),
                    function (marks, labels) {
                        if (boot.mode === 'practice') onPracticeHands(marks);
                        else onHands(marks, labels);
                    },
                    streamPromise
                );
                state.cameraStarting = false;
                if (!opened || !state.stream) return;
                state.camTracking = true;
                if (boot.mode === 'translate') startLiveSign(state.stream);
                hideCameraMessage();
                if ($('liveDot')) $('liveDot').classList.add('on');
                if ($('camLabelText')) $('camLabelText').textContent = 'Camera ready';
                setHandStatus('Looking for a hand');
                setCamIcon(true);
            } catch (err) {
                state.userWantsCamera = false;
                state.cameraStarting = false;
                state.camTracking = false;
                stopCamera();
                if ($('liveDot')) $('liveDot').classList.remove('on');
                setCamIcon(false);
                showCameraMessage(err.message || 'Allow the camera to translate signs.');
            }
        }
        state.startLiveCam = startLiveCam;
        state.restartCamera = function () {
            var resume = !!state.stream || state.userWantsCamera;
            turnCameraOff();
            if (resume) turnCameraOn();
        };

        function turnCameraOff() {
            state.userWantsCamera = false;
            state.cameraStarting = false;
            stopCamera();
            state.camTracking = false;
            if ($('liveDot')) $('liveDot').classList.remove('on');
            setCamIcon(false);
            setHandStatus('Camera is off');
            if ($('camLabelText')) $('camLabelText').textContent = 'Camera off';
            showCameraMessage(boot.mode === 'practice'
                ? 'Turn the camera on, then record.'
                : 'Press the camera icon to turn the camera on');
        }

        function turnCameraOn() {
            if (state.cameraStarting || state.stream) return;
            state.userWantsCamera = true;
            state.cameraStarting = true;
            if (boot.mode === 'translate') ensureBimBank();
            showCameraMessage('Starting camera...');
            if ($('camLabelText')) $('camLabelText').textContent = 'Starting camera...';
            var streamPromise = requestCameraNow();
            startLiveCam(streamPromise);
        }

        var camBtn = $('btnCamToggle');
        setCamIcon(false);
        if (camBtn) {
            camBtn.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                if (state.stream) turnCameraOff();
                else turnCameraOn();
            });
        }
        renderLearn();
        initOutputLang();
        connectDatabase();
        loadRecognitionStatus();
        wireProduct();
        showPage(pageFromHash());
        window.addEventListener('hashchange', function () {
            showPage(pageFromHash());
        });
        window.addEventListener('beforeunload', stopCamera);
    }

    function markLearned(id) {
        if (!id) return;
        var progress = loadLearnProgress();
        progress.learned[id] = true;
        progress.watched[id] = true;
        saveLearnProgress(progress);
        paintLearnCatalogCards();
    }

    function wireProduct() {
        document.querySelectorAll('[data-set-lang]').forEach(function (pill) {
            pill.addEventListener('click', function () {
                var sel = $('outLang');
                if (!sel) return;
                sel.value = pill.getAttribute('data-set-lang');
                sel.dispatchEvent(new Event('change'));
            });
        });
        var startBtn = $('btnStartLabeled');
        var stopBtn = $('btnStopLabeled');
        if (startBtn) startBtn.addEventListener('click', function () { if ($('btnCamToggle') && !state.stream) $('btnCamToggle').click(); });
        if (stopBtn) stopBtn.addEventListener('click', function () { if ($('btnCamToggle') && state.stream) $('btnCamToggle').click(); });
        if ($('btnTranslateShot')) $('btnTranslateShot').addEventListener('click', function () { recognizeFrame('Translating…'); });
        if ($('btnBimResetGloss')) {
            $('btnBimResetGloss').addEventListener('click', function () {
                state.bimGlossSequence = [];
                state.bimSentence = '';
                paintBimGlossSequence();
                writeTranslateText('', false);
                if (state.bimLstmSocket && state.bimLstmSocket.readyState === 1) {
                    try { state.bimLstmSocket.send(JSON.stringify({ type: 'reset' })); } catch (err) { /* ignore */ }
                }
                toast('Signs cleared');
            });
        }
        if ($('btnCapture')) $('btnCapture').addEventListener('click', function () { recognizeFrame('Capturing…'); });
        if ($('btnSwitchCam')) $('btnSwitchCam').addEventListener('click', function () {
            state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
            toast(state.facingMode === 'environment' ? 'Switching to the back camera…' : 'Switching to the front camera…');
            if (state.restartCamera) state.restartCamera();
        });
        if ($('btnUndo')) $('btnUndo').addEventListener('click', undoSentence);
        if ($('btnSpeakLine')) $('btnSpeakLine').addEventListener('click', function () { speakNow(currentLine()); });
        if ($('btnPauseSpeak')) $('btnPauseSpeak').addEventListener('click', pauseSpeaking);
        if ($('btnResumeSpeak')) $('btnResumeSpeak').addEventListener('click', resumeSpeaking);
        if ($('btnReplaySpeak')) $('btnReplaySpeak').addEventListener('click', function () { speakNow(currentLine()); });
        if ($('sentenceEdit')) $('sentenceEdit').addEventListener('input', function () {
            $('sentenceEdit').setAttribute('data-dirty', 'true');
            renderSentence();
            clearTimeout(playText._typeTimer);
            var typed = $('sentenceEdit').value;
            playText._typeTimer = setTimeout(function () { playText(typed); }, 450);
        });
        if ($('practiceRecord')) $('practiceRecord').addEventListener('click', function () {
            if (state.practiceRecording) stopPracticeRecord();
            else startPracticeRecord();
        });
        if ($('practiceSubmit')) $('practiceSubmit').addEventListener('click', submitPracticeRecord);
        if ($('practiceRetry')) $('practiceRetry').addEventListener('click', function () {
            state.practiceMatch = 0;
            state.practiceDone = false;
            updatePracticeHeader();
        });
        if ($('practiceNext')) $('practiceNext').addEventListener('click', function () {
            advancePractice(false);
        });
        if ($('btnCopyLine')) $('btnCopyLine').addEventListener('click', function () { copyText(currentLine()); });
        if ($('btnClearLine')) $('btnClearLine').addEventListener('click', function () {
            cancelUnclear();
            state.liveUnclear = false;
            state.liveSentence = '';
            state.lastCaption = '';
            state.committed = [];
            state.pending = null;
            state.pendingCount = 0;
            if ($('sentenceEdit')) {
                $('sentenceEdit').value = '';
                $('sentenceEdit').removeAttribute('data-dirty');
            }
            clearRecognition();
            renderSentence();
        });
        if ($('btnStopListen')) $('btnStopListen').addEventListener('click', stopSpeaking);
        if ($('btnUpload')) $('btnUpload').addEventListener('click', function () { $('fileSign').click(); });
        if ($('fileSign')) $('fileSign').addEventListener('change', function () {
            var file = $('fileSign').files && $('fileSign').files[0];
            $('fileSign').value = '';
            if (file) readUpload(file);
        });
        if ($('navToggle')) $('navToggle').addEventListener('click', function () {
            var open = !document.querySelector('.sb-top').classList.contains('is-nav-open');
            document.querySelector('.sb-top').classList.toggle('is-nav-open', open);
            $('navToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        if ($('a11yOpen')) $('a11yOpen').addEventListener('click', function () {
            $('a11yPanel').hidden = false;
            $('a11yClose').focus();
        });
        if ($('a11yClose')) $('a11yClose').addEventListener('click', function () { $('a11yPanel').hidden = true; });
        document.querySelectorAll('[data-text]').forEach(function (btn) {
            btn.addEventListener('click', function () { setTextSize(btn.getAttribute('data-text')); });
        });
        if ($('contrastToggle')) $('contrastToggle').addEventListener('click', function () { toggleContrast(); });
        document.querySelectorAll('[data-contrast-toggle]').forEach(function (btn) {
            if (btn.id === 'contrastToggle') return;
            btn.addEventListener('click', toggleContrast);
        });
        if ($('motionToggle')) $('motionToggle').addEventListener('click', function () { toggleMotion(); });
        document.querySelectorAll('[data-motion-toggle]').forEach(function (btn) {
            if (btn.id === 'motionToggle') return;
            btn.addEventListener('click', toggleMotion);
        });
        document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
            });
        });
        document.querySelectorAll('[data-caption-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setCaptions(document.documentElement.getAttribute('data-captions') === 'off');
            });
        });
        document.querySelectorAll('[data-sound-toggle]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setSound(localStorage.getItem('sb-sound') === 'off');
            });
        });
        restoreAccess();
        loadHistory();
        renderChat();
        if ($('chatForm')) $('chatForm').addEventListener('submit', function (event) {
            event.preventDefault();
            var input = $('chatInput');
            var text = input.value.trim();
            if (!text) return;
            addChat('b', 'text', text);
            input.value = '';
        });
        if ($('chatSign')) $('chatSign').addEventListener('click', function () {
            var text = state.lastCaption || currentLine();
            if (!text || text === "Can't detect sign language.") {
                toast('Translate a sign first, then add it here.');
                return;
            }
            addChat('a', 'sign', text);
        });
        if ($('chatClear')) $('chatClear').addEventListener('click', function () {
            var store = convoStore();
            var convo = activeConvo(store);
            if (convo) convo.messages = [];
            saveConvoStore(store);
            renderChat();
        });
        if ($('chatMic')) $('chatMic').addEventListener('click', listenReply);
        if ($('chatReplay')) $('chatReplay').addEventListener('click', function () {
            var store = convoStore();
            var convo = activeConvo(store);
            var last = convo && convo.messages[convo.messages.length - 1];
            if (last) speakNow(last.text);
            else toast('There is no message to replay.');
        });
        if ($('convoNew')) $('convoNew').addEventListener('click', function () {
            var store = convoStore();
            var convo = { id: String(Date.now()), name: 'New conversation', updated: Date.now(), messages: [] };
            store.items.unshift(convo);
            store.active = convo.id;
            saveConvoStore(store);
            renderChat();
        });
        if ($('convoDelete')) $('convoDelete').addEventListener('click', function () {
            var store = convoStore();
            if (!store.items.length) return;
            store.items = store.items.filter(function (item) { return item.id !== store.active; });
            if (!store.items.length) {
                var convo = { id: String(Date.now()), name: 'Daily Conversation', updated: Date.now(), messages: [] };
                store.items = [convo];
            }
            store.active = store.items[0].id;
            saveConvoStore(store);
            renderChat();
        });
        if ($('convoName')) $('convoName').addEventListener('change', function () {
            var store = convoStore();
            var convo = activeConvo(store);
            if (!convo) return;
            convo.name = $('convoName').value.trim() || 'Conversation';
            convo.updated = Date.now();
            saveConvoStore(store);
            renderConvoList(store);
        });
        if (!window.SpeechRecognition && !window.webkitSpeechRecognition && $('speechSupport')) $('speechSupport').hidden = false;
        window.addEventListener('offline', function () {
            toast("You're offline. Some features may be unavailable.");
        });
    }

    function syncToggle(selector, on) {
        document.querySelectorAll(selector).forEach(function (btn) {
            btn.textContent = on ? 'On' : 'Off';
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function toggleContrast() {
        var on = document.documentElement.getAttribute('data-contrast') !== 'high';
        document.documentElement.setAttribute('data-contrast', on ? 'high' : 'normal');
        syncToggle('[data-contrast-toggle]', on);
        localStorage.setItem('sb-contrast', on ? 'high' : 'normal');
    }

    function toggleMotion() {
        var on = document.documentElement.getAttribute('data-motion') !== 'reduce';
        document.documentElement.setAttribute('data-motion', on ? 'reduce' : 'full');
        syncToggle('[data-motion-toggle]', on);
        localStorage.setItem('sb-motion', on ? 'reduce' : 'full');
    }

    function setTheme(mode) {
        document.documentElement.setAttribute('data-theme', mode === 'light' ? 'light' : 'dark');
        localStorage.setItem('sb-theme', mode === 'light' ? 'light' : 'dark');
        syncToggle('[data-theme-toggle]', mode !== 'light');
    }

    function setCaptions(on) {
        document.documentElement.setAttribute('data-captions', on ? 'on' : 'off');
        localStorage.setItem('sb-captions', on ? 'on' : 'off');
        syncToggle('[data-caption-toggle]', on);
    }

    function setSound(on) {
        state.ttsOn = !!on;
        localStorage.setItem('sb-sound', on ? 'on' : 'off');
        if (!on) stopSpeaking();
        setMicIcon(!!on);
        syncToggle('[data-sound-toggle]', !!on);
    }

    function undoSentence() {
        var edit = $('sentenceEdit');
        if (edit && edit.getAttribute('data-dirty') === 'true') {
            var parts = edit.value.trim().split(/\s+/).filter(Boolean);
            parts.pop();
            edit.value = parts.join(' ');
            if (!edit.value) edit.removeAttribute('data-dirty');
            renderSentence();
            return;
        }
        if (state.committed.length) {
            state.committed.pop();
            state.pending = null;
            state.pendingCount = 0;
            renderSentence();
            return;
        }
        if (state.liveSentence) {
            var words = state.liveSentence.trim().split(/\s+/).filter(Boolean);
            words.pop();
            state.liveSentence = words.join(' ');
            state.lastCaption = state.liveSentence;
            renderSentence();
            return;
        }
        toast('Nothing to undo.');
    }

    function setTextSize(size) {
        document.documentElement.setAttribute('data-text', size);
        localStorage.setItem('sb-text', size);
        document.querySelectorAll('[data-text]').forEach(function (btn) {
            btn.setAttribute('aria-pressed', btn.getAttribute('data-text') === size ? 'true' : 'false');
        });
    }

    function restoreAccess() {
        var text = localStorage.getItem('sb-text') || 'md';
        var contrast = localStorage.getItem('sb-contrast') || 'normal';
        var motion = localStorage.getItem('sb-motion') || '';
        var theme = localStorage.getItem('sb-theme') || 'dark';
        var captions = localStorage.getItem('sb-captions') || 'on';
        var sound = localStorage.getItem('sb-sound') || 'on';
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches && !motion) motion = 'reduce';
        setTextSize(text);
        document.documentElement.setAttribute('data-contrast', contrast);
        syncToggle('[data-contrast-toggle]', contrast === 'high');
        if (motion) document.documentElement.setAttribute('data-motion', motion);
        syncToggle('[data-motion-toggle]', document.documentElement.getAttribute('data-motion') === 'reduce');
        setTheme(theme);
        setCaptions(captions !== 'off');
        setSound(sound !== 'off');
    }

    function readUpload(file) {
        if (file.type.indexOf('video/') === 0) {
            var url = URL.createObjectURL(file);
            var video = document.createElement('video');
            video.preload = 'auto';
            video.src = url;
            video.onloadeddata = function () {
                var canvas = $('sbCapture');
                canvas.width = video.videoWidth || 640;
                canvas.height = video.videoHeight || 480;
                canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
                URL.revokeObjectURL(url);
                canvas.toBlob(function (blob) {
                    if (blob) submitImage(blob, 'upload.jpg');
                    else toast('That video frame could not be read.');
                }, 'image/jpeg', 0.85);
            };
            return;
        }
        submitImage(file, file.name || 'upload.jpg');
    }

    function submitImage(blob) {
        if (state.recognizing) return;
        state.recognizing = true;
        setRecognitionStatus('Processing', 'busy');
        showProcessingCard(true);
        var body = new FormData();
        body.append('image', blob, 'frame.jpg');
        body.append('language', outputLangId());
        fetch('/api/recognize', { method: 'POST', body: body })
            .then(function (res) { return res.json(); })
            .then(function (data) { applyRecognition(data); })
            .catch(function () {
                showProcessingCard(false);
                toast('Unable to connect to the recognition service.');
            })
            .then(function () { state.recognizing = false; });
    }

    function convoStore() {
        var raw = null;
        try { raw = JSON.parse(localStorage.getItem('sb-convos') || 'null'); } catch (err) { raw = null; }
        if (raw && Array.isArray(raw.items) && raw.items.length) return raw;
        var legacy = [];
        try { legacy = JSON.parse(localStorage.getItem('sb-chat') || '[]'); } catch (err) { legacy = []; }
        var first = { id: 'daily', name: 'Daily Conversation', updated: Date.now(), messages: legacy };
        return { active: first.id, items: [first] };
    }

    function saveConvoStore(store) {
        localStorage.setItem('sb-convos', JSON.stringify({
            active: store.active,
            items: store.items.slice(0, 30).map(function (item) {
                return {
                    id: item.id,
                    name: String(item.name || 'Conversation').slice(0, 40),
                    updated: item.updated || Date.now(),
                    messages: (item.messages || []).slice(-40)
                };
            })
        }));
    }

    function activeConvo(store) {
        var found = null;
        (store.items || []).forEach(function (item) {
            if (item.id === store.active) found = item;
        });
        return found || store.items[0] || null;
    }

    function convoDay(ts) {
        var day = new Date(ts || Date.now());
        var today = new Date();
        var yesterday = new Date();
        yesterday.setDate(today.getDate() - 1);
        if (day.toDateString() === today.toDateString()) return 'Today';
        if (day.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return day.toLocaleDateString();
    }

    function addChat(side, kind, text) {
        var store = convoStore();
        var convo = activeConvo(store);
        if (!convo) return;
        convo.messages = convo.messages || [];
        convo.messages.push({ side: side, kind: kind, text: text, at: Date.now() });
        convo.updated = Date.now();
        store.active = convo.id;
        saveConvoStore(store);
        renderChat();
    }

    function glossaryLine(text) {
        var live = glossLive(text);
        if (!live || live === text) return '';
        return live;
    }

    function renderConvoList(store) {
        var list = $('convoList');
        if (!list) return;
        list.innerHTML = '';
        var groups = {};
        store.items.forEach(function (item) {
            var label = convoDay(item.updated);
            if (!groups[label]) groups[label] = [];
            groups[label].push(item);
        });
        Object.keys(groups).forEach(function (label) {
            var head = document.createElement('p');
            head.className = 'sb-kicker';
            head.textContent = label;
            list.appendChild(head);
            groups[label].forEach(function (item) {
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'sb-convo-item' + (item.id === store.active ? ' is-on' : '');
                btn.textContent = item.name || 'Conversation';
                btn.addEventListener('click', function () {
                    var next = convoStore();
                    next.active = item.id;
                    saveConvoStore(next);
                    renderChat();
                });
                list.appendChild(btn);
            });
        });
    }

    function renderChat() {
        var log = $('chatLog');
        var store = convoStore();
        var convo = activeConvo(store);
        renderConvoList(store);
        if ($('convoName') && convo && document.activeElement !== $('convoName')) $('convoName').value = convo.name || '';
        if (!log) return;
        log.innerHTML = '';
        var items = convo ? convo.messages || [] : [];
        if (!items.length) {
            var empty = document.createElement('p');
            empty.className = 'sb-history-empty';
            empty.textContent = 'A sign line and a spoken reply will show here.';
            log.appendChild(empty);
            return;
        }
        items.forEach(function (item) {
            var row = document.createElement('article');
            row.className = 'sb-bubble ' + (item.side === 'a' ? 'is-a' : 'is-b');
            var who = document.createElement('p');
            who.className = 'sb-kicker';
            who.textContent = item.side === 'a' ? 'Person A · Sign' : (item.kind === 'speech' ? 'Person B · Speech' : 'Person B · Text');
            var body = document.createElement('p');
            body.textContent = item.text;
            row.appendChild(who);
            row.appendChild(body);
            var gloss = glossaryLine(item.text);
            if (gloss) {
                var extra = document.createElement('p');
                extra.textContent = 'Glossary: ' + gloss;
                row.appendChild(extra);
            }
            var speakBtn = document.createElement('button');
            speakBtn.type = 'button';
            speakBtn.className = 'sb-tool';
            speakBtn.textContent = 'Speak';
            speakBtn.addEventListener('click', function () { speakNow(gloss || item.text); });
            row.appendChild(speakBtn);
            log.appendChild(row);
        });
    }

    function listenReply() {
        var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Rec) {
            toast('Speech recognition is not supported in this browser. Please use Chrome or enter text manually.');
            return;
        }
        var rec = new Rec();
        rec.lang = (outputLang() && outputLang().speech) || 'en-US';
        rec.onresult = function (event) {
            var text = '';
            for (var i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
            if (text.trim()) addChat('b', 'speech', text.trim());
        };
        rec.onerror = function (event) {
            if (event && event.error === 'not-allowed') toast('Microphone access is required for speech recognition.');
            else toast('Speech recognition stopped. You can type the reply instead.');
        };
        try { rec.start(); } catch (err) {
            toast('Speech recognition could not start. Type the reply instead.');
        }
    }

    function initOutputLang() {
        var sel = $('outLang');
        var pack = window.SB_LANGS;
        if (!sel || !pack) return;
        sel.innerHTML = '';
        pack.list.forEach(function (lang) {
            var option = document.createElement('option');
            option.value = lang.id;
            option.textContent = lang.label;
            sel.appendChild(option);
        });
        var saved = 'en';
        try { saved = localStorage.getItem('sb-out-lang') || 'en'; } catch (err) { saved = 'en'; }
        saved = String(saved || 'en').trim().toLowerCase();
        if (saved === 'cn' || saved === 'chinese' || saved === 'mandarin' || saved === 'zh-cn' || saved === 'zh-tw') saved = 'zh';
        if (saved === 'bm' || saved === 'malay' || saved === 'bahasa') saved = 'ms';
        if (saved === 'tamil') saved = 'ta';
        var allowed = {};
        pack.list.forEach(function (lang) { allowed[lang.id] = true; });
        sel.value = allowed[saved] ? saved : 'en';
        sel.addEventListener('change', function () {
            var lang = outputLangId();
            sel.value = lang;
            try { localStorage.setItem('sb-out-lang', lang); } catch (err) { /* ignore */ }
            var card = $('resultCard');
            if (card && !card.hidden) {
                card.classList.remove('is-switching');
                void card.offsetWidth;
                card.classList.add('is-switching');
            }
            refreshOutputLanguage();
            if (window.paintLangMenu) window.paintLangMenu();
        });
        mountLangMenu(sel);
    }

    function mountLangMenu(sel) {
        var root = $('langMenu');
        var btn = $('langMenuBtn');
        var list = $('langMenuList');
        if (!root || !btn || !list) return;

        function paintLangMenu() {
            var current = sel.options[sel.selectedIndex];
            btn.textContent = current ? current.textContent : '';
            list.innerHTML = '';
            Array.prototype.forEach.call(sel.options, function (option) {
                var item = document.createElement('li');
                var on = option.value === sel.value;
                item.setAttribute('role', 'option');
                item.id = 'langOpt-' + option.value;
                item.setAttribute('aria-selected', on ? 'true' : 'false');
                item.tabIndex = -1;
                item.textContent = option.textContent;
                item.addEventListener('click', function () {
                    if (sel.value !== option.value) {
                        sel.value = option.value;
                        sel.dispatchEvent(new Event('change'));
                    } else {
                        paintLangMenu();
                    }
                    closeLangMenu();
                });
                list.appendChild(item);
            });
            if (current) btn.setAttribute('aria-activedescendant', 'langOpt-' + current.value);
            document.querySelectorAll('[data-set-lang]').forEach(function (pill) {
                var on = pill.getAttribute('data-set-lang') === sel.value;
                pill.setAttribute('aria-pressed', on ? 'true' : 'false');
                pill.classList.toggle('is-on', on);
            });
        }

        document.body.appendChild(list);

        function placeLangMenu() {
            var rect = btn.getBoundingClientRect();
            var gap = 8;
            var edge = 12;
            var width = Math.round(rect.width);
            var left = Math.round(rect.left);
            if (left + width > window.innerWidth - edge) left = Math.max(edge, window.innerWidth - edge - width);
            if (left < edge) left = edge;
            var spaceBelow = window.innerHeight - rect.bottom - gap - edge;
            var spaceAbove = rect.top - gap - edge;
            var openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
            var room = Math.max(120, Math.min(320, openUp ? spaceAbove : spaceBelow));
            list.style.width = width + 'px';
            list.style.left = left + 'px';
            list.style.maxHeight = Math.round(room) + 'px';
            if (openUp) {
                list.style.top = 'auto';
                list.style.bottom = Math.round(window.innerHeight - rect.top + gap) + 'px';
            } else {
                list.style.bottom = 'auto';
                list.style.top = Math.round(rect.bottom + gap) + 'px';
            }
        }

        function openLangMenu() {
            placeLangMenu();
            list.hidden = false;
            root.classList.add('is-open');
            btn.setAttribute('aria-expanded', 'true');
            var selected = list.querySelector('[aria-selected="true"]');
            if (selected) selected.focus();
        }

        function closeLangMenu() {
            list.hidden = true;
            root.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
        }

        window.paintLangMenu = paintLangMenu;
        btn.addEventListener('click', function () {
            if (list.hidden) openLangMenu();
            else closeLangMenu();
        });
        btn.addEventListener('keydown', function (event) {
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                openLangMenu();
            }
        });
        list.addEventListener('keydown', function (event) {
            var items = Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
            var index = items.indexOf(document.activeElement);
            if (event.key === 'Escape') {
                event.preventDefault();
                closeLangMenu();
                btn.focus();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                var next = event.key === 'ArrowDown' ? index + 1 : index - 1;
                if (next < 0) next = items.length - 1;
                if (next >= items.length) next = 0;
                if (items[next]) items[next].focus();
            } else if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (document.activeElement && document.activeElement.click) document.activeElement.click();
            }
        });
        document.addEventListener('click', function (event) {
            if (!root.contains(event.target) && !list.contains(event.target)) closeLangMenu();
        });
        window.addEventListener('resize', function () {
            if (!list.hidden) placeLangMenu();
        });
        document.addEventListener('scroll', function () {
            if (!list.hidden) placeLangMenu();
        }, true);
        paintLangMenu();
    }

    function playReveal(el) {
        if (!el || prefersReducedMotion()) return;
        el.classList.add('is-reveal');
        window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
                el.classList.remove('is-reveal');
            });
        });
    }

    function normalizePage(page) {
        if (page === 'dictionary' || page === 'emergency') return 'learn';
        return page;
    }

    function pageFromHash() {
        var raw = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
        if (!raw) return 'home';
        var page = normalizePage(raw);
        var allowed = {
            home: true,
            translate: true,
            practice: true,
            learn: true,
            about: true,
            conversation: true,
            settings: true,
            privacy: true,
            context: true
        };
        return allowed[page] ? page : 'home';
    }

    function showPage(page) {
        page = normalizePage(page);
        var next = null;
        document.querySelectorAll('.sb-page').forEach(function (section) {
            var view = section.getAttribute('data-page-view');
            if (view === page || (view === 'translate' && page === 'practice')) next = section;
        });
        var current = document.querySelector('.sb-page:not([hidden])');
        var seq = (showPage._seq = (showPage._seq || 0) + 1);
        function paint() {
            if (seq !== showPage._seq) return;
            document.querySelectorAll('.is-page-leave').forEach(function (el) {
                el.classList.remove('is-page-leave');
            });
            showPageNow(page);
            if (next && current && next !== current) playReveal(next);
        }
        if (!current || current === next || prefersReducedMotion()) {
            paint();
            return;
        }
        current.classList.add('is-page-leave');
        window.setTimeout(paint, 180);
    }

    function paintAbout() {
        var shell = document.querySelector('#pageAbout .about-shell');
        if (!shell || paintAbout._seen) return;
        if (!('IntersectionObserver' in window) || prefersReducedMotion()) return;
        shell.classList.add('is-ready');
        paintAbout._seen = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-in');
                paintAbout._seen.unobserve(entry.target);
            });
        }, { threshold: 0.18 });
        shell.querySelectorAll('.about-reveal').forEach(function (el) { paintAbout._seen.observe(el); });
    }

    function resetSettings() {
        var root = document.documentElement;
        setTextSize('md');
        root.setAttribute('data-contrast', 'normal');
        syncToggle('[data-contrast-toggle]', false);
        localStorage.setItem('sb-contrast', 'normal');
        root.setAttribute('data-motion', 'full');
        syncToggle('[data-motion-toggle]', false);
        localStorage.setItem('sb-motion', 'full');
        setTheme('dark');
        setCaptions(true);
        setSound(true);
        var note = $('settingsSaved');
        if (note) {
            note.textContent = 'Settings reset to defaults.';
            window.setTimeout(function () { note.textContent = ''; }, 3200);
        }
    }

    function bindSettingsPage() {
        var page = $('pageSettings');
        if (!page || page.getAttribute('data-bound') === 'true') return;
        page.setAttribute('data-bound', 'true');
        var buttons = Array.prototype.slice.call(page.querySelectorAll('[data-set-target]'));
        buttons.forEach(function (btn) {
            btn.addEventListener('click', function () {
                var target = $(btn.getAttribute('data-set-target'));
                if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
                buttons.forEach(function (item) { item.classList.toggle('is-active', item === btn); });
            });
        });
        if ('IntersectionObserver' in window) {
            var spy = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    var id = entry.target.id;
                    buttons.forEach(function (item) {
                        item.classList.toggle('is-active', item.getAttribute('data-set-target') === id);
                    });
                });
            }, { rootMargin: '-25% 0px -60% 0px' });
            page.querySelectorAll('.set-section').forEach(function (section) { spy.observe(section); });
        }
        if ($('settingsReset')) $('settingsReset').addEventListener('click', resetSettings);
    }

    function showPageNow(page) {
        page = normalizePage(page);
        if (page !== 'home') {
            window.scrollTo(0, 0);
            document.dispatchEvent(new CustomEvent('sb-page', { detail: { page: page } }));
        }
        document.body.setAttribute('data-page', page);
        var topBar = document.querySelector('.sb-top');
        if (topBar) topBar.classList.remove('is-nav-open');
        if ($('navToggle')) $('navToggle').setAttribute('aria-expanded', 'false');
        if ($('a11yPanel')) $('a11yPanel').hidden = true;
        var navPage = page === 'practice' ? 'learn' : (page === 'privacy' ? 'settings' : page);
        document.querySelectorAll('.sb-nav-link').forEach(function (link) {
            var on = link.getAttribute('data-page') === navPage;
            link.classList.toggle('is-active', on);
            if (on) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        document.querySelectorAll('.sb-page').forEach(function (section) {
            var view = section.getAttribute('data-page-view');
            var on = view === page || (view === 'translate' && page === 'practice');
            section.hidden = !on;
        });
        var keepCam = (page === 'translate' || page === 'practice') && state.userWantsCamera;
        if (!keepCam) {
            state.userWantsCamera = false;
            state.cameraStarting = false;
            stopCamera();
            state.camTracking = false;
            if ($('cameraOff')) $('cameraOff').classList.add('show');
            if ($('liveDot')) $('liveDot').classList.remove('on');
            setCamIcon(false);
            setHandStatus('Camera is off');
            if ($('camLabelText')) $('camLabelText').textContent = 'Camera off';
        }
        if (page === 'translate' || page === 'practice') {
            setAppMode(page);
            if (page === 'translate') playTranslateSigner();
        }
        if (page === 'learn') renderLearn();
        if (page === 'about') paintAbout();
        if (page === 'settings') bindSettingsPage();
        if (page === 'conversation') renderChat();
        if (page === 'context') renderContextPage();
        if (page === 'home') {
            window.scrollTo(0, 0);
            document.dispatchEvent(new CustomEvent('sb-page', { detail: { page: page } }));
        }
    }

    var learnGroupId = 'start';
    var learnStep = 0;
    var learnAnswerShown = false;
    var learnQuery = '';
    var learnFilter = 'all';
    var learnSwiper = null;
    var learnSlideMap = {};
    var learnShownKey = null;
    var LEARN_PROGRESS_KEY = 'sb-learn-progress-v1';

    function learnGroupById(id) {
        for (var i = 0; i < LEARN_GROUPS.length; i++) {
            if (LEARN_GROUPS[i].id === id) return LEARN_GROUPS[i];
        }
        return LEARN_GROUPS[0];
    }

    function loadLearnProgress() {
        var progress = { watched: {}, learned: {}, lastTrack: '', lastStep: 0 };
        try {
            var raw = JSON.parse(localStorage.getItem(LEARN_PROGRESS_KEY) || '{}');
            progress.watched = raw.watched && typeof raw.watched === 'object' ? raw.watched : {};
            progress.learned = raw.learned && typeof raw.learned === 'object' ? raw.learned : {};
            progress.lastTrack = raw.lastTrack || '';
            progress.lastStep = typeof raw.lastStep === 'number' ? raw.lastStep : 0;
        } catch (err) { /* ignore */ }
        try {
            var legacy = JSON.parse(localStorage.getItem('sb-learned') || '[]');
            if (Array.isArray(legacy)) {
                legacy.forEach(function (id) {
                    if (id) {
                        progress.learned[id] = true;
                        progress.watched[id] = true;
                    }
                });
            }
        } catch (err) { /* ignore */ }
        return progress;
    }

    function saveLearnProgress(progress) {
        try {
            localStorage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(progress));
            var learnedIds = Object.keys(progress.learned || {}).filter(function (id) {
                return progress.learned[id];
            });
            localStorage.setItem('sb-learned', JSON.stringify(learnedIds));
        } catch (err) { /* ignore quota */ }
    }

    function learnHaystack(group) {
        return (group.label + ' ' + group.blurb + ' ' + (group.type || '') + ' ' + group.words.map(function (word) {
            return word.label + ' ' + (word.ms || '') + ' ' + (word.note || '') + ' ' + ((word.keys || []).join(' '));
        }).join(' ')).toLowerCase();
    }

    function clearLearnPhraseTimer() {
        if (learnPhraseTimer) {
            clearTimeout(learnPhraseTimer);
            learnPhraseTimer = 0;
        }
    }

    function defaultLearnAnim() {
        return {
            ms: 1200,
            frames: [
                { t: 0, rh: { x: 0.58, y: 0.22, shape: 'open' } },
                { t: 1, rh: { x: 0.78, y: 0.30, shape: 'open' } }
            ]
        };
    }

    function prepareLearnCanvas() {
        var video = $('learnVideo');
        var canvas = $('learnCanvas');
        var still = video ? video.parentElement.querySelector('.sb-signer-still') : null;
        if (video) {
            video.pause();
            video.hidden = true;
            video.removeAttribute('src');
            video.load();
        }
        if (still) {
            still.hidden = true;
            still.removeAttribute('src');
        }
        if (!canvas) return null;
        canvas.hidden = false;
        canvas.setAttribute('aria-hidden', 'false');
        var box = canvas.parentElement.getBoundingClientRect();
        var w = Math.max(240, Math.round(box.width || 280));
        var h = Math.max(240, Math.round(box.height || w));
        canvas.width = w * 2;
        canvas.height = h * 2;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        return canvas;
    }

    function playLearnIllustrated(word, loop) {
        if (!prepareLearnCanvas()) return;
        var anim = SIGN_ANIM[word.id] || defaultLearnAnim();
        startAvatarLoop();
        state.avatarAnim = {
            def: anim,
            ms: anim.ms || 1200,
            start: performance.now(),
            queue: [],
            label: word.label,
            id: word.id,
            src: '',
            learnLoop: loop !== false
        };
    }

    function playLearnPhrase(word) {
        clearLearnPhraseTimer();
        var steps = (word.sequence || []).map(learnWord).filter(Boolean);
        if (!steps.length) return;
        var index = 0;
        var token = (playLearnPhrase.token = (playLearnPhrase.token || 0) + 1);

        function showStep() {
            if (token !== playLearnPhrase.token) return;
            var current = currentLearnWord(learnGroupById(learnGroupId));
            if (!current || current.id !== word.id) return;
            var step = steps[index % steps.length];
            index += 1;
            var hold = 1400;
            if (step.video) {
                hideLearnCanvas();
                if (state.avatarAnim && state.avatarAnim.learnLoop) state.avatarAnim = null;
                showClip($('learnVideo'), $('learnCanvas'), $('learnNote'), step.video, '');
                hold = Math.max(1500, Math.round((step.ms && Number(step.ms)) || 1700));
            } else {
                var anim = SIGN_ANIM[step.id] || defaultLearnAnim();
                hold = Math.max(900, anim.ms || 1200);
                playLearnIllustrated(step, false);
            }
            if ($('learnNote') && learnAnswerShown) {
                $('learnNote').textContent = word.label + (step.label ? ' · ' + step.label : '');
                $('learnNote').hidden = false;
            }
            learnPhraseTimer = setTimeout(showStep, hold + 180);
        }
        showStep();
    }

    function learnSlideFor(group) {
        return learnSlideMap[group.id] || null;
    }

    function matchingLearnSlides() {
        var query = learnQuery.trim().toLowerCase();
        var slides = [];
        LEARN_GROUPS.forEach(function (group) {
            var slide = learnSlideFor(group);
            if (!slide) return;
            var chipOk = learnFilter === 'all' || group.type === learnFilter || group.id === learnFilter;
            var textOk = !query || learnHaystack(group).indexOf(query) !== -1;
            if (chipOk && textOk) slides.push(slide);
        });
        return slides;
    }

    function destroyLearnSwiper() {
        if (learnSwiper) {
            learnSwiper.destroy(true, true);
            learnSwiper = null;
        }
    }

    function paintLearnDots(active) {
        var dots = $('learnPager');
        if (!dots) return;
        Array.prototype.forEach.call(dots.children, function (dot, index) {
            var on = index === active;
            dot.classList.toggle('is-active', on);
            if (on) dot.setAttribute('aria-current', 'true');
            else dot.removeAttribute('aria-current');
        });
    }

    function buildLearnDots(count) {
        var dots = $('learnPager');
        if (!dots) return;
        dots.innerHTML = '';
        dots.hidden = count <= 1;
        var controls = $('learnControls');
        if (controls) controls.hidden = count <= 1;
        if (count <= 1) return;
        for (var i = 0; i < count; i++) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'sb-learn-dot';
            dot.setAttribute('aria-label', 'Category ' + (i + 1));
            (function (index) {
                dot.addEventListener('click', function () {
                    if (!learnSwiper) return;
                    if (learnSwiper.params.loop) learnSwiper.slideToLoop(index);
                    else learnSwiper.slideTo(index);
                });
            })(i);
            dots.appendChild(dot);
        }
    }

    function makeLearnSwiper(row, count) {
        if (!window.Swiper || !row || !count) return null;
        var reduce = prefersReducedMotion();
        var swiper = new window.Swiper(row, {
            effect: 'coverflow',
            grabCursor: true,
            centeredSlides: true,
            slidesPerView: 'auto',
            loop: count >= 5,
            speed: reduce ? 0 : 480,
            watchSlidesProgress: true,
            resistanceRatio: 0.65,
            observer: true,
            observeParents: true,
            navigation: {
                prevEl: $('learnCatPrev'),
                nextEl: $('learnCatNext')
            },
            coverflowEffect: {
                rotate: 0,
                stretch: -40,
                depth: reduce ? 0 : 140,
                modifier: 1,
                slideShadows: false
            },
            a11y: { enabled: true }
        });
        swiper.on('slideChange', function () { paintLearnDots(swiper.realIndex); });
        paintLearnDots(swiper.realIndex);
        return swiper;
    }

    function applyLearnFilter() {
        var row = $('learnCats');
        var track = $('learnCatsTrack');
        var empty = $('learnEmpty');
        var count = $('learnCount');
        if (!row || !track) return;
        if (!row.offsetWidth) {
            destroyLearnSwiper();
            learnShownKey = null;
            return;
        }
        var slides = matchingLearnSlides();
        var key = slides.map(function (slide) { return slide.getAttribute('data-group'); }).join('|');
        if (key !== learnShownKey || (!learnSwiper && slides.length)) {
            destroyLearnSwiper();
            track.innerHTML = '';
            slides.forEach(function (slide) { track.appendChild(slide); });
            learnShownKey = key;
            buildLearnDots(slides.length);
            learnSwiper = makeLearnSwiper(row, slides.length);
        } else if (learnSwiper) {
            learnSwiper.update();
        }
        if (empty) empty.hidden = slides.length !== 0;
        if (count) {
            count.textContent = '';
            count.hidden = true;
        }
    }

    function onLearnCardClick(event) {
        var photo = event.target.closest ? event.target.closest('.sb-cat-photo') : null;
        if (!photo) return;
        var slide = photo.closest('.swiper-slide');
        var card = photo.closest('.sb-cat-card');
        if (!card) return;
        if (learnSwiper && slide && !slide.classList.contains('swiper-slide-active')) {
            if (learnSwiper.params.loop) {
                learnSwiper.slideToLoop(Number(slide.getAttribute('data-swiper-slide-index')) || 0);
            } else {
                learnSwiper.slideTo(Array.prototype.indexOf.call(slide.parentNode.children, slide));
            }
            return;
        }
        openLearnGroup(card.getAttribute('data-group'));
    }

    function paintLearnCatalogCards() {
        var row = $('learnCats');
        if (!row) return;
        row.querySelectorAll('.sb-cat-card').forEach(function (card) {
            var group = learnGroupById(card.getAttribute('data-group'));
            if (!group) return;
            var meta = card.querySelector('.sb-cat-meta');
            if (meta) meta.hidden = true;
        });
    }

    function renderLearn() {
        var row = $('learnCats');
        if (!row || row.getAttribute('data-ready') === 'true') {
            paintLearnCatalogCards();
            applyLearnFilter();
            return;
        }
        var track = $('learnCatsTrack');
        if (!track) return;
        track.innerHTML = '';
        learnSlideMap = {};
        learnShownKey = null;
        LEARN_GROUPS.forEach(function (group) {
            var slide = document.createElement('div');
            slide.className = 'swiper-slide';
            slide.setAttribute('data-group', group.id);
            var card = document.createElement('article');
            card.className = 'sb-cat-card';
            card.setAttribute('data-group', group.id);
            card.setAttribute('data-type', group.type || '');

            var photo = document.createElement('button');
            photo.type = 'button';
            photo.className = 'sb-cat-photo';
            photo.setAttribute('aria-label', 'Open ' + group.label);
            var img = document.createElement('img');
            img.src = group.image;
            img.alt = '';
            var body = document.createElement('span');
            body.className = 'sb-cat-banner sb-cat-overlay';
            var title = document.createElement('strong');
            title.textContent = group.label;
            var blurb = document.createElement('em');
            blurb.textContent = group.blurb;
            body.appendChild(title);
            body.appendChild(blurb);
            photo.appendChild(img);
            photo.appendChild(body);

            card.appendChild(photo);
            slide.appendChild(card);
            learnSlideMap[group.id] = slide;
        });
        row.addEventListener('click', onLearnCardClick);
        var filters = $('learnFilters');
        if (filters && !filters.childElementCount) {
            LEARN_FILTERS.forEach(function (choice) {
                var chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'sb-learn-chip' + (choice.id === 'all' ? ' is-active' : '');
                chip.textContent = choice.label;
                chip.setAttribute('aria-pressed', choice.id === 'all' ? 'true' : 'false');
                chip.addEventListener('click', function () {
                    learnFilter = choice.id;
                    filters.querySelectorAll('.sb-learn-chip').forEach(function (item) {
                        var on = item === chip;
                        item.classList.toggle('is-active', on);
                        item.setAttribute('aria-pressed', on ? 'true' : 'false');
                    });
                    applyLearnFilter();
                });
                filters.appendChild(chip);
            });
        }
        var search = $('learnSearch');
        if (search && search.getAttribute('data-ready') !== 'true') {
            search.addEventListener('input', function () {
                learnQuery = search.value;
                applyLearnFilter();
            });
            search.setAttribute('data-ready', 'true');
        }
        row.setAttribute('data-ready', 'true');
        if (!renderLearn._resize) {
            window.addEventListener('resize', function () { applyLearnFilter(); });
            renderLearn._resize = true;
        }
        bindLearnLessonControls();
        applyLearnFilter();
        var close = $('learnShelfClose');
        if (close && close.getAttribute('data-bound') !== 'true') {
            close.addEventListener('click', function () { closeLearnGroup(); });
            close.setAttribute('data-bound', 'true');
        }
    }

    function setLearnLayer(open) {
        var catalog = $('learnCatalog');
        var shelf = $('learnShelf');
        if (catalog) {
            catalog.hidden = false;
            catalog.setAttribute('aria-hidden', open ? 'true' : 'false');
            if ('inert' in catalog) catalog.inert = !!open;
        }
        if (shelf) {
            shelf.hidden = false;
            shelf.setAttribute('aria-hidden', open ? 'false' : 'true');
            if ('inert' in shelf) shelf.inert = !open;
        }
    }

    function hideLearnCanvas() {
        var canvas = $('learnCanvas');
        if (canvas) {
            canvas.hidden = true;
            canvas.setAttribute('aria-hidden', 'true');
        }
        if (state.avatarAnim && state.avatarAnim.learnLoop) state.avatarAnim = null;
    }

    function showLearnLetter(word) {
        var video = $('learnVideo');
        var canvas = $('learnCanvas');
        var still = video ? video.parentElement.querySelector('.sb-signer-still') : null;
        if (video) {
            video.pause();
            video.hidden = true;
            video.removeAttribute('src');
            video.load();
        }
        if (still) {
            still.hidden = true;
            still.removeAttribute('src');
        }
        if (!canvas) return;
        canvas.hidden = false;
        canvas.setAttribute('aria-hidden', 'false');
        var box = canvas.parentElement.getBoundingClientRect();
        var w = Math.max(240, Math.round(box.width || 280));
        var h = Math.max(240, Math.round(box.height || w));
        canvas.width = w * 2;
        canvas.height = h * 2;
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        var shape = LETTER_SHAPE[word.letter || word.label] || 'open';
        var letter = word.letter || word.label;
        var frames = letter === 'J'
            ? [
                { t: 0, rh: { x: 0.70, y: 0.30, shape: 'pinky', rot: 0.1 } },
                { t: 0.5, rh: { x: 0.74, y: 0.38, shape: 'pinky', rot: 0.35 } },
                { t: 1, rh: { x: 0.78, y: 0.44, shape: 'pinky', rot: 0.55 } }
            ]
            : letter === 'Z'
            ? [
                { t: 0, rh: { x: 0.66, y: 0.28, shape: 'point', rot: 0.1 } },
                { t: 0.35, rh: { x: 0.78, y: 0.28, shape: 'point', rot: 0.1 } },
                { t: 0.65, rh: { x: 0.68, y: 0.40, shape: 'point', rot: 0.2 } },
                { t: 1, rh: { x: 0.80, y: 0.42, shape: 'point', rot: 0.15 } }
            ]
            : [
                { t: 0, rh: { x: 0.72, y: 0.34, shape: shape, rot: 0.12 } },
                { t: 1, rh: { x: 0.74, y: 0.32, shape: shape, rot: 0.18 } }
            ];
        startAvatarLoop();
        state.avatarAnim = {
            def: { ms: letter === 'J' || letter === 'Z' ? 1400 : 1600, frames: frames },
            ms: letter === 'J' || letter === 'Z' ? 1400 : 1600,
            start: performance.now(),
            queue: [],
            label: word.label,
            id: word.id,
            src: '',
            learnLoop: true
        };
    }

    function closeLearnGroup() {
        learnGroupId = '';
        clearLearnPhraseTimer();
        playLearnPhrase.token = (playLearnPhrase.token || 0) + 1;
        var page = $('pageLearn');
        if (page) page.classList.remove('is-group');
        setLearnLayer(false);
        document.querySelectorAll('.sb-cat-card').forEach(function (card) {
            card.classList.remove('is-open');
        });
        hideLearnCanvas();
        if (state.avatarAnim && state.avatarAnim.learnLoop) state.avatarAnim = null;
        var video = $('learnVideo');
        if (video) {
            video.pause();
            video.removeAttribute('src');
            video.load();
        }
        paintLearnCatalogCards();
    }

    function currentLearnWord(group) {
        if (!group || !group.words || !group.words.length) return null;
        if (learnStep < 0) learnStep = 0;
        if (learnStep >= group.words.length) learnStep = group.words.length - 1;
        return group.words[learnStep];
    }

    function markLearnWatched(wordId) {
        if (!wordId) return;
        var progress = loadLearnProgress();
        progress.watched[wordId] = true;
        progress.lastTrack = learnGroupId;
        progress.lastStep = learnStep;
        saveLearnProgress(progress);
    }

    var learnWrongGuesses = 0;

    function setLearnFeedback(kind, text) {
        var box = $('learnFeedback');
        if (!box) return;
        box.textContent = text || '';
        box.hidden = !text;
        box.classList.toggle('is-correct', kind === 'correct');
        box.classList.toggle('is-wrong', kind === 'wrong');
    }

    function resetLearnCheck() {
        learnWrongGuesses = 0;
        if ($('learnGuess')) $('learnGuess').value = '';
        setLearnFeedback('', '');
    }

    function submitLearnGuess() {
        var input = $('learnGuess');
        var word = currentLearnWord(learnGroupById(learnGroupId));
        if (!input || !word) return;
        var typed = input.value.trim();
        if (!typed) {
            setLearnFeedback('wrong', 'Type your answer first.');
            input.focus();
            return;
        }
        var verdict = window.SB_LEARN_ANSWER ? window.SB_LEARN_ANSWER.check(word, typed) : 'wrong';
        if (verdict === 'wrong') {
            learnWrongGuesses += 1;
            var hint = learnWrongGuesses >= 2 && word.label
                ? ' Hint: it starts with "' + word.label.charAt(0).toUpperCase() + '".'
                : '';
            setLearnFeedback('wrong', 'Not quite. Watch the sign again and try once more, or press Show answer.' + hint);
            input.select();
            return;
        }
        var spelled = word.label + (word.ms ? ' · ' + word.ms : '');
        setLearnFeedback('correct', verdict === 'close' ? 'Correct. It is spelled "' + word.label + '".' : 'Correct! ' + spelled);
        setLearnAnswerVisible(true);
    }

    function setLearnAnswerVisible(show) {
        learnAnswerShown = !!show;
        var label = $('learnWordLabel');
        var ms = $('learnWordMs');
        var prompt = $('learnPrompt');
        var reveal = $('learnReveal');
        var note = $('learnNote');
        if (label) label.classList.toggle('is-hidden', !learnAnswerShown);
        if (ms) ms.classList.toggle('is-hidden', !learnAnswerShown);
        if (prompt) prompt.textContent = learnAnswerShown ? 'Sign meaning' : 'What sign is this?';
        if (reveal) reveal.textContent = learnAnswerShown ? 'Hide answer' : 'Show answer';
        if (note) {
            var word = currentLearnWord(learnGroupById(learnGroupId));
            if (!learnAnswerShown) {
                note.textContent = '';
                note.hidden = true;
            } else if (word) {
                note.textContent = word.label + (word.ms ? ' · ' + word.ms : '');
                note.hidden = false;
            }
        }
    }

    function playLearnClip(word) {
        if (!word) return;
        clearLearnPhraseTimer();
        if (word.kind === 'phrase' && word.sequence && word.sequence.length) {
            playLearnPhrase(word);
        } else if (word.kind === 'illustrated' || (!word.video && SIGN_ANIM[word.id])) {
            playLearnIllustrated(word, true);
        } else if (word.letter || (!word.video && /^LETTER_/.test(word.id || ''))) {
            showLearnLetter(word);
        } else {
            hideLearnCanvas();
            if (state.avatarAnim && state.avatarAnim.learnLoop) state.avatarAnim = null;
            showClip($('learnVideo'), $('learnCanvas'), $('learnNote'), word.video, '');
        }
        if ($('learnNote')) {
            $('learnNote').textContent = learnAnswerShown
                ? (word.label + (word.ms ? ' · ' + word.ms : ''))
                : '';
            $('learnNote').hidden = !learnAnswerShown;
        }
        markLearnWatched(word.id);
    }

    function setLearnSideButton(btn, unavailable) {
        if (!btn) return;
        btn.disabled = !!unavailable;
        btn.setAttribute('aria-disabled', unavailable ? 'true' : 'false');
        btn.classList.toggle('is-unavailable', !!unavailable);
    }

    function paintLearnSideNav(group) {
        var total = (group && group.words && group.words.length) || 0;
        if (learnStep < 0) learnStep = 0;
        if (total && learnStep >= total) learnStep = total - 1;
        var prev = $('learnPrevWord');
        var next = $('learnNextWord');
        var hide = total <= 1;
        if (prev) prev.hidden = hide;
        if (next) next.hidden = hide;
        setLearnSideButton(prev, hide || learnStep <= 0);
        setLearnSideButton(next, hide || learnStep >= total - 1);
        if ($('learnProgress')) {
            if (total > 1) {
                $('learnProgress').textContent = (learnStep + 1) + ' / ' + total;
                $('learnProgress').hidden = false;
            } else {
                $('learnProgress').textContent = '';
                $('learnProgress').hidden = true;
            }
        }
    }

    function stepLearnWord(delta) {
        var group = learnGroupById(learnGroupId);
        if (!group || !group.words || !group.words.length) return;
        var next = learnStep + delta;
        if (next < 0 || next >= group.words.length) return;
        learnStep = next;
        paintLearnLesson(group, false);
    }

    function paintLearnLessonChrome(group) {
        if (!group) return;
        if ($('learnShelfTitle')) $('learnShelfTitle').textContent = group.label;
        if ($('learnShelfBlurb')) $('learnShelfBlurb').textContent = group.blurb;
        paintLearnSideNav(group);
    }

    function paintLearnLesson(group, keepAnswer) {
        if (!group) return;
        var word = currentLearnWord(group);
        var shelf = $('learnShelf');
        if (shelf) shelf.setAttribute('aria-label', group.label + '. ' + group.blurb);
        document.querySelectorAll('.sb-cat-card').forEach(function (card) {
            card.classList.toggle('is-open', card.getAttribute('data-group') === group.id);
        });
        if (!word) return;
        if ($('learnWordLabel')) $('learnWordLabel').textContent = word.label;
        if ($('learnWordMs')) {
            $('learnWordMs').textContent = word.ms || '';
            $('learnWordMs').hidden = !word.ms;
            if (!word.ms) $('learnWordMs').classList.add('is-hidden');
        }
        if ($('learnTip')) {
            $('learnTip').textContent = word.note || 'Watch the movement once, type what you think it means, then check.';
            $('learnTip').hidden = false;
        }
        resetLearnCheck();
        setLearnAnswerVisible(!!keepAnswer);
        playLearnClip(word);
        paintLearnLessonChrome(group);
        var progress = loadLearnProgress();
        progress.lastTrack = group.id;
        progress.lastStep = learnStep;
        saveLearnProgress(progress);
    }

    function bindLearnLessonControls() {
        if (bindLearnLessonControls.ready) return;
        bindLearnLessonControls.ready = true;
        if ($('learnCheckForm')) {
            $('learnCheckForm').addEventListener('submit', function (event) {
                event.preventDefault();
                submitLearnGuess();
            });
        }
        if ($('learnReveal')) {
            $('learnReveal').addEventListener('click', function () {
                setLearnAnswerVisible(!learnAnswerShown);
                var word = currentLearnWord(learnGroupById(learnGroupId));
                setLearnFeedback('', learnAnswerShown && word
                    ? 'Answer: ' + word.label + (word.ms ? ' · ' + word.ms : '')
                    : '');
            });
        }
        if ($('learnPrevWord')) {
            $('learnPrevWord').addEventListener('click', function () { stepLearnWord(-1); });
        }
        if ($('learnNextWord')) {
            $('learnNextWord').addEventListener('click', function () { stepLearnWord(1); });
        }
        if ($('learnPractice')) {
            $('learnPractice').addEventListener('click', function () {
                var word = currentLearnWord(learnGroupById(learnGroupId));
                if (!word) return;
                markLearnWatched(word.id);
                state.practicePick = {
                    id: word.id,
                    label: word.label,
                    how: word.note || 'Show this sign to the camera.',
                    level: 4,
                    cheer: 'Perfect! You got it!',
                    video: word.video || ''
                };
                state.practiceMatch = 0;
                state.practiceDone = false;
                updatePracticeHeader();
                showPage('practice');
            });
        }
    }

    function fillLearnGroup(group, focusWordId) {
        if (!group) return;
        if (focusWordId) {
            for (var i = 0; i < group.words.length; i++) {
                if (group.words[i].id === focusWordId) {
                    learnStep = i;
                    break;
                }
            }
        }
        paintLearnLesson(group, false);
    }

    function openLearnGroup(id, focusWordId) {
        var group = learnGroupById(id);
        var page = $('pageLearn');
        var alreadyOpen = page && page.classList.contains('is-group');
        var sameGroup = learnGroupId === group.id && alreadyOpen;
        learnGroupId = group.id;
        if (!focusWordId) {
            var progress = loadLearnProgress();
            if (progress.lastTrack === group.id && typeof progress.lastStep === 'number') {
                learnStep = Math.max(0, Math.min(progress.lastStep, group.words.length - 1));
            } else {
                learnStep = 0;
            }
        }
        window.scrollTo(0, 0);
        if (sameGroup) {
            fillLearnGroup(group, focusWordId);
            return;
        }
        if (alreadyOpen && !prefersReducedMotion()) {
            var shelf = $('learnShelf');
            if (shelf) {
                shelf.classList.add('is-swap-out');
                window.setTimeout(function () {
                    fillLearnGroup(group, focusWordId);
                    shelf.classList.add('is-swap-prep', 'is-swap-in');
                    shelf.classList.remove('is-swap-out');
                    void shelf.offsetWidth;
                    shelf.classList.remove('is-swap-prep');
                    window.requestAnimationFrame(function () {
                        shelf.classList.remove('is-swap-in');
                    });
                }, 320);
                return;
            }
        }
        fillLearnGroup(group, focusWordId);
        setLearnLayer(false);
        if (page) {
            void page.offsetWidth;
            page.classList.add('is-group');
        }
        setLearnLayer(true);
    }

    function setAppMode(mode) {
        boot.mode = mode;
        document.body.setAttribute('data-mode', mode);
        document.querySelectorAll('.sb-mode-btn').forEach(function (btn) {
            var on = btn.getAttribute('data-mode') === mode;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var pt = $('panelTranslate');
        var pp = $('panelPractice');
        var target = mode === 'practice' ? pp : pt;
        var reveal = target && target.hidden;
        if (pt) pt.hidden = mode !== 'translate';
        if (pp) pp.hidden = mode !== 'practice';
        if (reveal) playReveal(target);
        document.querySelectorAll('.is-practice-only').forEach(function (el) {
            el.hidden = mode !== 'practice';
        });
        if ($('camLabelText') && !state.stream) {
            $('camLabelText').textContent = 'Camera off';
        }
        if ($('camHelp')) {
            if (mode === 'practice') {
                $('camHelp').textContent = 'Copy the filmed sign. Record the whole movement, then submit.';
            } else {
                paintCloudHelp();
            }
        }
        if (mode === 'translate') {
            setAiStatus('ready', 'Ready');
            ensureBimBank();
        }
        if (mode === 'translate' && state.stream) startLiveSign(state.stream);
        else if (mode !== 'translate') stopLiveSign();
        if (!state.stream && !state.cameraStarting) {
            showCameraMessage(mode === 'practice'
                ? 'Turn the camera on, then record.'
                : 'Press the camera icon to turn the camera on');
        }

        if (mode === 'practice') {
            state.typeSignPlaying = false;
            updatePracticeHeader();
            startAvatarLoop();
            replayPracticeDemo();
        } else {
            clearTimeout(replayPracticeDemo._t);
            state.avatarAnim = null;
            if (!state.lastRecognition) {
                renderSentence();
                setGuess('—', 'Hold a sign in frame', 0);
            }
        }
    }

    function signByPlatformId(id) {
        return bimSignById(id);
    }

    function renderContextPage() {
        var root = $('contextList');
        if (!root || root.getAttribute('data-ready') === 'true') return;
        var contexts = (window.SB_VOCAB && window.SB_VOCAB.contexts) || [];
        root.innerHTML = '';
        contexts.forEach(function (scene) {
            var card = document.createElement('article');
            card.className = 'sb-mode-card';
            var title = document.createElement('h2');
            title.textContent = scene.label;
            var note = document.createElement('p');
            note.textContent = scene.note;
            var row = document.createElement('div');
            row.className = 'sb-tool-row';
            (scene.signs || []).forEach(function (id) {
                var sign = signByPlatformId(id);
                if (!sign) return;
                var btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'sb-tool';
                btn.textContent = sign.label;
                btn.addEventListener('click', function () {
                    showClip($('contextVideo'), null, $('contextNote'), sign.src, sign.label + ' · ' + (sign.ms || ''));
                    if ($('contextVideoWrap')) $('contextVideoWrap').hidden = false;
                });
                row.appendChild(btn);
            });
            card.appendChild(title);
            card.appendChild(note);
            card.appendChild(row);
            root.appendChild(card);
        });
        root.setAttribute('data-ready', 'true');
    }

    function saveSignFeedback(correct, intendedId) {
        var pending = state.pendingCorrection;
        if (!pending) return;
        var rows = [];
        try { rows = JSON.parse(localStorage.getItem('sb-sign-feedback') || '[]'); } catch (err) { rows = []; }
        rows.push({
            predicted: pending.id,
            correct: !!correct,
            intended: intendedId || pending.id,
            confidence: pending.confidence,
            at: Date.now()
        });
        try { localStorage.setItem('sb-sign-feedback', JSON.stringify(rows.slice(-200))); } catch (err) { /* ignore */ }
        var box = $('signCorrect');
        if (box) box.hidden = true;
        var fix = $('signFix');
        if (fix) fix.hidden = true;
        state.pendingCorrection = null;
        toast(correct ? 'Marked correct' : 'Correction saved');
    }

    function wireSignTools() {
        var undo = $('signUndo');
        var clear = $('signClear');
        if (undo) undo.addEventListener('click', function () {
            state.signBuffer = state.signBuffer || [];
            state.signBuffer.pop();
            state.liveSentence = '';
            rememberRecentSigns();
            renderSentence();
        });
        if (clear) clear.addEventListener('click', function () {
            state.signBuffer = [];
            state.liveSentence = '';
            state.signLocked = '';
            rememberRecentSigns();
            renderSentence();
            setGuess('—', 'Hold a supported BIM sign', 0);
            setAiStatus('ready', 'Ready');
        });
        var yes = $('signYes');
        var no = $('signNo');
        if (yes) yes.addEventListener('click', function () { saveSignFeedback(true); });
        if (no) no.addEventListener('click', function () {
            var fix = $('signFix');
            var list = $('signFixList');
            if (list && !list.childElementCount) {
                BIM_SIGNS.forEach(function (sign) {
                    var option = document.createElement('option');
                    option.value = sign.id;
                    option.textContent = sign.label;
                    list.appendChild(option);
                });
            }
            if (fix) fix.hidden = false;
        });
        var save = $('signFixSave');
        if (save) save.addEventListener('click', function () {
            var list = $('signFixList');
            saveSignFeedback(false, list ? list.value : '');
        });
    }

    function bindPressFeedback() {
        if (bindPressFeedback.ready) return;
        bindPressFeedback.ready = true;
        var sel = [
            'button',
            '[role="button"]',
            '.home-cta-btn',
            '.sb-brand',
            '.sb-back',
            '.sb-nav-link',
            '.sb-tool',
            '.sb-lesson-nav',
            '.sb-round-btn',
            '.sb-cat-card',
            '.mode-card',
            '.sb-pager button',
            '.sb-lang-btn',
            '.sb-word-card button',
            '.sb-a11y-sizes button',
            '.product-tabs button',
            '.sb-lang-list [role="option"]'
        ].join(',');
        var clearAll = function () {
            document.querySelectorAll('.is-pressing').forEach(function (node) {
                node.classList.remove('is-pressing');
            });
        };
        document.addEventListener('pointerdown', function (event) {
            if (event.button != null && event.button !== 0) return;
            var el = event.target && event.target.closest ? event.target.closest(sel) : null;
            if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
            if (document.documentElement.getAttribute('data-motion') === 'reduce') return;
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            clearAll();
            el.classList.add('is-pressing');
        }, { passive: true });
        ['pointerup', 'pointercancel', 'blur'].forEach(function (type) {
            document.addEventListener(type, clearAll, true);
        });
        window.addEventListener('scroll', clearAll, { passive: true, capture: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            wireUi();
            wireSignTools();
            assertTypeSignCoverage();
            bindPressFeedback();
        });
    } else {
        wireUi();
        assertTypeSignCoverage();
        wireSignTools();
        bindPressFeedback();
    }
})();
