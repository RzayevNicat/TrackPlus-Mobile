# Google Play: arxa plan lokasiyası bəyannaməsi və demo video

Mənbə: `D:\gps-app` kodu və Google Play qaydaları (30.12.2026 tarixində oxunub). Mətnlər kodun indiki davranışını təsvir edir. `[APP NAME]` yerinə Play-dəki adı yazın: `app.json`-da ad hələ `track-plus-app`-dir.

## 1. Göndərməzdən əvvəl həll olunmalıdır

Bunlar kodda yoxdur və ya Google qaydasına uyğun gəlmir. Bu halda göndərilsə, rədd cavabı ehtimalı yüksəkdir.

| # | Problem | Kodda indi | Nə lazımdır |
|---|---|---|---|
| 1 | **Daimi bildiriş hər zaman görünmür** | İş saatı tətbiq bağlı və ya arxa planda olanda başlayırsa, foreground service açılmır. Nöqtələri native alarm göndərir, "Lokasiya izləmə aktivdir" bildirişi isə yalnız tətbiq açılanda çıxır (`trackingService.ts:147`). İş saatı bitəndə bildiriş silindiyi üçün bu, hər növbəti iş günü təkrarlana bilər. | Google monitorinq tətbiqindən işlədiyi müddətdə daimi bildiriş tələb edir [3]. Alarm rejimində də davamlı bildiriş göstərilməlidir. |
| 2 | **İzahat mətni natamamdır** | "Arxa fonda lokasiya" kartında yalnız bu yazılıb: *Tətbiq bağlı olanda da işləməsi üçün "Həmişə icazə ver" seçin.* Lokasiyanın toplandığı, hansı funksiya üçün olduğu və kimin gördüyü yazılmayıb (`PermissionGate.tsx:30`). | İzahat funksiyanın adını çəkməli və məlumatın necə istifadə olunduğunu deməlidir [1][2]. Hazır mətn 4-cü bölmədədir. |
| 3 | **İmtina yolu yoxdur** | Ekranda yalnız "Tətbiq ayarlarını aç" və "Çıxış" var. İcazə verilməyincə tətbiq açılmır. | Google imtina seçimi verməyi və tətbiqin qalan hissəsini işlək saxlamağı tövsiyə edir [2]. Məsələn, "İndi yox" düyməsi. |
| 4 | **Məxfilik siyasəti yoxdur** | Ayarlardakı hüquqi keçidlər siyahısı boşdur (`settings.tsx:19`). | Siyasət açıq veb-ünvanda olmalı (PDF yox), həm Play səhifəsində, həm tətbiqdə keçidi olmalıdır [1]. |
| 5 | **`isMonitoringTool` bəyan edilməyib** | `app.json`, `app.config.ts`, `plugins` və `modules`-də yoxdur. | Manifestə `isMonitoringTool` = `enterprise_management` əlavə olunmalıdır [4]. Play səhifəsində də izləmə açıq yazılmalıdır [3]. |

## 2. Play Console-a yapışdırılacaq mətn

Bölmə: **App content > Sensitive app permissions > Location permissions**. Google yalnız **bir** funksiyanın təsvir olunmasını istəyir [1], ona görə hər yerdə eyni funksiya yazılıb: işçilərin ezamiyyət zamanı lokasiya izlənməsi.

### 2.1. What is the main purpose of your app? / Tətbiqin əsas məqsədi nədir?

**EN**

```text
[APP NAME] is a workforce management app for companies with employees on field assignments. The company adds an employee to a tracking group with a set period and, optionally, working hours. During that time the employee's phone sends its location at the interval set by the company, so authorised managers can see where the employee is and review the route. Accounts are created by the company; the app is not for personal use or for tracking family members or partners.
```

**AZ**

```text
[APP NAME] işçiləri ezamiyyətdə olan şirkətlər üçün işçi idarəetmə tətbiqidir. Şirkət işçini müəyyən dövrü və istəyə görə iş saatları olan izləmə qrupuna əlavə edir. Bu müddətdə işçinin telefonu şirkətin təyin etdiyi intervalla lokasiyasını göndərir ki, səlahiyyətli rəhbərlər işçinin harada olduğunu görsün və marşrutuna baxsın. Hesabları şirkət yaradır; tətbiq şəxsi istifadə, ailə üzvlərini və ya partnyorları izləmək üçün deyil.
```

### 2.2. Why does your app need background location? / Arxa plan lokasiyası niyə lazımdır?

**EN**

```text
Feature: employee location tracking during a field assignment.

Employees travel and work with the phone locked or the app closed. The app must still send a location point at each interval (set in minutes by the company) and answer a manager's request for the current location. With foreground-only access, points would stop as soon as the employee locks the phone or leaves the app, the route would have gaps, and the feature would not work.

Tracking runs only while the employee's group assignment is active. If working hours are set, scheduled points are sent only within those hours. Tracking stops when the assignment ends or the employee signs out. Managers' own devices are not tracked.
```

**AZ**

```text
Funksiya: ezamiyyət zamanı işçinin lokasiyasının izlənməsi.

İşçilər yolda olur və telefon kilidli, tətbiq isə bağlı ikən işləyirlər. Tətbiq yenə də hər intervalda (şirkət dəqiqə ilə təyin edir) lokasiya nöqtəsi göndərməli və rəhbərin cari lokasiya sorğusuna cavab verməlidir. Yalnız ön plan icazəsi olsa, işçi telefonu kilidləyən və ya tətbiqdən çıxan kimi nöqtələr kəsilər, marşrutda boşluqlar yaranar və funksiya işləməzdi.

İzləmə yalnız işçinin qrup təyinatı aktiv olanda işləyir. İş saatları təyin olunubsa, intervallı nöqtələr yalnız həmin saatlarda göndərilir. Təyinat bitəndə və ya işçi hesabdan çıxanda izləmə dayanır. Rəhbərlərin öz telefonları izlənmir.
```

### 2.3. Əlavə izahat (forma ayrıca soruşarsa və ya rəyçi yazarsa)

**EN**

```text
What the user sees: after sign-in, a permission screen explains each permission before the system prompt. The "Background location" card asks the user to choose "Allow all the time" so that the app also works when it is closed. When tracking starts while the app is open, Android shows an ongoing notification: "Location tracking is active. Your location is sent at the set interval." It stays while the app is in the background. The employee can also see the assignment period, working hours and location interval in the group details.

How permission is requested: step by step, each after the user taps a button. Foreground location comes first; background location is requested only after foreground location is granted. On Android 11 and later the system settings page opens and the user selects "Allow all the time".

How data is used: the app sends latitude, longitude and a status (received, unavailable, missed) to the company's tracking service. Managers with permission see the latest position and route on a map. Location is not used for advertising or analytics.
```

**AZ**

```text
İstifadəçi nə görür: girişdən sonra icazə ekranı hər icazəni sistem sorğusundan əvvəl izah edir. "Arxa fonda lokasiya" kartı tətbiqin bağlı olanda da işləməsi üçün "Həmişə icazə ver" seçməyi xahiş edir. İzləmə tətbiq açıq ikən başlayanda Android davamlı bildiriş göstərir: "Lokasiya izləmə aktivdir. Lokasiyanız təyin olunmuş interval ilə göndərilir." Tətbiq arxa planda olanda da bildiriş qalır. İşçi qrup detallarında təyinat dövrünü, iş saatlarını və lokasiya intervalını da görür.

İcazə necə istənilir: addım-addım, hər biri istifadəçi düyməyə toxunandan sonra. Əvvəlcə ön plan lokasiyası istənilir; arxa plan lokasiyası yalnız ondan sonra. Android 11 və yuxarıda sistem ayarları açılır və istifadəçi "Həmişə icazə ver" seçir.

Məlumat necə istifadə olunur: tətbiq enlik, uzunluq və status (alındı, alınmadı, buraxıldı) məlumatını şirkətin izləmə xidmətinə göndərir. İcazəsi olan rəhbərlər son mövqeyi və marşrutu xəritədə görür. Lokasiya reklam və ya analitika üçün istifadə olunmur.
```

1-ci bölmədəki 1-ci problem həll olunandan sonra "When tracking starts while the app is open, Android shows..." cümləsini bununla əvəz edin (həll olunmadan **yazmayın**, düzgün olmaz):

- EN: `An ongoing notification is shown the whole time tracking is active, including when tracking starts while the app is closed.`
- AZ: `İzləmə aktiv olduğu bütün müddətdə, tətbiq bağlı ikən başlayanda da, davamlı bildiriş göstərilir.`

## 3. Demo videonun ssenarisi

**Uzunluq:** Google 30 saniyə və ya daha az tövsiyə edir [1]. Ona görə əsas variant 30 saniyədir, 60 saniyəyə qədər uzatmaq üçün əlavə kadrlar aşağıdadır. YouTube keçidi üstün tutulur, Google Drive-da MP4 də qəbul olunur. Video Android tətbiqini göstərməlidir.

### Hazırlıq

- Production və ya preview build. Expo Go olmaz: orada arxa plan addımı keçilir.
- Test işçisi: SIMA təsdiqi keçilib, qrupu aktivdir, **iş saatı indi davam edir**. İş saatından kənarda icazə ekranı ümumiyyətlə açılmır.
- Tətbiq yeni quraşdırılıb, GPS açıqdır, lokasiya icazəsi verilməyib.
- İkinci telefon: `view_locations` və `request_live_location` icazəli test rəhbəri.
- Yalnız uydurma ad, telefon və qrup; real müştəri və işçi məlumatı kadra düşməsin. Bildirişləri təmizləyin.
- Android 13+: bildiriş sorğusu girişdən dərhal sonra, icazə ekranının üstündə çıxa bilər. İcazə verib çəkilişə bundan sonra başlayın.
- Rəyçi üçün ekranda ingiliscə altyazı yazın.

### Əsas variant (30 saniyə)

| Vaxt | Ekranda | Hərəkət | Altyazı (EN) |
|---|---|---|---|
| 0–3 | "İcazələr lazımdır" ekranı | Giriş edilib, ekran açılır | Employee signs in. The app explains the permissions it needs. |
| 3–7 | "Lokasiya icazəsi" kartı, sonra sistem pəncərəsi | "İcazə ver" → tətbiqdən istifadə zamanı icazə | Step 1: location while using the app. |
| 7–13 | **İzahat:** "Arxa fonda lokasiya" kartı, mətn tam oxunur | 3–4 saniyə hərəkətsiz saxlayın | Disclosure: location is used even when the app is closed. |
| 13–18 | **Sorğu:** Android lokasiya ayarı | "Həmişə icazə ver" düyməsi → sistemdə "Həmişə icazə ver" → geri | The user chooses "Allow all the time". |
| 18–21 | "Qruplar" ekranı, sonra bildiriş paneli: **"Lokasiya izləmə aktivdir"** | Paneli aşağı çəkin | Tracking is active. An ongoing notification is shown. |
| 21–24 | Əsas ekran, sonra kilidli ekran | Tətbiqi son tətbiqlərdən silin, telefonu kilidləyin | The app is closed and the phone is locked. |
| 24–30 | İkinci telefon: "Canlı" ekranı, xəritədə nöqtə | "Canlı lokasiyanı indi istə" → "Canlı lokasiya alındı və xəritədə göstərilir." | The manager still receives the employee's location. |

18-ci saniyədən əvvəl "Batareya məhdudiyyətsiz" addımı da var: onu çəkin, montajda qısaldın. Sistem yazıları telefonun dilinə görə dəyişir. Cavab gözləmə hissəsini kəsirsinizsə, altyazıda "time cut" yazın.

### Əlavə kadrlar (60 saniyəyə qədər)

| Müddət | Ekranda | Altyazı (EN) |
|---|---|---|
| +8 s | Qrup detalı: "Dövr", "İş saatları", "Lokasiya intervalı" | The employee can see the assignment period, working hours and interval. |
| +10 s | Rəhbərdə "Marşrut": tətbiq bağlı ikən gələn nöqtələrin vaxtı | Points sent while the app was closed. |
| +7 s | İmtina axını: "İndi yox" (kodda yalnız batareya addımında var, lokasiya üçün yoxdur, problem 3) | The user can decline. |

4-cü bölmədəki mətn tətbiqə əlavə olunandan sonra çəkin: videodakı izahat göndərdiyiniz build-dəki ilə eyni olmalıdır.

## 4. Tətbiqdəki izahat üçün təklif (kodda hələ yoxdur)

"Arxa fonda lokasiya" kartı üçün:

- **AZ:** `[APP NAME] iş vaxtı lokasiyanızın izlənməsi üçün, tətbiq bağlı olanda və ya istifadə edilməyəndə belə, lokasiya məlumatınızı toplayır və şirkətinizə göndərir. Lokasiyanızı yalnız şirkətinizin səlahiyyətli rəhbərləri görür. İzləmə qrupunuzun dövrü və iş saatları bitəndə dayanır. Davam etmək üçün "Həmişə icazə ver" seçin.`
- **EN:** `[APP NAME] collects your location data and sends it to your company to enable work-time location tracking, even when the app is closed or not in use. Only authorised managers of your company can see it. Tracking stops when your group period or working hours end. To continue, choose "Allow all the time".`

Eyni məlumat Play səhifəsinin təsvirində də olmalıdır [1]:

- **EN:** `This app is used by companies to monitor employees' location during work assignments. It collects location data to enable employee location tracking even when the app is closed or not in use.`
- **AZ:** `Bu tətbiqdən şirkətlər iş tapşırığı zamanı işçilərin lokasiyasını izləmək üçün istifadə edir. Tətbiq işçi lokasiyasının izlənməsi üçün, bağlı olanda və ya istifadə edilməyəndə belə, lokasiya məlumatı toplayır.`

## 5. Telefonda yoxlanmalıdır

- [ ] Tətbiq bağlı ikən iş saatı başlayır: nöqtə gəlirmi, bildiriş görünürmü? Koda görə bildiriş görünməyəcək.
- [ ] Tətbiqi son tətbiqlərdən siləndən sonra bildiriş qalır və nöqtələr gəlirmi? Xüsusən Samsung və Xiaomi-də.
- [ ] İstifadəçi bildirişi sürüşdürüb silə bilirmi və silsə, qayıdırmı?
- [ ] Telefon yenidən başladılandan sonra tətbiq açılmadan izləmə davam edirmi?
- [ ] Batareya icazəsi olmadan, ekran sönülü 2 saat ərzində neçə nöqtə itir? İcazə ilə müqayisə edin (bölmə 8).
- [ ] İş saatı bitəndə bildiriş silinir və nöqtələr dayanırmı?
- [ ] Android 11+ telefonda "Həmişə icazə ver" düyməsi birbaşa lokasiya icazəsi səhifəsini açırmı?

## 6. Kodla təsdiqlənməyənlər: siz və ya backend dəqiqləşdirməlidir

- **İş saatı təyin olunmayan işçi** qrup dövrü ərzində bütün gün izlənir. Buna görə bəyannamədə "yalnız iş saatında" yazılmayıb. Belə qrup olmayacaqsa, mətni sadələşdirmək olar.
- **Canlı lokasiya sorğusu** telefonda yalnız "iş saatı xaricində" halında dayandırılır (`liveRequest.ts:84`). Aktiv qrup yoxdursa və ya dövr bitibsə, telefon yenə nöqtəni oxuyub serverə göndərməyə cəhd edir. Server bunu rədd edirmi, yoxlayın.
- **Məlumatın saxlanma müddəti, silinməsi, üçüncü tərəflə paylaşılması** kodda görünmür. Məxfilik siyasəti və Data safety üçün lazımdır.
- **"Reklam və ya analitika üçün istifadə olunmur"** cümləsi tətbiqdə belə SDK olmadığına əsaslanır. Server tərəfini siz təsdiqləyin.
- **Lokasiyanı kimin görməsi** serverdəki icazə yoxlamasından asılıdır; tətbiqdə yalnız ekranlar yoxlanıldı.

## 7. Eyni göndərişdə lazım olacaq digər bəyannamələr

- **Foreground service (location):** funksiyanın təsviri, kəsilsə istifadəçiyə təsiri və video istənilir [5]. 2.2-dəki mətn və bu video əsas kimi yarayır.
- **Dəqiq lokasiya (`ACCESS_FINE_LOCATION`):** ayrıca bəyannamə tələb olunur, 27 yanvar 2027-dən məcburidir [6]. Kodda dəqiq rejim (`Accuracy.High`) canlı sorğuda, `Balanced` isə intervallı nöqtələrdə istifadə olunur. Dəqiqliyin niyə lazım olduğunu yazmaq lazım gələcək.
- **App access:** rəyçiyə test işçisi və test rəhbəri hesabı verin. İşçi hesabında SIMA təsdiqi keçilmiş olmalıdır, yoxsa rəyçi SIMA ekranında qalacaq. Qrup baxış müddətində aktiv qalsın. Şifrələri bu fayla yazmayın.

## 8. Batareya "Unrestricted" icazəsinin əsaslandırması

İcazə: `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`. Android 11+ üçün ayrıca Play forması tapmadım; bu mətni App access qeydlərində və ya rəyçi sual verəndə istifadə edin.

**Kodda necə işləyir:** "Batareya məhdudiyyətsiz" kartı lokasiya icazələrindən sonra gəlir. "Məhdudiyyəti götür" düyməsi Android-in sistem pəncərəsini açır, pəncərə yoxdursa tətbiq ayarlarını (`battery.ts`, `GpsWatchModule.kt`). Addım **könüllüdür** (30.12.2026): "İndi yox" seçən işçi tətbiqə girir və bir daha soruşulmur, sonra profildəki "İcazələr" siyahısından aça bilər (`PermissionGate.tsx`, `batterySkip.ts`).

**EN**

```text
The core function of [APP NAME] is tracking employees' location during a field assignment. The phone must obtain and send a location point at each interval set by the company while the screen is off and the app is closed.

Doze and App Standby restrict network access and defer background work when the phone is idle. For this app that can mean delayed or missing points during working hours, gaps in the route, and no answer to a manager's location request. This directly affects the core function.

The exemption is requested only from employees whose location is tracked, not from managers. The app explains the reason first, and the Android system dialog opens only after the user taps the button. The user can change the setting at any time. Outside set working hours, location updates are stopped and only the next wake-up is scheduled.
```

**AZ**

```text
[APP NAME] tətbiqinin əsas funksiyası ezamiyyət zamanı işçilərin lokasiyasını izləməkdir. Telefon ekran sönülü və tətbiq bağlı ikən şirkətin təyin etdiyi hər intervalda lokasiya nöqtəsi alıb göndərməlidir.

Doze və App Standby telefon boş dayananda şəbəkəni məhdudlaşdırır və arxa plan işlərini gecikdirir. Bu tətbiqdə bu, iş saatında nöqtələrin gecikməsi və ya itməsi, marşrutda boşluqlar və rəhbərin lokasiya sorğusuna cavab gəlməməsi deməkdir. Bu, birbaşa əsas funksiyanı pozur.

İcazə yalnız lokasiyası izlənən işçilərdən istənilir, rəhbərlərdən yox. Tətbiq əvvəlcə səbəbi izah edir, Android-in sistem pəncərəsi yalnız istifadəçi düyməyə toxunandan sonra açılır. İstifadəçi ayarı istənilən vaxt dəyişə bilər. Təyin olunmuş iş saatından kənarda lokasiya yenilənməsi dayandırılır, yalnız növbəti oyanma planlaşdırılır.
```

**Google riski:** Play bu birbaşa sorğunu yalnız tətbiqin əsas funksiyası pozulanda qəbul edir [7]. Google-un nümunə cədvəlində "təhlükəsizlik tətbiqi" və "avtomatlaşdırma" var, **işçi izləmə isə yoxdur**. Əsaslandırma məntiqlidir, amma qəbul olunacağına zəmanət yoxdur. Nöqtələrin həqiqətən kəsildiyini telefonda sübut etmək mövqeyi gücləndirər: eyni telefonda icazə ilə və icazəsiz, ekran sönülü 2 saatlıq müqayisə.

| | Üstünlük | Mənfi cəhət |
|---|---|---|
| **Məcburi qalsın** (əvvəlki) | Nöqtələrin kəsilmə ehtimalı azdır, bütün işçilərdə eyni işləyir | İmtina edən işçi tətbiqə girə bilmir, rəyçi bunu məcburetmə saya bilər |
| **Könüllü olsun** ("İndi yox", indiki) | İmtina yolu yaranır, Google tövsiyəsinə yaxındır [2] | İmtina edənlərdə nöqtələr gecikə və ya itə bilər; rəhbərə bunun səbəbi görünməz |

Könüllü etmək riski azaldır, amma tam aradan qaldırmır: manifestdə icazə və birbaşa sorğu qaldıqca Play qaydası tətbiq olunur. Tam aradan qaldırmaq üçün icazəni silib istifadəçini yalnız ümumi batareya ayarlarına yönləndirmək lazımdır.

**1-ci problemlə əlaqə:** batareya məhdudiyyəti götürülən tətbiqə Android foreground service-i arxa plandan başlatmağa icazə verə bilər [8]. Bu, bağlı tətbiqdə daimi bildirişi göstərməyin mümkün yoludur, amma indi işləmir: `expo-location` arxa plandan başlatmanı özü rədd edir. Addım könüllü olsa, bu yol imtina edən işçilərdə bağlanar. İkisinə birlikdə qərar verin.

## Mənbələr

1. [Understanding location in the background permissions](https://support.google.com/googleplay/android-developer/answer/9799150?hl=en)
2. [Best practices for prominent disclosure and consent](https://support.google.com/googleplay/android-developer/answer/11150561?hl=en)
3. [Malware: Stalkerware](https://support.google.com/googleplay/android-developer/answer/9888380?hl=en)
4. [Use of the isMonitoringTool Flag](https://support.google.com/googleplay/android-developer/answer/12955211?hl=en)
5. [Understanding foreground service requirements](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en)
6. [Minimum Scope: Foreground Location Access](https://support.google.com/googleplay/android-developer/answer/17033915?hl=en)
7. [Optimize for Doze and App Standby](https://developer.android.com/training/monitoring-device-state/doze-standby)
8. [Restrictions on starting a foreground service from the background](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start)

Google formanın simvol limitini bu səhifələrdə göstərmir. Sahə mətni qəbul etməsə, 2.2-nin ilk iki abzasını saxlayın.
