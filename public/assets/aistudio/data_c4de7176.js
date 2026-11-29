/* demokratiktoplum — veri katmanı (prototip)
   Gerçek sürümde bu veri API'den gelir. Toplamlar maddelerden türetilir. */
(function (global) {
  'use strict';

  var CATS = [
    { id: 'anayasa', name: 'Anayasa & Hukuk' },
    { id: 'egitim', name: 'Eğitim & Bilim' },
    { id: 'dijital', name: 'Dijital Haklar & Teknoloji' },
    { id: 'cevre', name: 'Çevre & Kent' },
    { id: 'ekonomi', name: 'Ekonomi & İstihdam' }
  ];

  function it(id, no, title, official, k, c, r, alternatives, comments) {
    return {
      id: id, no: no, title: title, official: official,
      counts: { kabul: k, cekimser: c, red: r },
      alternatives: alternatives || [],
      comments: comments || []
    };
  }
  function alt(id, author, time, text, support) {
    return { id: id, author: author, time: time, text: text, support: support || 0 };
  }
  function cm(id, author, time, text) {
    return { id: id, author: author, kind: 'gorus', time: time, text: text };
  }

  var FOLDERS = [
    {
      id: 'f-anayasa', cat: 'anayasa', updated: '2026-02-15',
      title: 'Türkiye Cumhuriyeti Anayasası (Demokratik Katılım ve Reform İncelemesi)',
      desc: 'Türkiye Cumhuriyeti Anayasası temel maddelerinin kamuyu tarafından madde madde incelenmesi, oylanması ve alternatif metin önerilmesi.',
      items: [
        it('a1', 1, 'Devletin Şekli', 'Türkiye Devleti bir Cumhuriyettir.', 4211, 90, 45,
          [alt('a1-alt1', 'Yavuz İlhan', 'Az önce', 'Türkiye Devleti bütün unsurları ile birlikte bir Cumhuriyettir', 1)],
          [cm('a1-c1', 'Yavuz İlhan', 'Az önce', 'Ek görüş bildirisi: madde metni korunmalı, ancak kapsamı açıklayıcı bir gerekçe notuyla yayımlanmalı.'),
           cm('a1-c2', 'Ayşe Karaman', '12 dk', 'Görüş ve katkı: cumhuriyet niteliğinin vurgulanması yerinde; değiştirilmesine gerek görmüyorum.'),
           cm('a1-c3', 'Mert Doğan', '2 sa', 'Metnin sadeliği korunmalı; ek her ifade yorum tartışması doğurur.')]),
        it('a2', 2, 'Cumhuriyetin Nitelikleri', 'Türkiye Cumhuriyeti, toplumun huzuru, millî dayanışma ve adalet anlayışı içinde, insan haklarına saygılı, demokratik, lâik ve sosyal bir hukuk Devletidir.', 3873, 200, 137,
          [alt('a2-alt1', 'Elif Şahin', '1 g', 'Maddeye "ekolojik sürdürülebilirlik" ilkesi eklenmelidir', 14)],
          [cm('a2-c1', 'Baran Yıldız', '3 sa', 'Hukuk devleti vurgusunun başa alınması metni güçlendirir.')]),
        it('a3', 3, 'Devletin Bütünlüğü, Resmî Dili, Bayrağı, Millî Marşı ve Başkenti', 'Türkiye Devleti, ülkesi ve milletiyle bölünmez bir bütündür. Dili Türkçedir. Başkenti Ankara’dır.', 4433, 80, 57),
        it('a4', 4, 'Değiştirilemez Hükümler', 'Devletin şekli olan Cumhuriyet, demokrasi, hukuk devleti ve lâiklik ilkeleri değiştirilemez ve değiştirilmesi teklif edilemez.', 3159, 400, 491,
          [alt('a4-alt1', 'Zeynep Aksoy', '2 g', 'Değiştirilemezlik yalnızca cumhuriyet biçimiyle sınırlı tutulmalı, ilkeler yorumla genişletilmemelidir', 41),
           alt('a4-alt2', 'Mert Doğan', '4 g', 'Değiştirilemez hükümler halk oylaması istisnasıyla yeniden düzenlenmelidir', 9)],
          [cm('a4-c1', 'Elif Şahin', '1 g', 'Bu madde en çok tartışılan madde; alternatif metinlerin birlikte okunmasını öneririm.')]),
        it('a10', 10, 'Kanun Önünde Eşitlik', 'Herkes, dil, ırk, renk, cinsiyet, siyasî düşünce, felsefî inanç, din, mezhep ve benzeri sebeplerle ayırım gözetilmeksizin kanun önünde eşittir.', 4773, 60, 37),
        it('a26', 26, 'Düşünceyi Açıklama ve Yayma Hürriyeti', 'Herkes, düşünce ve kanaatlerini söz, yazı, resim veya başka yollarla tek başına veya toplu olarak açıklama ve yayma hakkına sahiptir.', 4866, 55, 44),
        it('a56', 56, 'Sağlık Hizmetleri ve Çevrenin Korunması', 'Herkes, sağlıklı ve dengeli bir çevrede yaşama hakkına sahiptir. Çevreyi geliştirmek, çevre sağlığını korumak ve çevre kirlenmesini önlemek Devletin ve vatandaşların ödevidir.', 4915, 30, 20)
      ]
    },
    {
      id: 'f-dijital', cat: 'dijital', updated: '2026-03-02',
      title: 'Dijital Haklar, Açık Devlet ve Sansürsüz İnternet Bildirgesi',
      desc: 'İnternet erişimini temel anayasal hak ilan eden, kamuda açık kaynak yazılımı zorunlu kılan ve ağ tarafsızlığını güvenceye alan bildirme metni.',
      items: [
        it('d1', 1, 'İnternet Erişimi Temel Bir Haktır', 'Herkesin güvenli, hızlı ve sansürsüz internete erişim hakkı vardır; Devlet bu erişimi evrensel hizmet olarak garanti eder.', 2444, 90, 66,
          [alt('d1-alt1', 'Baran Yıldız', '5 sa', 'Erişim hakkı "makul fiyatlı" ifadesiyle birlikte tanımlanmalıdır', 22)],
          [cm('d1-c1', 'Zeynep Aksoy', '1 sa', 'Kırsalda altyapı eşitsizliği giderilmeden hak kâğıt üzerinde kalır.'),
           cm('d1-c2', 'Mert Doğan', '6 sa', 'Evrensel hizmet tanımı belediye sorumluluğuyla birlikte yazılmalı.')]),
        it('d2', 2, 'Kamuda Açık Kaynak Zorunluluğu', 'Kamu kurumlarının kullandığı yazılımların kaynak kodu denetime açıktır; kapalı kaynak bağımlılığı kademeli olarak sonlandırılır.', 2016, 120, 104),
        it('d3', 3, 'Ağ Tarafsızlığı ve Sansür Yasağı', 'İnternet trafiği içerik, kaynak veya amaç gözetilerek yavaşlatılamaz, engellenemez veya önceliklendirilemez.', 1932, 90, 78)
      ]
    },
    {
      id: 'f-egitim', cat: 'egitim', updated: '2026-01-28',
      title: 'Ulusal Eğitim Reformu ve Yeni Nesil Müfredat Yasası',
      desc: 'Ezberci sınav odaklı sistem yerine eleştirel düşünme, yapay zekâ okuryazarlığı ve ücretsiz okul yemeğini esas alan müfredat reformu.',
      items: [
        it('e1', 1, 'Ezberci Sınav Sisteminin Kaldırılması', 'Tek oturumluk eleme sınavları yerine süreç odaklı, çok ölçütlü değerlendirme esas alınır.', 1260, 80, 60),
        it('e2', 2, 'Yapay Zekâ Okuryazarlığı Dersi', 'Ortaöğretimde zorunlu yapay zekâ okuryazarlığı ve veri etiği dersi müfredata eklenir.', 1214, 60, 46,
          [], [cm('e2-c1', 'Ayşe Karaman', '2 g', 'Ders içeriği öğretmenlerle birlikte tasarlanmalı, hazır modül dayatılmamalı.')]),
        it('e3', 3, 'Ücretsiz ve Erişilebilir Okul Yemeği', 'Her öğrenciye günde en az bir ücretsiz, dengeli öğün sağlanır; bütçe genel bütçeden karşılanır.', 1075, 90, 85,
          [alt('e3-alt1', 'Elif Şahin', '3 g', 'Öğün yerine aileye doğrudan beslenme desteği verilmesi daha verimlidir', 7)]),
        it('e4', 4, 'Öğretmen Atamada Liyakat Kurulu', 'Atamalar bağımsız liyakat kurullarının puan sırasına göre yapılır; mülakat kaldırılır.', 966, 90, 94)
      ]
    },
    {
      id: 'f-cevre', cat: 'cevre', updated: '2026-02-20',
      title: 'İklim Kanunu ve Ekolojik Yaşam Güvencesi Taslağı',
      desc: 'Orman, kıyı ve su havzalarını imar rantına karşı mutlak koruma altına alan ve yeşil enerji geçişine takvim koyan yasa taslağı.',
      items: [
        it('c1', 1, 'Orman ve Kıyılarda Mutlak Koruma', 'Ormanlar, kıyılar ve su havzaları imar değişikliklerine kapalıdır; hiçbir istisna getirilemez.', 1320, 90, 90),
        it('c2', 2, 'Yeşil Enerji Geçiş Takvimi', 'Elektrik üretiminde yenilenebilir kaynak payı 2035’e kadar en az %80’e çıkarılır.', 1184, 110, 116,
          [], [cm('c2-c1', 'Baran Yıldız', '4 sa', 'Takvim bağlayıcı olmalı, yıllık ilerleme raporu yayımlanmalı.'),
               cm('c2-c2', 'Zeynep Aksoy', '1 g', 'Depolama yatırımı olmadan hedef kâğıt üzerinde kalır.')]),
        it('c3', 3, 'İmar Rantına Vergi', 'İmar değişikliğinden doğan değer artışı %90 oranında kamuya aktarılır.', 1162, 120, 118)
      ]
    }
  ];

  global.DT = { cats: CATS, folders: FOLDERS };
})(window);
