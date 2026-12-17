# Tunacan Taplı

Kişisel portföy, fotoğraf galerisi ve Geo Journey haritası. Site statik HTML, CSS ve JavaScript dosyalarından oluşur. Ana sayfayı görmek için `index.html` dosyasını açın. Derleme gerekmez. Alt dizinlerde ve GitHub Pages üzerinde göreli bağlantılarla çalışır.

## Geo Journey

**Türkiye** bölümünde **Cities** ile 81 şehir, **Mountain passes** ile geçitler açılır. Her şehir tek bir ziyaret olarak sayılır. `geojourney.html#city_745044` İstanbul’u açar.

**World** yalnızca ülkeleri gösterir. Türkçe ve İngilizce adla arayabilir, kıtaya ve ziyaret durumuna göre süzebilirsiniz. `geojourney.html#world` dünya haritasını, `geojourney.html#country_ITA` İtalya’yı açar. Türkiye’de en az bir şehir işaretliyse ülke dünya haritasında otomatik olarak yeşil görünür.

Ülke listesi seyahat günlüğü için 198 kayıt içerir. Kosova, Tayvan ve Kuzey Kıbrıs ayrı tutulur. Bağlı bölgeler `assets/data/atlas-places.js` içindeki eşleştirmelerle ana ülkesine eklenir. Antarktika, Batı Sahra ve Siachen haritanın coğrafi altlığında kalır. Eski yurt dışı şehir bağlantıları ve kayıtlarını ülkeye dönüştürmek için GeoNames arşivi yalnızca gerektiğinde yüklenir.

`geojourney.html` yerel atlas, arama, sınırlar, arazi gölgelendirmesi ve geçit kataloğuyla açılır. Sokak, uydu ve çevrimiçi topoğrafya katmanları internet bağlantısı kullanır. `geojourney.html#pass_276` gibi bağlantılar tek bir geçidi açar.

- Mor simge OpenStreetMap’te adıyla işaretli geçit noktasını, turuncu simge yol üzerindeki yaklaşık konumu, yeşil simge geçilmiş noktayı gösterir. Sayılı daireler yakın kayıtların toplamıdır.
- 277 kayıt içinde 91 adlandırılmış nokta ve 186 yol konumu vardır. Bu veriler saha ölçümü veya navigasyon için doğrulanmış bir envanter oluşturmaz. **Needs review** filtresiyle 25 belirsiz kayda ulaşabilirsiniz. Bu kayıtlar her iki konum türünden de gelebilir.
- `assets/js/passes.js` içinde eski `pass_1`–`pass_277` kimlikleri korunur. `lat` ve `lng` WGS84 ondalık derece, `e` metre cinsindendir. `node` bir OSM noktasına, `way` ilgili yol geometrisine bağlanır. Yol noktaları, bisiklet güzergâhı referansı çevresindeki OSM yollarından türetilmiştir. Bazı konumlar yakın çevredeki yükseklik profiliyle karşılaştırılmıştır. Konumları görüntülemek için dış servisten yeniden tahmin yapılmaz.
- `r` güzergâhı, `p` katalogda geçen illeri, `province` ve `district` haritadaki koordinatın düştüğü idari alanı gösterir. Sınırdaki geçitlerin katalog ili farklı olabilir. İl filtresi koordinatın bulunduğu ili kullanır. Varsa `catalogElevation` eski rakımdır. `note` ek kontrol notudur. 206 numaralı Örencik kaydı (990 m) ile aynı güzergâhtaki Soğucaksu konumunun eşleşmesi doğrulanamamıştır. İşaret, [DHA tarafından bildirilen Soğucaksu adını ve 1.030 m rakımını](https://www.dha.com.tr/yerel-haberler/bartin/ulus/sogucaksu-gecidinde-kar-manzarasi-3000518) kullanır. Eski ad ve rakım kayıtta saklanır.
- Türkiye’de 81 il, il merkezinin GeoNames kimliğiyle birer şehir olarak kaydedilir. İl alanı ve şehir noktası aynı ziyareti gösterir. Eski ilçeler ve Türkiye’deki diğer yerleşimler bağlı oldukları şehre aktarılır. `journey-cities.js` eski kimliklerin eşleştirmesini içerir. Dünya haritasında Natural Earth verisindeki 242 coğrafi alan kullanılır.

### Ziyaretlerinizi eklemek

1. Windows’ta `Geo-Journey.cmd` dosyasına çift tıklayın ve düzenlerken konsolu açık bırakın. Python 3.9+ ve Git gerektirir. Git gerekirse GitHub oturumu açmanızı ister. Alternatif olarak [çevrimiçi düzenleyiciyi](https://tunatapli.github.io/tunacan/geojourney.html?edit=tapli) açın. Bağlantı tek başına yayınlama izni vermez.
2. **World** görünümünde bir ülkeye tıklayarak veya ülke kartından ziyaret durumunu değiştirin. **Türkiye** görünümünde şehir alanına tıklayarak veya şehir kartından ziyaret durumunu değiştirin. Şehir kartında **Mark as visited**, geçit kartında **Mark as crossed** düğmesini kullanın. Şehir ziyaretleri `cities` dizisinde sayısal GeoNames kimlikleriyle saklanır. Yeni geçit eklemek için **My journey** bölümünden **Add pass** seçin.
3. **Save to GitHub** yalnızca `tunatapli/tunacan` deposunda `main` dalındaki `assets/js/geojourney-data.js` dosyasını günceller. GitHub Pages dağıtımı tamamlanınca işaretler herkese açık olur. **Export data** yerel yedek alır.
4. Çevrimiçi düzenleyicide ilk kayıtta kısa süreli bir GitHub fine-grained token gerekir. Yalnızca `tunacan` deposunu seçin ve **Contents → Read and write** verin. Anahtarı sadece düzenleyicinin GitHub penceresine girin. Sayfa yenilenince, kapanınca veya **Disconnect** seçilince anahtar uygulama belleğinden silinir.
5. Düzenlemeler tarayıcıya ve adrese özeldir. Cihaz veya düzenleyici değiştirirken yeni düzenlemelerden önce **My journey → Load from GitHub** ile son yayımlanmış veriyi alın. Bu işlem yerel taslağı değiştirir. Gerekirse önce **Export data** ile yedek alın.

50 il ve 12 eski ilçe kaydı, Kaman ve Çiçekdağı üzerinden Kırşehir de eklenerek 51 tekil şehir ziyaretine dönüştürüldü. Dört geçit işareti korundu. Bozdurmuş Geçidi ana katalogda yer alıyor. Aydoğmuş Beli, Kemer Geçidi ve Chimaera, [yayımlanan gezi kayıtlarında](assets/js/geojourney-data.js) koordinatlarıyla birlikte tutuluyor. Bu üç ek noktayla başlangıçta haritada 280 geçit görünür. Farklı cihazlarda ve adreslerde tarayıcı kayıtları ayrıdır.

### Veri kaynakları ve atıflar

- [GeoNames](https://www.geonames.org/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 17 Aralık 2026 tarihli [cities1000, countryInfo ve admin1CodesASCII](https://download.geonames.org/export/dump/readme.txt) verilerinden yerleşim ve idari merkez kayıtları seçildi. Adlar ve bölge kodları düzenlendi, koordinatlar dört ondalığa yuvarlandı ve kayıtlar nüfusa göre sıralandı. İşlenmiş veriler [cities.js](assets/data/cities.js) içindedir.

- [Serkan Taşdelen, Pedalla](https://www.pedalla.com/gecitler/) mevcut geçit kataloğunun temeli. [Ayetullah Kılınç, bisiklet turu](https://zaferikucakla.blogspot.com/2025/04/turkiye-turu-dag-gecitleri-rotasi.html) ve [paylaşılan geçit listesi](https://maps.app.goo.gl/WQQZTEdHbSQbXziH9) güzergâh karşılaştırmasında kullanıldı.
- [© OpenStreetMap katkıcıları](https://www.openstreetmap.org/copyright) geçit noktaları, yol geometrileri ve bunlardan türetilen konumlar. OSM tabanlı veritabanı [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) koşullarıyla sunulur. 16 Aralık 2026 tarihli sorgulardan hazırlanan katman [passes.js](assets/js/passes.js) dosyasındadır.
- [geoBoundaries gbOpen](https://www.geoboundaries.org/) Türkiye 2021, OSM tabanlı il sınırları ve eski ilçe kayıtları için eşleştirmeler. [İller, TUR-ADM1-25984515](https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM1/) için [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), [ilçeler, TUR-ADM2-54988432](https://www.geoboundaries.org/api/current/gbOpen/TUR/ADM2/) için ODbL 1.0. Koordinatlar yuvarlandı, adlar [Türkiye API](https://turkiyeapi.dev/) ile düzenlendi, ilçelere kimlik ve il eklendi. Önceki indeksler [borders-of-turkey](https://github.com/uyasarkocal/borders-of-turkey) verisine dayanır.
- [Natural Earth](https://www.naturalearthdata.com/) Admin 0 Countries 1:50m, kamu malı.
- [Open-Meteo Elevation](https://open-meteo.com/en/docs/elevation-api) ve Copernicus DEM GLO-90 ile rakım karşılaştırması yapıldı. Arazi modeli ve tabeladaki rakım farklı olabilir.
- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) verisinden oluşturulan yerel dünya ve Türkiye kabartmaları. Atlas yakınlaştırıldığında yüksek ayrıntı için görünür alanın Terrarium verisi Mapzen’in AWS S3 deposundan yüklenir. İnternet olmadan yerel katmanlar kullanılır. [Kaynak atıfları](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Europe terrain data produced using Copernicus data and information funded by the European Union, EU-DEM layers. Global ETOPO1 terrain data, U.S. National Oceanic and Atmospheric Administration. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- [Leaflet 1.9.4](https://leafletjs.com/) ve [Leaflet.markercluster 1.5.3](https://github.com/Leaflet/Leaflet.markercluster) lisansları `assets/vendor/leaflet/` içindedir. Bootstrap ve Ionicons kendi lisanslarına tabidir. Projenin kök lisansı üçüncü taraf verilerinin lisanslarını değiştirmez.

## İletişim

Form mevcut FormSubmit adresini kullanır. Tarayıcı testlerinde başarı ve hata yanıtları taklit edildi. Gerçek teslimat ve alan adı yapılandırması canlı servise bağlıdır.
