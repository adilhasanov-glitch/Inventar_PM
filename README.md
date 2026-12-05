# Inventar — Anbar və İstehsalat İdarəetmə Sistemi

**Inventar** alüminium qapı və profil istehsalı ilə məşğul olan müəssisələr üçün hazırlanmış anbar və istehsalat idarəetmə sistemidir. Proqram məhsulların kataloqunu, anbar ehtiyatlarını, qapı sistemlərini və istehsal sifarişlərini vahid platformada idarə etməyə imkan verir.

Layihənin əsas məqsədi materialların uçotunu sadələşdirmək, anbar qalıqlarına nəzarəti təmin etmək və istehsalat sifarişlərinin idarə edilməsini asanlaşdırmaqdır.

## Əsas funksionallıqlar

### 1. Məhsul kataloqu
- Məhsulların yaradılması və idarə edilməsi.
- Məhsullara uzunluq və rəng kimi əlavə xüsusiyyətlərin təyin edilməsi.
- Məhsulların kataloqdan silinməsi və arxivləşdirilməsi.
- Məhsul axtarışı və avtomatik təkliflər.

### 2. Anbar idarəetməsi
- Materialların anbara daxil edilməsinin qeydiyyatı.
- Mövcud anbar qalıqlarına baxış.
- Məhsulların anbar qalığından çıxılması.
- Anbar əməliyyatlarının tarixçə üzrə izlənilməsi.
- Rezin rulonlarının metrə çevrilməsi əsasında uçotu.
- Anbar əməliyyatlarının tarix və vaxt məlumatları ilə qeydə alınması.

### 3. Qapı sistemlərinin idarə edilməsi
- Müxtəlif qapı sistemlərinin yaradılması.
- Qapı sistemlərinə aid komponentlərin kataloqdan seçilməsi.
- Komponentlərin və konfiqurasiyaların redaktə edilməsi.
- Qapı sistemlərinin arxivləşdirilməsi və silinməsi.

### 4. İstehsal sifarişləri
- İstehsal sifarişlərinin yaradılması.
- Sifarişlərə bir neçə qapının əlavə edilməsi.
- Sifariş məlumatlarının redaktə edilməsi.
- Sifarişlərin silinməsi.
- Sifariş nömrələrinin təkrarlanmasının yoxlanılması.

## İstifadə olunan texnologiyalar

| Texnologiya | Təyinatı |
|---|---|
| Python | Əsas proqramlaşdırma dili |
| FastAPI | Backend və API |
| SQLite | Verilənlər bazası |
| SQLAlchemy | Verilənlər bazası ilə əlaqə |
| HTML | İstifadəçi interfeysinin strukturu |
| CSS | İnterfeys dizaynı |
| JavaScript | İnteraktiv funksionallıq |

## Quraşdırılma və işə salınma

Layihə Windows və macOS əməliyyat sistemlərində işləmək üçün nəzərdə tutulmuşdur.

### Windows
1. Layihə fayllarını kompüterə yükləyin və ya GitHub vasitəsilə klonlaşdırın.
2. Layihənin əsas qovluğunda yerləşən Windows işə salma faylını (`launch.bat`) başladın.
3. İlkin quraşdırma zamanı virtual mühit və tələb olunan asılılıqlar avtomatik hazırlanır.
4. Proqram başladıqdan sonra terminalda göstərilən lokal ünvana brauzer vasitəsilə daxil olun.

### macOS
1. Layihə fayllarını kompüterə yükləyin və ya GitHub vasitəsilə klonlaşdırın.
2. Layihənin əsas qovluğundakı macOS işə salma faylından istifadə edin.
3. Virtual mühit və tələb olunan asılılıqlar avtomatik hazırlanır.
4. Proqram başladıqdan sonra göstərilən lokal ünvana brauzer vasitəsilə daxil olun.

## Layihənin versiyası

**Cari versiya:** `v0.4.6`

Son versiyada:
- İstehsal sifarişlərinin redaktə və silinmə imkanları əlavə edilmişdir.
- Sifarişlərə daxil edilmiş qapıların konfiqurasiyalarının redaktəsi təkmilləşdirilmişdir.
- Sifariş nömrələrinin təkrarlanmasının qarşısı alınmışdır.
- Sifarişin ilkin yaradılma tarixi redaktə zamanı qorunur.
- macOS üçün ayrıca işə salma mexanizmi əlavə edilmişdir.
- Windows üçün mövcud işə salma mexanizmi saxlanılmışdır.

## Gələcək inkişaf planları

Layihənin növbəti mərhələsində aşağıdakı imkanların əlavə edilməsi planlaşdırılır:

- Qapı konfiqurasiyalarına əsasən material sərfiyyatının avtomatik hesablanması.
- İstehsal sifarişləri üzrə profil kəsimlərinin planlaşdırılması.
- Materialların istehsal sifarişləri üzrə rezerv edilməsi.
- Faktiki material sərfiyyatının qeydiyyatı.
- İstehsal sifarişləri tamamlandıqda anbar qalıqlarının faktiki sərfiyyata uyğun yenilənməsi.

## Müəlliflik və layihə haqqında

**Inventar** universitet çərçivəsində layihə idarəetməsi və proqram təminatının hazırlanması məqsədilə həyata keçirilən layihədir.

Layihə Scrum yanaşması əsasında planlaşdırılır və GitHub Projects vasitəsilə idarə olunur.
