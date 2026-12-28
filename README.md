# 4-player-chess · DörtŞah

Tarayıcıda dört kişilik satranç. Hesap açmadan takma adla odaya katılabilir, bağlantıyla arkadaşlarını çağırabilirsin. Arayüz ve oyun kuralları Türkçedir.

## Vercel'e kurulum

1. ZIP dosyasını aç. İçinde `package.json`, `api`, `server` ve `public` görünen dizini GitHub'a yükle. Bu dizini Vercel'de **Add New → Project** ile içe aktar. Framework olarak **Other** seç. `vercel.json` çıktı dizinini `public` olarak ayarlar. Yalnızca public klasörünü yükleme.
2. Projenin **Storage** bölümünden [Upstash Redis](https://upstash.com/docs/redis/howto/vercelintegration) veritabanı oluştur veya mevcut olanı projeye bağla. Production ortamını seç. Mümkünse veritabanını fonksiyonla aynı bölgede tut.
3. **Settings → Environment Variables** bölümünde `KV_REST_API_URL` ve `KV_REST_API_TOKEN` bulunduğunu kontrol et. Alternatif olarak `UPSTASH_REDIS_REST_URL` ve `UPSTASH_REDIS_REST_TOKEN` ikilisi de desteklenir. Yazma yetkili REST token gerekir. Anahtarları kodun içine veya tarayıcıya koyma.
4. **Deployments → Redeploy** ile yeni değişkenleri etkinleştir. Arkadaşlarınla herkese açık Production adresini paylaş. Kimlik doğrulaması isteyen bir preview bağlantısı kullanma.

GitHub yerine proje dizininde `npx vercel --prod` çalıştırabilirsin. İlk dağıtımdan sonra Redis bağlantısını kurup tekrar dağıt. Bu bağlantı yalnızca çevrim içi odalar için gereklidir.

## Yerel kullanım

Node.js 22 veya üzeriyle proje dizininde `npm run dev` çalıştır, [yerel sayfayı](http://localhost:3000) aç. Çalışma zamanı için ek npm paketi gerekmez. Redis ayarı yoksa yerel sunucu odaları bellekte tutar. Sunucu kapanınca bu odalar silinir. Kurallar ve oda testleri için `npm run build` çalıştır.

## Oyun

- Takma adını girip modu ve saati seç. Oda oluşturduğunda **Linki kopyala** düğmesiyle üç kişiyi davet et. Aynı tarayıcı profilindeki sekmeler aynı oyuncudur. Dört kişi için dört cihaz veya ayrı tarayıcı profilleri kullan.
- Lobide boş renge geçebilirsin. Dört kişi hazır olunca kurucu oyunu başlatır. Takımlı modda kırmızı ve sarı, mavi ve yeşile karşıdır. Herkes tek modunda son kalan kazanır.
- Taşları sürükle veya iki kez dokunarak başlangıç ve hedefi seç. Sağ tuşla kare işaretle veya ok çiz. Şah uyarıları tahtada ve hamle panelinde görünür. Ayrıntılar **Nasıl oynanır?** bölümündedir.
- Oyuna dönmek için aynı cihaz ve tarayıcı profilinde oda bağlantısını aç. Sekmeyi kapatınca saat durmaz. Süresiz oyunda bağlantısı kopan oyuncu geri dönmezse yeni oda açman gerekebilir.
- **Aynı cihazda oyna** seçeneğinde dört rengi tek tahta üzerinden sırayla yönetebilirsin. Bu oyun tarayıcı belleğindedir. Yenilemek oyunu siler.
- Bu sürüm özel arkadaş odaları için tasarlandı. Herkes tek modunda puan tutulmaz. Tekrar ve 50 hamle beraberliği uygulanmaz.

## Teknik notlar

`api/room.js` sunucu tarafındaki HTTP giriş noktasıdır. `server/rooms.js` oda ve oyuncu yetkilerini kontrol eder. Redis üzerinde eşzamanlı değişiklikleri atomik olarak kaydeder. `public/game.js` tarayıcıda aday kareleri hesaplar ve sunucuda hamleleri tekrar doğrular.

Oda son değişiklikten 24 saat sonra silinir. Aktif sayfalar yaklaşık 1–2 saniyelik aralıklarla durum sorgular. Bu sorgular Vercel ve Redis kullanımına dahildir. Büyük, herkese açık dağıtımlarda kota ve istek sınırlaması ayarla. Oda bağlantısını bilen kişiler boş koltuklara katılabilir.

Manrope yazı tipi SIL Open Font License ile dağıtılır. Lisans `public/OFL.txt` içindedir.
